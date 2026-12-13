import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dispatchSmsReminders, type ReminderCandidate, type ReminderRecord } from '@/lib/sms/dispatch';
import { offsetsHandledBy, planOverdueSms } from '@/lib/sms/schedule';

const findMany = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({
  prisma: { invoice: { findMany } },
}));

import { GET } from '@/app/api/cron/sms-reminders/route';

function candidate(overrides: Partial<ReminderCandidate> = {}): ReminderCandidate {
  return {
    invoiceId: 'inv_1',
    userId: 'user_1',
    status: 'sent',
    dueDate: new Date('2026-06-14T16:00:00Z'),
    invoiceNumber: 'INV-9',
    currency: 'USD',
    amountDue: 80,
    payUrl: 'https://invoicejot.test/pay/tok',
    shopName: 'Rivera Plumbing',
    phone: '(555) 555-0100',
    customerTimeZone: 'America/New_York',
    ownerTimeZone: 'America/Chicago',
    sentOffsets: [],
    optedOut: false,
    hasConsent: true,
    ...overrides,
  };
}

describe('overdue SMS reminder schedule', () => {
  beforeEach(() => {
    findMany.mockReset();
    delete process.env.SMS_ENABLED;
    delete process.env.CRON_SECRET;
  });

  it('sends on day 1, 7, 14, and 30, and skips the days in between', () => {
    const noon = (day: number) => new Date(`2026-06-${String(day).padStart(2, '0')}T16:00:00Z`);
    const plan = (now: Date, sentOffsets: number[] = []) => planOverdueSms({
      status: 'sent',
      dueDate: new Date('2026-06-14T16:00:00Z'),
      now,
      customerTimeZone: 'America/New_York',
      sentOffsets,
      optedOut: false,
      hasConsent: true,
      hasPhone: true,
    });

    expect(plan(noon(14))).toMatchObject({ action: 'skip', reason: 'not_overdue' });
    expect(plan(noon(15))).toMatchObject({ action: 'send', offset: 1, daysOverdue: 1 });
    expect(plan(noon(16), [1])).toMatchObject({ action: 'skip', reason: 'not_scheduled' });
    expect(plan(noon(21), [1])).toMatchObject({ action: 'send', offset: 7 });
    expect(plan(new Date('2026-06-28T16:00:00Z'), [1, 7])).toMatchObject({ action: 'send', offset: 14 });
    expect(plan(new Date('2026-07-14T16:00:00Z'), [1, 7, 14])).toMatchObject({ action: 'send', offset: 30 });
  });

  it('sends only the latest missed slot and marks the earlier ones handled', () => {
    const plan = planOverdueSms({
      status: 'overdue',
      dueDate: new Date('2026-06-07T16:00:00Z'),
      now: new Date('2026-06-15T16:00:00Z'),
      customerTimeZone: 'America/New_York',
      sentOffsets: [],
      optedOut: false,
      hasConsent: true,
      hasPhone: true,
    });
    expect(plan).toMatchObject({ action: 'send', offset: 7, daysOverdue: 8 });
    expect(offsetsHandledBy(7)).toEqual([1, 7]);
  });

  it('defers during quiet hours and never schedules an opted-out or unconsented number', () => {
    const base = {
      status: 'overdue',
      dueDate: new Date('2026-06-13T16:00:00Z'),
      now: new Date('2026-06-15T01:00:00Z'), // 9:00pm EDT on June 14, one local day overdue
      customerTimeZone: 'America/New_York',
      sentOffsets: [] as number[],
      optedOut: false,
      hasConsent: true,
      hasPhone: true,
    };
    const deferred = planOverdueSms(base);
    expect(deferred).toMatchObject({ action: 'defer', reason: 'quiet_hours', offset: 1 });
    if (deferred.action === 'defer') expect(deferred.sendAt.toISOString()).toBe('2026-06-15T12:00:00.000Z');

    expect(planOverdueSms({ ...base, customerTimeZone: 'Not/AZone', ownerTimeZone: 'America/Los_Angeles', now: new Date('2026-06-15T14:30:00Z') }).action).toBe('defer');
    expect(planOverdueSms({ ...base, optedOut: true, now: new Date('2026-06-15T16:00:00Z') })).toMatchObject({ action: 'skip', reason: 'opted_out' });
    expect(planOverdueSms({ ...base, hasConsent: false, now: new Date('2026-06-15T16:00:00Z') })).toMatchObject({ action: 'skip', reason: 'no_consent' });
    expect(planOverdueSms({ ...base, status: 'paid', now: new Date('2026-06-15T16:00:00Z') })).toMatchObject({ action: 'skip', reason: 'status' });
  });

  it('does not call the sender for quiet hours or opt-outs, and sends once when the slot is open', async () => {
    const deliver = vi.fn(async (input: { to: string; body: string }) => ({ status: 'sent' as const, sid: input.to ? 'SM1' : 'SM1' }));
    const record = vi.fn(async (row: ReminderRecord) => {
      expect(row.invoiceId).toBeTruthy();
    });
    const summary = await dispatchSmsReminders([
      candidate({ invoiceId: 'quiet', customerTimeZone: 'America/New_York' }),
      candidate({ invoiceId: 'opted', optedOut: true }),
      candidate({ invoiceId: 'open', customerTimeZone: 'America/Chicago' }),
    ], {
      now: new Date('2026-06-15T12:30:00Z'), // 8:30am EDT (open), 7:30am CDT (quiet)
      deliver,
      record,
    });

    expect(deliver).toHaveBeenCalledOnce();
    expect(deliver.mock.calls[0][0].to).toBe('+15555550100');
    expect(deliver.mock.calls[0][0].body).toContain('https://invoicejot.test/pay/tok');
    expect(summary.sent).toBe(1);
    expect(summary.deferred).toBe(1);
    expect(summary.results.find((row) => row.invoiceId === 'opted')).toMatchObject({ action: 'skip', reason: 'opted_out' });
    expect(record).toHaveBeenCalledOnce();
    expect(record.mock.calls[0][0].offsets).toEqual([1]);
  });

  it('leaves the reminder cron idle when SMS is off', async () => {
    process.env.CRON_SECRET = 'cron-secret';
    const denied = await GET(new NextRequest('http://localhost/api/cron/sms-reminders'));
    expect(denied.status).toBe(401);

    const response = await GET(new NextRequest('http://localhost/api/cron/sms-reminders', {
      headers: { authorization: 'Bearer cron-secret' },
    }));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ sent: 0, skippedReason: 'sms disabled' });
    expect(findMany).not.toHaveBeenCalled();
  });
});
