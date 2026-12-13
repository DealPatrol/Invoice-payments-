// Overdue SMS schedule. Slots are 1, 7, 14, and 30 days after the due date (same spacing as Invoice Studio).
// A missed earlier slot is not sent as a second text: only the latest reached slot goes out, and the earlier ones are consumed with it.
// Quiet hours defer the send until 8:00am in the customer's timezone (owner timezone, then America/Chicago).

import { calendarDaysAfter, inQuietHours, nextAllowedSendAt, resolveTimeZone } from './quiet-hours';

export const SMS_REMINDER_OFFSETS = [1, 7, 14, 30] as const;

export type SmsPlan =
  | { action: 'skip'; reason: string; timeZone: string }
  | { action: 'defer'; reason: 'quiet_hours'; sendAt: Date; offset: number; kind: string; timeZone: string }
  | { action: 'send'; offset: number; kind: string; daysOverdue: number; timeZone: string };

const CLOSED = new Set(['paid', 'draft', 'void', 'cancelled']);

export function offsetsHandledBy(offset: number): number[] {
  return SMS_REMINDER_OFFSETS.filter((slot) => slot <= offset);
}

export function planOverdueSms(input: {
  status: string;
  dueDate: Date;
  now: Date;
  customerTimeZone?: string | null;
  ownerTimeZone?: string | null;
  sentOffsets: number[];
  optedOut: boolean;
  hasConsent: boolean;
  hasPhone: boolean;
}): SmsPlan {
  const timeZone = resolveTimeZone(input.customerTimeZone, input.ownerTimeZone);
  if (!input.hasPhone) return { action: 'skip', reason: 'no_phone', timeZone };
  if (input.optedOut) return { action: 'skip', reason: 'opted_out', timeZone };
  if (!input.hasConsent) return { action: 'skip', reason: 'no_consent', timeZone };
  if (CLOSED.has(input.status)) return { action: 'skip', reason: 'status', timeZone };

  const daysOverdue = calendarDaysAfter(input.dueDate, input.now, timeZone);
  if (daysOverdue <= 0) return { action: 'skip', reason: 'not_overdue', timeZone };

  const due = SMS_REMINDER_OFFSETS.filter((offset) => offset <= daysOverdue && !input.sentOffsets.includes(offset));
  if (due.length === 0) return { action: 'skip', reason: 'not_scheduled', timeZone };
  const offset = due[due.length - 1];
  const kind = `sms-overdue+${offset}`;
  if (inQuietHours(timeZone, input.now)) {
    return { action: 'defer', reason: 'quiet_hours', sendAt: nextAllowedSendAt(input.now, timeZone), offset, kind, timeZone };
  }
  return { action: 'send', offset, kind, daysOverdue, timeZone };
}
