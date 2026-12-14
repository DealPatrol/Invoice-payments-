/**
 * Opt-in overdue reminders. Each invoice is off until the user turns it on.
 * The default schedule is 3, 7, and 14 days past due. The daily cron sends
 * only the newest reached day that has not already been logged.
 */

export const DEFAULT_REMINDER_OFFSETS = [3, 7, 14] as const;

export const REMINDER_INACTIVE_NOTE =
  'Automatic reminders are inactive until RESEND_API_KEY and RESEND_FROM_EMAIL are set.';

export function reminderScheduleKey(offset: number): string {
  return `overdue+${offset}`;
}

export function parseReminderOffsets(raw: string | number[] | null | undefined): number[] {
  const parts = Array.isArray(raw) ? raw.map(String) : String(raw ?? '').split(/[^0-9]+/);
  const offsets = [...new Set(
    parts.map((value) => Math.round(Number(value))).filter((n) => Number.isFinite(n) && n > 0 && n <= 365),
  )].sort((a, b) => a - b);
  return offsets.length ? offsets : [...DEFAULT_REMINDER_OFFSETS];
}

export function formatReminderOffsets(raw: string | number[] | null | undefined): string {
  return parseReminderOffsets(raw).join(',');
}

export function daysPastDue(due: Date, now: Date): number {
  const dueMs = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  const nowMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((nowMs - dueMs) / 86_400_000);
}

export function offsetAlreadySent(sent: readonly string[], offset: number): boolean {
  const key = reminderScheduleKey(offset);
  return sent.some((entry) => entry === key || entry.startsWith(`${key}@`));
}

/** Newest schedule day that has been reached and not logged. */
export function dueReminderOffset(daysLate: number, offsets: number[], sent: readonly string[]): number | null {
  if (daysLate < 1) return null;
  const reached = parseReminderOffsets(offsets).filter((offset) => daysLate >= offset);
  if (!reached.length) return null;
  const offset = reached[reached.length - 1];
  return offsetAlreadySent(sent, offset) ? null : offset;
}

export function reminderEmailCopy(input: {
  clientName: string;
  invoiceNumber: string;
  currency: string;
  amountDue: number;
  daysLate: number;
  payUrl: string;
  lateFeeNote?: string;
}): { subject: string; text: string } {
  const days = `${input.daysLate} day${input.daysLate === 1 ? '' : 's'}`;
  const subject = `Invoice ${input.invoiceNumber} is ${days} past due`;
  const text = [
    `Hello ${input.clientName},`,
    '',
    `${subject}.`,
    `Amount due: ${input.currency} ${input.amountDue.toFixed(2)}`,
    input.lateFeeNote || '',
    input.payUrl ? `Pay online: ${input.payUrl}` : '',
  ].filter((line) => line !== '').join('\n');
  return { subject, text };
}
