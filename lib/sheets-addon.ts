import { createHash, randomBytes } from 'crypto';
import { z } from 'zod';
import { appUrl, isDemoMode } from './config';
import { prisma } from './db';
import { createInvoice, updateInvoiceStatus } from './invoice-service';

export class SheetsStorageError extends Error {
  constructor(message = 'Google Sheets link storage is not ready yet. Run the Sheets migration on the database.') {
    super(message);
    this.name = 'SheetsStorageError';
  }
}

const dueDate = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a due date in YYYY-MM-DD format.');

export const sheetsInvoiceSchema = z.object({
  clientName: z.string().trim().min(1).max(200),
  clientEmail: z.string().trim().email().or(z.literal('')).optional().default(''),
  country: z.string().trim().min(2).max(80).optional().default('US'),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase()).optional().default('USD'),
  dueDate,
  notes: z.string().trim().max(2000).optional().default(''),
  taxRate: z.number().min(0).max(1).optional().default(0),
  sheetNumber: z.string().trim().max(40).optional().default(''),
  items: z.array(z.object({
    description: z.string().trim().min(1).max(500),
    quantity: z.number().positive().max(1_000_000),
    unitRate: z.number().min(0).max(1_000_000_000),
  })).min(1).max(100),
});

export type SheetsInvoiceInput = z.infer<typeof sheetsInvoiceSchema>;

export function hashSheetsToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function generateSheetsToken(): string {
  return `ij_${randomBytes(32).toString('base64url')}`;
}

export async function saveSheetsWaitlist(email: string): Promise<'database' | 'unavailable'> {
  const normalized = email.trim().toLowerCase();
  if (isDemoMode()) return 'unavailable';
  try {
    await prisma.sheetsWaitlist.upsert({
      where: { email: normalized },
      create: { email: normalized, source: 'sheets' },
      update: {},
    });
    return 'database';
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : 'unknown';
    console.error('sheets waitlist save failed', code);
    return 'unavailable';
  }
}

export async function createSheetsLink(userId: string): Promise<{ token: string; lastFour: string; createdAt: string }> {
  requireDatabase();
  const token = generateSheetsToken();
  const tokenHash = hashSheetsToken(token);
  const lastFour = token.slice(-4);
  const createdAt = new Date();
  try {
    await prisma.$transaction([
      prisma.sheetsLink.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: createdAt } }),
      prisma.sheetsLink.create({ data: { userId, tokenHash, lastFour, createdAt } }),
    ]);
  } catch (error) {
    rethrowStorage(error);
  }
  return { token, lastFour, createdAt: createdAt.toISOString() };
}

export async function getActiveSheetsLink(userId: string): Promise<{ active: true; lastFour: string; createdAt: string } | null> {
  if (isDemoMode()) return null;
  try {
    const row = await prisma.sheetsLink.findFirst({
      where: { userId, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!row) return null;
    return { active: true, lastFour: row.lastFour, createdAt: row.createdAt.toISOString() };
  } catch (error) {
    rethrowStorage(error);
  }
}

export async function revokeSheetsLink(userId: string): Promise<void> {
  requireDatabase();
  try {
    await prisma.sheetsLink.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  } catch (error) {
    rethrowStorage(error);
  }
}

export async function userIdForSheetsToken(token: string): Promise<string | null> {
  if (isDemoMode()) return null;
  try {
    const row = await prisma.sheetsLink.findUnique({ where: { tokenHash: hashSheetsToken(token) } });
    if (!row || row.revokedAt) return null;
    return row.userId;
  } catch (error) {
    rethrowStorage(error);
  }
}

export async function createSheetsPayLink(userId: string, input: SheetsInvoiceInput) {
  const due = assertDueDate(input.dueDate);
  const notes = [
    'Created from Google Sheets.',
    input.sheetNumber ? `Sheet invoice ${input.sheetNumber}.` : '',
    input.notes.trim(),
  ].filter(Boolean).join('\n').slice(0, 2000);
  const { invoice } = await createInvoice(userId, {
    clientName: input.clientName,
    clientEmail: input.clientEmail,
    country: input.country,
    currency: input.currency,
    dueDate: due,
    notes,
    taxRate: input.taxRate,
    items: input.items,
  });
  let current = invoice;
  try {
    const sent = await updateInvoiceStatus(userId, invoice.id, 'sent');
    if (sent) current = sent;
  } catch {
    current = invoice;
  }
  return {
    payUrl: `${appUrl()}/pay/${current.payToken}`,
    invoiceNumber: current.invoiceNumber,
    invoiceId: current.id,
    total: current.total,
    currency: current.currency,
  };
}

function assertDueDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error('Use a due date in YYYY-MM-DD format.');
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error('That due date is not a real calendar date.');
  }
  return value;
}

export function sheetsHttpError(error: unknown): { status: number; error: string } {
  if (error instanceof SheetsStorageError) return { status: 503, error: error.message };
  if (error instanceof Error && /due date|YYYY-MM-DD|calendar/i.test(error.message)) {
    return { status: 400, error: error.message };
  }
  return { status: 500, error: 'Something went wrong.' };
}

function requireDatabase() {
  if (isDemoMode()) {
    throw new SheetsStorageError('Link keys are stored in the database. Demo mode does not keep them.');
  }
}

function rethrowStorage(error: unknown): never {
  if (isMissingStorage(error)) throw new SheetsStorageError();
  throw error;
}

function isMissingStorage(error: unknown): boolean {
  if (typeof error === 'object' && error && 'code' in error) {
    const code = String((error as { code: unknown }).code);
    return code === 'P2021' || code === 'P1001' || code === 'P1000' || code === 'P1017' || code === 'P2024';
  }
  return false;
}
