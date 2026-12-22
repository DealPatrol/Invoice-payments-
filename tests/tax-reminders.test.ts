import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  taxDeadlineReminder: { findMany: vi.fn(), findUnique: vi.fn(), upsert: vi.fn() },
  taxDeadlineReminderLog: { create: vi.fn(), deleteMany: vi.fn() },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));

import { getServerSession } from 'next-auth';
import { GET as status } from '@/app/api/tax-reminders/status/route';
import { POST as saveOptIn } from '@/app/api/tax-reminders/route';
import { sendTaxDeadlineReminders } from '@/lib/tax/send-reminders';

describe('tax reminder opt-in', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv('DEMO_MODE', 'false');
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    vi.mocked(getServerSession).mockResolvedValue(null);
    db.taxDeadlineReminder.findMany.mockResolvedValue([]);
    db.taxDeadlineReminder.upsert.mockResolvedValue({ enabled: true });
  });

  it('reports email as inactive and refuses opt-in when Resend is not configured', async () => {
    const probe = await status();
    await expect(probe.json()).resolves.toMatchObject({ emailConfigured: false, optedIn: false });
    const save = await saveOptIn(new NextRequest('http://localhost/api/tax-reminders', {
      method: 'POST',
      body: JSON.stringify({ enabled: true }),
    }));
    expect(save.status).toBe(409);
    expect(db.taxDeadlineReminder.upsert).not.toHaveBeenCalled();
  });

  it('defaults the signed-in opt-in to off and sends nothing unless enabled', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Invoice Jot <billing@example.com>');
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'u1' } } as never);
    db.taxDeadlineReminder.findUnique.mockResolvedValue(null);
    const probe = await status();
    await expect(probe.json()).resolves.toMatchObject({ emailConfigured: true, signedIn: true, optedIn: false });

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const none = await sendTaxDeadlineReminders(new Date(2027, 0, 8));
    expect(none.sent).toBe(0);
    expect(db.taxDeadlineReminder.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { enabled: true },
    }));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('emails an opted-in account a week before the deadline', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('RESEND_FROM_EMAIL', 'Invoice Jot <billing@example.com>');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'email_1' }) });
    vi.stubGlobal('fetch', fetchMock);
    db.taxDeadlineReminder.findMany.mockResolvedValue([{
      userId: 'u1',
      enabled: true,
      user: { email: 'owner@shop.com' },
      logs: [],
    }]);
    db.taxDeadlineReminderLog.create.mockResolvedValue({ id: 'log_1' });
    const result = await sendTaxDeadlineReminders(new Date(2027, 0, 8));
    expect(result.sent).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(body.to).toEqual(['owner@shop.com']);
    expect(body.subject).toMatch(/January 15, 2027/);
  });
});
