import { describe, expect, it } from 'vitest';
import {
  buildBillLines,
  expenseBilledAmount,
  formatHours,
  summarize,
  timeAmount,
  validateExpense,
  validateTimeEntry,
  type ExpenseRecord,
  type TimeEntryRecord,
} from '../lib/time-expenses-math';

const t = (id: string, minutes: number, rate: number, extra: Partial<TimeEntryRecord> = {}): TimeEntryRecord => ({
  id, jobId: 'j1', description: 'Framing', minutes, hourlyRate: rate, workDate: '2026-12-20T00:00:00.000Z', invoiceId: null, amount: timeAmount(minutes, rate), ...extra,
});
const e = (id: string, amount: number, markup: number, extra: Partial<ExpenseRecord> = {}): ExpenseRecord => ({
  id, jobId: 'j1', description: 'Lumber', amount, markupPercent: markup, billable: true, spentOn: '2026-12-20T00:00:00.000Z', invoiceId: null, billedAmount: expenseBilledAmount(amount, markup), ...extra,
});

describe('time and expense billing', () => {
  it('prices time by the minute and expenses with markup', () => {
    expect(timeAmount(90, 60)).toBe(90);
    expect(timeAmount(20, 75)).toBe(25);
    expect(expenseBilledAmount(200, 15)).toBe(230);
    expect(formatHours(135)).toBe('2h 15m');
    expect(formatHours(45)).toBe('45m');
  });

  it('only counts unbilled time and billable, unbilled expenses', () => {
    const summary = summarize(
      [t('a', 60, 50), t('b', 30, 50, { invoiceId: 'inv1' })],
      [e('x', 100, 10), e('y', 40, 0, { billable: false }), e('z', 10, 0, { invoiceId: 'inv1' })],
    );
    expect(summary).toEqual({ unbilledMinutes: 60, unbilledTime: 50, unbilledExpenses: 110, unbilledTotal: 160, expenseCost: 150 });
  });

  it('groups labor by rate and adds one line per billable expense', () => {
    const lines = buildBillLines([t('a', 60, 50), t('b', 30, 50, { description: 'Cleanup' }), t('c', 120, 80)], [e('x', 100, 10), e('y', 40, 0, { billable: false })]);
    expect(lines).toEqual([
      { description: 'Labor, 2h (Framing)', quantity: 2, unitRate: 80 },
      { description: 'Labor, 1h 30m (Framing; Cleanup)', quantity: 1.5, unitRate: 50 },
      { description: 'Lumber', quantity: 1, unitRate: 110 },
    ]);
  });

  it('keeps the invoice total equal to the Bill button when hours do not divide evenly', () => {
    const time = [t('a', 20, 75), t('b', 10, 75, { description: 'Cleanup' })];
    const lines = buildBillLines(time, []);
    expect(lines).toEqual([{ description: 'Labor, 30m (Framing; Cleanup)', quantity: 0.5, unitRate: 75 }]);
    const odd = buildBillLines([t('a', 20, 75)], []);
    expect(odd).toEqual([{ description: 'Labor, 20m at 75/h (Framing)', quantity: 1, unitRate: 25 }]);
    const invoiceTotal = odd.reduce((sum, line) => sum + line.quantity * line.unitRate, 0);
    expect(invoiceTotal).toBe(summarize([t('a', 20, 75)], []).unbilledTotal);
  });

  it('rejects bad input with plain messages', () => {
    expect(() => validateTimeEntry({ minutes: 0, hourlyRate: 50 })).toThrow(/1 minute/);
    expect(() => validateTimeEntry({ minutes: 30, hourlyRate: -1 })).toThrow(/hourly rate/);
    expect(() => validateExpense({ description: '', amount: 5 })).toThrow(/description/);
    expect(validateExpense({ description: 'Permit', amount: 75 }).billable).toBe(true);
  });
});
