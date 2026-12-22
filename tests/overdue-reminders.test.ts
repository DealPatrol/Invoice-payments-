import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_REMINDER_OFFSETS,
  daysPastDue,
  dueReminderOffset,
  formatReminderOffsets,
  parseReminderOffsets,
  reminderEmailCopy,
  reminderScheduleKey,
} from '@/lib/reminders';
import { reminderDelivery } from '@/lib/studio-mail';

const db = vi.hoisted(() => ({
  invoice: { findMany: vi.fn(), update: vi.fn() },
  reminderLog: { create: vi.fn(), deleteMany: vi.fn() },
  taxDeadlineReminder: { findMany: vi.fn() },
  taxDeadlineReminderLog: { create: vi.fn(), deleteMany: vi.fn() },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));

import { GET as runReminders } from '@/app/api/cron/reminders/route';

function utcDaysAgo(days: number): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days));
}

describe('overdue reminder schedule', () => {
  it('defaults to 3, 7, and 14 days and keeps a custom list', () => {
    expect(parseReminderOffsets('')).toEqual([...DEFAULT_REMINDER_OFFSETS]);
    expect(parseReminderOffsets('14, 3, 7, 3')).toEqual([3, 7, 14]);
    expect(formatReminderOffsets(' 7, 21 ')).toBe('7,21');
  });

  it('sends only the newest reached day, and never that day twice', () => {
    expect(dueReminderOffset(2, [3, 7, 14], [])).toBeNull();
    expect(dueReminderOffset(3, [3, 7, 14], [])).toBe(3);
    expect(dueReminderOffset(10, [3, 7, 14], [])).toBe(7);
    expect(dueReminderOffset(10, [3, 7, 14], [reminderScheduleKey(7)])).toBeNull();
    expect(dueReminderOffset(10, [3, 7, 14], ['overdue+7@2026-02-09'])).toBeNull();
    expect(daysPastDue(utcDaysAgo(14), new Date())).toBe(14);
  });

  it('includes a Pay online link when the invoice has one', () => {
    const copy = reminderEmailCopy({
      clientName: 'Ada',
      invoiceNumber: 'INV-9',
      currency: 'USD',
      amountDue: 40,
      daysLate: 3,
      payUrl: 'https://invoicejot.com/pay/tok',
    });
    expect(copy.subject).toMatch(/3 days past due/);
    expect(copy.text).toContain('Pay online: https://invoicejot.com/pay/tok');
    expect(reminderEmailCopy({
      clientName: 'Ada', invoiceNumber: 'INV-9', currency: 'USD', amountDue: 40, daysLate: 3, payUrl: '',
    }).text).not.toContain('Pay online');
  });
});

describe('reminder email provider', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    vi.stubEnv('AGENTMAIL_API_KEY', '');
    vi.stubEnv('STUDIO_EMAIL_PROVIDER', '');
  });

  it('stays inactive until the provider key is set', () => {
    expect(reminderDelivery().active).toBe(false);
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Invoice Jot <billing@example.com>');
    expect(reminderDelivery().active).toBe(true);
  });
});

describe('GET /api/cron/reminders', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('DEMO_MODE', 'false');
    vi.stubEnv('CRON_SECRET', 'cron-secret');
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    vi.stubEnv('NEXTAUTH_URL', 'https://invoicejot.com');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: 'email_1' }) });
    db.reminderLog.create.mockResolvedValue({ id: 'log_1' });
    db.invoice.update.mockResolvedValue({});
    db.taxDeadlineReminder.findMany.mockResolvedValue([]);
  });

  function call() {
    return runReminders(new NextRequest('http://localhost/api/cron/reminders', {
      headers: { authorization: 'Bearer cron-secret' },
    }));
  }

  it('rejects a missing cron secret', async () => {
    const response = await runReminders(new NextRequest('http://localhost/api/cron/reminders'));
    expect(response.status).toBe(401);
  });

  it('runs without sending when the provider key is missing', async () => {
    const response = await call();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ sent: 0, inactive: true });
    expect(db.invoice.findMany).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('emails only an opted-in invoice once and logs the schedule day', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Invoice Jot <billing@example.com>');
    const invoice = {
      id: 'inv_1',
      invoiceNumber: 'INV-1',
      payToken: 'tok',
      status: 'sent',
      currency: 'USD',
      total: 80,
      lateFeePercent: 0,
      dueDate: utcDaysAgo(7),
      reminderOffsets: '3,7,14',
      remindersEnabled: true,
      client: { name: 'Ada', email: 'ada@example.com' },
      reminderLogs: [],
    };
    db.invoice.findMany.mockResolvedValue([invoice]);

    const first = await call();
    expect(first.status).toBe(200);
    await expect(first.json()).resolves.toMatchObject({ sent: 1, inactive: false });
    expect(db.invoice.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ remindersEnabled: true }),
    }));
    expect(db.reminderLog.create).toHaveBeenCalledWith({
      data: { invoiceId: 'inv_1', kind: 'overdue+7', scheduleKey: 'overdue+7', sentTo: 'ada@example.com' },
    });
    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(body.text).toContain('Pay online: https://invoicejot.com/pay/tok');
    expect(body.to).toEqual(['ada@example.com']);

    db.invoice.findMany.mockResolvedValue([{
      ...invoice,
      reminderLogs: [{ scheduleKey: 'overdue+7', kind: 'overdue+7' }],
    }]);
    const second = await call();
    await expect(second.json()).resolves.toMatchObject({ sent: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not send twice when the log already exists', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Invoice Jot <billing@example.com>');
    db.invoice.findMany.mockResolvedValue([{
      id: 'inv_1',
      invoiceNumber: 'INV-1',
      payToken: 'tok',
      status: 'sent',
      currency: 'USD',
      total: 80,
      lateFeePercent: 0,
      dueDate: utcDaysAgo(3),
      reminderOffsets: '3,7,14',
      client: { name: 'Ada', email: 'ada@example.com' },
      reminderLogs: [],
    }]);
    db.reminderLog.create.mockRejectedValue({ code: 'P2002' });
    const response = await call();
    await expect(response.json()).resolves.toMatchObject({ sent: 0, failed: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the log when the email was accepted but the invoice update fails', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Invoice Jot <billing@example.com>');
    db.invoice.findMany.mockResolvedValue([{
      id: 'inv_1',
      invoiceNumber: 'INV-1',
      payToken: 'tok',
      status: 'sent',
      currency: 'USD',
      total: 80,
      lateFeePercent: 0,
      dueDate: utcDaysAgo(3),
      reminderOffsets: '3,7,14',
      client: { name: 'Ada', email: 'ada@example.com' },
      reminderLogs: [],
    }]);
    db.invoice.update.mockRejectedValue(new Error('db down'));
    const response = await call();
    await expect(response.json()).resolves.toMatchObject({ sent: 1, failed: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(db.reminderLog.deleteMany).not.toHaveBeenCalled();
  });

  it('releases the claim when the provider rejects the email', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Invoice Jot <billing@example.com>');
    db.invoice.findMany.mockResolvedValue([{
      id: 'inv_1',
      invoiceNumber: 'INV-1',
      payToken: 'tok',
      status: 'sent',
      currency: 'USD',
      total: 80,
      lateFeePercent: 0,
      dueDate: utcDaysAgo(3),
      reminderOffsets: '3,7,14',
      client: { name: 'Ada', email: 'ada@example.com' },
      reminderLogs: [],
    }]);
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
    const response = await call();
    await expect(response.json()).resolves.toMatchObject({ sent: 0, failed: 1 });
    expect(db.reminderLog.deleteMany).toHaveBeenCalledWith({ where: { invoiceId: 'inv_1', scheduleKey: 'overdue+3' } });
  });
});
