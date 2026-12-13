// Turns overdue invoices into at most one SMS each, skipping opted-out numbers and quiet hours.

import type { DeliverResult } from './deliver';
import { overdueReminderText, formatMoney } from './messages';
import { normalizePhone } from './phone';
import { offsetsHandledBy, planOverdueSms } from './schedule';

export type ReminderCandidate = {
  invoiceId: string;
  userId: string;
  status: string;
  dueDate: Date;
  invoiceNumber: string;
  currency: string;
  amountDue: number;
  payUrl: string;
  shopName: string;
  phone: string | null;
  customerTimeZone?: string | null;
  ownerTimeZone?: string | null;
  sentOffsets: number[];
  optedOut: boolean;
  hasConsent: boolean;
};

export type ReminderRecord = {
  invoiceId: string;
  userId: string;
  phone: string;
  offsets: number[];
  body: string;
  status: string;
  reason?: string;
  twilioSid?: string;
};

export type DispatchSummary = {
  sent: number;
  deferred: number;
  skipped: number;
  failed: number;
  results: Array<{ invoiceId: string; action: string; reason?: string }>;
};

export async function dispatchSmsReminders(
  candidates: ReminderCandidate[],
  opts: {
    now: Date;
    deliver: (input: { to: string; body: string }) => Promise<DeliverResult>;
    record: (row: ReminderRecord) => Promise<void>;
  },
): Promise<DispatchSummary> {
  const summary: DispatchSummary = { sent: 0, deferred: 0, skipped: 0, failed: 0, results: [] };
  for (const candidate of candidates) {
    const phone = normalizePhone(candidate.phone);
    const plan = planOverdueSms({
      status: candidate.status,
      dueDate: candidate.dueDate,
      now: opts.now,
      customerTimeZone: candidate.customerTimeZone,
      ownerTimeZone: candidate.ownerTimeZone,
      sentOffsets: candidate.sentOffsets,
      optedOut: candidate.optedOut,
      hasConsent: candidate.hasConsent,
      hasPhone: Boolean(phone),
    });
    if (plan.action === 'skip') {
      summary.skipped += 1;
      summary.results.push({ invoiceId: candidate.invoiceId, action: 'skip', reason: plan.reason });
      continue;
    }
    if (plan.action === 'defer') {
      summary.deferred += 1;
      summary.results.push({ invoiceId: candidate.invoiceId, action: 'defer', reason: plan.sendAt.toISOString() });
      continue;
    }
    const body = overdueReminderText({
      shopName: candidate.shopName,
      invoiceNumber: candidate.invoiceNumber,
      amount: formatMoney(candidate.currency, candidate.amountDue),
      payUrl: candidate.payUrl,
      daysOverdue: plan.daysOverdue,
    });
    const result = await opts.deliver({ to: phone as string, body });
    if (result.status !== 'sent') {
      summary.failed += 1;
      summary.results.push({ invoiceId: candidate.invoiceId, action: 'failed', reason: result.reason });
      await opts.record({
        invoiceId: candidate.invoiceId,
        userId: candidate.userId,
        phone: phone as string,
        offsets: [],
        body,
        status: result.status,
        reason: result.reason,
      });
      continue;
    }
    await opts.record({
      invoiceId: candidate.invoiceId,
      userId: candidate.userId,
      phone: phone as string,
      offsets: offsetsHandledBy(plan.offset),
      body,
      status: 'sent',
      twilioSid: result.sid,
    });
    summary.sent += 1;
    summary.results.push({ invoiceId: candidate.invoiceId, action: 'send', reason: plan.kind });
  }
  return summary;
}
