/** IRS estimated-tax due dates. If the 15th is a weekend or DC holiday, the next business day is used. */

export interface EstimatedTaxDeadline {
  id: string;
  taxYear: number;
  quarter: 1 | 2 | 3 | 4;
  period: string;
  /** Calendar due date before the weekend/holiday rule, YYYY-MM-DD. */
  statutoryDate: string;
  /** Observed due date after the weekend/holiday rule, YYYY-MM-DD. */
  dueDate: string;
  label: string;
}

const PERIODS: Record<1 | 2 | 3 | 4, string> = {
  1: 'Jan 1 – Mar 31',
  2: 'Apr 1 – May 31',
  3: 'Jun 1 – Aug 31',
  4: 'Sep 1 – Dec 31',
};

function utcDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function nthWeekday(year: number, month: number, weekday: number, n: number): Date {
  const first = utcDate(year, month, 1);
  const offset = (weekday - first.getUTCDay() + 7) % 7;
  return utcDate(year, month, 1 + offset + (n - 1) * 7);
}

function observedFixedHoliday(year: number, month: number, day: number): Date {
  const date = utcDate(year, month, day);
  const weekday = date.getUTCDay();
  if (weekday === 6) return utcDate(year, month, day - 1);
  if (weekday === 0) return utcDate(year, month, day + 1);
  return date;
}

/** District of Columbia legal holidays that can move an IRS due date. */
export function dcHolidays(year: number): Set<string> {
  const days = [
    observedFixedHoliday(year, 1, 1),
    nthWeekday(year, 1, 1, 3), // MLK Day
    nthWeekday(year, 2, 1, 3), // Washington's Birthday
    utcDate(year, 5, 31 - ((utcDate(year, 5, 31).getUTCDay() + 6) % 7)), // Memorial Day
    observedFixedHoliday(year, 6, 19),
    observedFixedHoliday(year, 7, 4),
    nthWeekday(year, 9, 1, 1),
    nthWeekday(year, 10, 1, 2),
    observedFixedHoliday(year, 11, 11),
    nthWeekday(year, 11, 4, 4),
    observedFixedHoliday(year, 12, 25),
  ];
  return new Set(days.map(iso));
}

export function nextBusinessDay(date: Date): Date {
  const cursor = new Date(date.getTime());
  for (let i = 0; i < 10; i += 1) {
    const weekday = cursor.getUTCDay();
    if (weekday !== 0 && weekday !== 6 && !dcHolidays(cursor.getUTCFullYear()).has(iso(cursor))) {
      return cursor;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return cursor;
}

function deadline(taxYear: number, quarter: 1 | 2 | 3 | 4, year: number, month: number, day: number): EstimatedTaxDeadline {
  const statutory = utcDate(year, month, day);
  const observed = nextBusinessDay(statutory);
  const dueDate = iso(observed);
  return {
    id: `${taxYear}-q${quarter}`,
    taxYear,
    quarter,
    period: PERIODS[quarter],
    statutoryDate: iso(statutory),
    dueDate,
    label: `Q${quarter} ${taxYear}`,
  };
}

/** 2026 and 2027 tax-year estimated payments, covering the 2026–2027 filing window. */
export const ESTIMATED_TAX_DEADLINES: EstimatedTaxDeadline[] = [
  deadline(2026, 1, 2026, 4, 15),
  deadline(2026, 2, 2026, 6, 15),
  deadline(2026, 3, 2026, 9, 15),
  deadline(2026, 4, 2027, 1, 15),
  deadline(2027, 1, 2027, 4, 15),
  deadline(2027, 2, 2027, 6, 15),
  deadline(2027, 3, 2027, 9, 15),
  deadline(2027, 4, 2028, 1, 15),
];

export function deadlinesForYear(taxYear: number): EstimatedTaxDeadline[] {
  return ESTIMATED_TAX_DEADLINES.filter((item) => item.taxYear === taxYear);
}

export function parseIsoDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return utcDate(year, month, day);
}

export function daysUntil(dueDate: string, now: Date = new Date()): number {
  const due = parseIsoDate(dueDate);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due.getTime() - today) / 86_400_000);
}

export function nextDeadline(now: Date = new Date()): EstimatedTaxDeadline | null {
  return ESTIMATED_TAX_DEADLINES.find((item) => daysUntil(item.dueDate, now) >= 0) ?? null;
}

export function upcomingDeadlines(now: Date = new Date()): EstimatedTaxDeadline[] {
  return ESTIMATED_TAX_DEADLINES.filter((item) => daysUntil(item.dueDate, now) >= 0);
}

export function formatDeadlineDate(dueDate: string): string {
  return parseIsoDate(dueDate).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** True when today is exactly one week before the observed due date. */
export function isReminderDay(dueDate: string, now: Date = new Date()): boolean {
  return daysUntil(dueDate, now) === 7;
}
