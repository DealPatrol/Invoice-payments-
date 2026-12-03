import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  upsert: vi.fn(),
  updateMany: vi.fn(),
  create: vi.fn(),
  findFirst: vi.fn(),
  findUnique: vi.fn(),
  transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
}));

const invoices = vi.hoisted(() => ({
  createInvoice: vi.fn(),
  updateInvoiceStatus: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    sheetsWaitlist: { upsert: db.upsert },
    sheetsLink: {
      updateMany: db.updateMany,
      create: db.create,
      findFirst: db.findFirst,
      findUnique: db.findUnique,
    },
    $transaction: (...args: [Promise<unknown>[]]) => db.transaction(...args),
  },
}));

vi.mock('@/lib/invoice-service', () => invoices);

import { POST as waitlist } from '@/app/api/sheets/waitlist/route';
import { POST as payLink } from '@/app/api/sheets/pay-link/route';
import {
  SheetsStorageError,
  createSheetsLink,
  createSheetsPayLink,
  generateSheetsToken,
  hashSheetsToken,
  saveSheetsWaitlist,
  userIdForSheetsToken,
} from '@/lib/sheets-addon';
import { sheetsMarketplaceUrl } from '@/lib/sheets-public';

const invoice = {
  id: 'inv-1',
  payToken: 'pay-tok',
  invoiceNumber: 'INV-2026-0008',
  total: 255,
  currency: 'USD',
};

const payload = {
  clientName: 'Northside Cafe',
  clientEmail: 'owner@example.com',
  currency: 'usd',
  dueDate: '2026-12-17',
  sheetNumber: 'INV-0007',
  taxRate: 0,
  items: [{ description: 'Bookkeeping', quantity: 1, unitRate: 180 }],
};

describe('Sheets add-on manifest', () => {
  const source = readdirSync('sheets-addon')
    .filter((name) => name.endsWith('.gs') || name.endsWith('.html') || name.endsWith('.json'))
    .map((name) => readFileSync(join('sheets-addon', name), 'utf8'))
    .join('\n');

  it('keeps the narrow scopes and a clasp project', () => {
    const manifest = JSON.parse(readFileSync('sheets-addon/appsscript.json', 'utf8'));
    expect(manifest.oauthScopes).toEqual([
      'https://www.googleapis.com/auth/spreadsheets.currentonly',
      'https://www.googleapis.com/auth/drive.file',
      'https://www.googleapis.com/auth/script.container.ui',
      'https://www.googleapis.com/auth/script.external_request',
    ]);
    expect(JSON.parse(readFileSync('sheets-addon/.clasp.json', 'utf8'))).toMatchObject({ rootDir: '.' });
    expect(source).toContain('@OnlyCurrentDoc');
    expect(source).toContain('PropertiesService.getUserProperties');
    expect(source).not.toMatch(/\bDriveApp\b|\bDocumentApp\b|\bSpreadsheetApp\.open|getActiveUser\(/);
    expect(source).not.toMatch(/auth\/gmail|auth\/drive"|auth\/spreadsheets"|auth\/documents|userinfo\.email/);
  });
});

describe('Sheets link keys and waitlist', () => {
  beforeEach(() => {
    vi.stubEnv('DEMO_MODE', 'false');
    vi.stubEnv('NEXTAUTH_URL', 'https://invoice-payments-two.vercel.app');
    vi.stubEnv('NEXT_PUBLIC_SUPPORT_EMAIL', 'support@example.com');
    vi.stubEnv('NEXT_PUBLIC_SHEETS_MARKETPLACE_URL', '');
    db.upsert.mockReset().mockResolvedValue({});
    db.updateMany.mockReset().mockResolvedValue({ count: 0 });
    db.create.mockReset().mockResolvedValue({});
    db.findFirst.mockReset().mockResolvedValue(null);
    db.findUnique.mockReset().mockResolvedValue(null);
    db.transaction.mockReset().mockImplementation(async (ops: Promise<unknown>[]) => Promise.all(ops));
    invoices.createInvoice.mockReset();
    invoices.updateInvoiceStatus.mockReset();
  });

  it('hashes link keys and never returns the hash as the key', () => {
    const token = generateSheetsToken();
    const hash = hashSheetsToken(token);
    expect(token.startsWith('ij_')).toBe(true);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toBe(token);
    expect(generateSheetsToken()).not.toBe(token);
  });

  it('stores a waitlist address in the database', async () => {
    await expect(saveSheetsWaitlist('Owner@Example.com')).resolves.toBe('database');
    expect(db.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { email: 'owner@example.com' },
      create: { email: 'owner@example.com', source: 'sheets' },
    }));
  });

  it('does not pretend demo mode saved the address', async () => {
    vi.stubEnv('DEMO_MODE', 'true');
    await expect(saveSheetsWaitlist('owner@example.com')).resolves.toBe('unavailable');
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it('falls back when the waitlist table is missing', async () => {
    db.upsert.mockRejectedValue(Object.assign(new Error('missing'), { code: 'P2021' }));
    await expect(saveSheetsWaitlist('owner@example.com')).resolves.toBe('unavailable');
  });

  it('issues a key, rejects a revoked key, and builds a pay link without touching plan prices', async () => {
    db.create.mockResolvedValue({ id: 'link-1' });
    const created = await createSheetsLink('user-1');
    expect(created.lastFour).toBe(created.token.slice(-4));
    expect(db.updateMany).toHaveBeenCalled();

    db.findUnique.mockResolvedValue({ userId: 'user-1', revokedAt: new Date() });
    await expect(userIdForSheetsToken(created.token)).resolves.toBeNull();

    db.findUnique.mockResolvedValue({ userId: 'user-1', revokedAt: null });
    await expect(userIdForSheetsToken(created.token)).resolves.toBe('user-1');

    invoices.createInvoice.mockResolvedValue({ invoice, mode: 'postgres' });
    invoices.updateInvoiceStatus.mockImplementation(async () => ({ ...invoice, status: 'sent' }));
    const link = await createSheetsPayLink('user-1', {
      ...payload,
      clientEmail: 'owner@example.com',
      country: 'US',
      currency: 'USD',
      notes: 'Net 14',
    });
    expect(link.payUrl).toBe('https://invoice-payments-two.vercel.app/pay/pay-tok');
    expect(invoices.createInvoice).toHaveBeenCalledWith('user-1', expect.objectContaining({
      clientName: 'Northside Cafe',
      notes: expect.stringContaining('INV-0007'),
      taxRate: 0,
    }));
    expect(invoices.updateInvoiceStatus).toHaveBeenCalledWith('user-1', 'inv-1', 'sent');
  });

  it('rejects a due date that is not a real day', async () => {
    await expect(createSheetsPayLink('user-1', {
      ...payload,
      clientEmail: 'owner@example.com',
      country: 'US',
      currency: 'USD',
      notes: '',
      dueDate: '2026-02-31',
    })).rejects.toThrow(/calendar/);
    expect(invoices.createInvoice).not.toHaveBeenCalled();
  });

  it('reports storage that has not been migrated', async () => {
    db.transaction.mockRejectedValue(Object.assign(new Error('missing'), { code: 'P2021' }));
    await expect(createSheetsLink('user-1')).rejects.toBeInstanceOf(SheetsStorageError);
  });
});

describe('Sheets HTTP routes', () => {
  beforeEach(() => {
    vi.stubEnv('DEMO_MODE', 'true');
    vi.stubEnv('NEXT_PUBLIC_SUPPORT_EMAIL', 'support@example.com');
    vi.stubEnv('NEXT_PUBLIC_SHEETS_MARKETPLACE_URL', '');
    db.upsert.mockReset();
    db.findUnique.mockReset().mockResolvedValue(null);
    invoices.createInvoice.mockReset();
    invoices.updateInvoiceStatus.mockReset();
  });

  it('accepts a same-origin waitlist post and falls back to mailto in demo mode', async () => {
    const response = await waitlist(new NextRequest('http://localhost/api/sheets/waitlist', {
      method: 'POST',
      headers: { origin: 'http://localhost', host: 'localhost', 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'owner@example.com' }),
    }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.stored).toBe('mailto');
    expect(body.mailto).toContain('mailto:support@example.com');
    expect(body.mailto).toContain('owner%40example.com');
  });

  it('drops a cross-site post and a honeypot fill', async () => {
    const cross = await waitlist(new NextRequest('http://localhost/api/sheets/waitlist', {
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'localhost', 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'owner@example.com' }),
    }));
    expect(cross.status).toBe(400);

    vi.stubEnv('DEMO_MODE', 'false');
    const bot = await waitlist(new NextRequest('http://localhost/api/sheets/waitlist', {
      method: 'POST',
      headers: { origin: 'http://localhost', host: 'localhost', 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'owner@example.com', company: 'Spam Co' }),
    }));
    expect(bot.status).toBe(200);
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it('refuses a pay link with no key and a bad invoice', async () => {
    const missing = await payLink(new NextRequest('http://localhost/api/sheets/pay-link', {
      method: 'POST',
      body: JSON.stringify(payload),
    }));
    expect(missing.status).toBe(401);

    const bad = await payLink(new NextRequest('http://localhost/api/sheets/pay-link', {
      method: 'POST',
      headers: { authorization: 'Bearer ij_this_token_is_long_enough' },
      body: JSON.stringify({ clientName: 'A' }),
    }));
    expect(bad.status).toBe(400);
  });

  it('creates a pay link when the key is active', async () => {
    vi.stubEnv('DEMO_MODE', 'false');
    vi.stubEnv('NEXTAUTH_URL', 'https://invoice-payments-two.vercel.app');
    db.findUnique.mockResolvedValue({ userId: 'user-1', revokedAt: null });
    invoices.createInvoice.mockResolvedValue({ invoice, mode: 'postgres' });
    invoices.updateInvoiceStatus.mockResolvedValue({ ...invoice, status: 'sent' });
    const response = await payLink(new NextRequest('http://localhost/api/sheets/pay-link', {
      method: 'POST',
      headers: { authorization: 'Bearer ij_this_token_is_long_enough' },
      body: JSON.stringify(payload),
    }));
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.payUrl).toBe('https://invoice-payments-two.vercel.app/pay/pay-tok');
    expect(body.invoiceNumber).toBe('INV-2026-0008');
  });

  it('only treats an https Marketplace URL as the install button target', () => {
    expect(sheetsMarketplaceUrl()).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_SHEETS_MARKETPLACE_URL', 'http://example.com/app');
    expect(sheetsMarketplaceUrl()).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_SHEETS_MARKETPLACE_URL', 'https://workspace.google.com/marketplace/app/invoice_jot/123');
    expect(sheetsMarketplaceUrl()).toBe('https://workspace.google.com/marketplace/app/invoice_jot/123');
  });
});
