// Quiet hours adapted from DealPatrol/fpg-local-growth lib/sms.js.
// Invoice Jot does not text from 8:00pm through 7:59am in the customer's timezone.
// The owner's timezone is the fallback. America/Chicago is the last resort, matching the donor default.

export const QUIET_START_HOUR = 20;
export const QUIET_END_HOUR = 8;
export const DEFAULT_TIME_ZONE = 'America/Chicago';

export function isValidTimeZone(timeZone: string | null | undefined): timeZone is string {
  const value = timeZone?.trim();
  if (!value) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(customer?: string | null, owner?: string | null): string {
  if (isValidTimeZone(customer)) return customer.trim();
  if (isValidTimeZone(owner)) return owner.trim();
  return DEFAULT_TIME_ZONE;
}

export function localParts(date: Date, timeZone: string): { year: number; month: number; day: number; hour: number; minute: number } {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const bag: Record<string, string> = {};
  for (const part of dtf.formatToParts(date)) {
    if (part.type !== 'literal') bag[part.type] = part.value;
  }
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: Number(bag.hour) % 24,
    minute: Number(bag.minute),
  };
}

export function inQuietHours(timeZone: string, now = new Date()): boolean {
  const hour = localParts(now, timeZone).hour;
  return hour >= QUIET_START_HOUR || hour < QUIET_END_HOUR;
}

function offsetMs(instant: Date, timeZone: string): number {
  const parts = localParts(instant, timeZone);
  const wallAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, 0);
  const floored = instant.getTime() - (instant.getTime() % 60000);
  return wallAsUtc - floored;
}

/** UTC instant for a wall-clock time in an IANA timezone. */
export function zonedDateTime(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute, 0);
  const corrected = wall - offsetMs(new Date(wall), timeZone);
  return new Date(wall - offsetMs(new Date(corrected), timeZone));
}

/** Next moment a text is allowed. Returns `now` when it is already inside 8:00am–7:59pm. */
export function nextAllowedSendAt(now: Date, timeZone: string): Date {
  if (!inQuietHours(timeZone, now)) return now;
  const parts = localParts(now, timeZone);
  const morning = parts.hour < QUIET_END_HOUR;
  const day = morning ? parts.day : parts.day + 1;
  const base = new Date(Date.UTC(parts.year, parts.month - 1, day));
  return zonedDateTime(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), QUIET_END_HOUR, 0, timeZone);
}

/** Whole calendar days from `due` to `now` in `timeZone`. Positive means the due date is in the past. */
export function calendarDaysAfter(due: Date, now: Date, timeZone: string): number {
  const start = localParts(due, timeZone);
  const end = localParts(now, timeZone);
  const startUtc = Date.UTC(start.year, start.month - 1, start.day);
  const endUtc = Date.UTC(end.year, end.month - 1, end.day);
  return Math.round((endUtc - startUtc) / 86400000);
}
