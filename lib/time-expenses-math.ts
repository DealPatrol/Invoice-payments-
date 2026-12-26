import type { LineItem } from './types';

/*
 * Pure time-and-expense math, safe to import in client components.
 * Feature set modeled on BosBooks (github.com/wesbos/freshbos, MIT); code written fresh for Invoice Jot.
 */

export interface TimeEntryRecord {
  id: string;
  jobId: string;
  description: string;
  minutes: number;
  hourlyRate: number;
  workDate: string;
  invoiceId: string | null;
  amount: number;
}

export interface ExpenseRecord {
  id: string;
  jobId: string;
  description: string;
  amount: number;
  markupPercent: number;
  billable: boolean;
  spentOn: string;
  invoiceId: string | null;
  billedAmount: number;
}

export interface TimeExpenseSummary {
  unbilledMinutes: number;
  unbilledTime: number;
  unbilledExpenses: number;
  unbilledTotal: number;
  expenseCost: number;
}

export interface TimeExpenseList {
  time: TimeEntryRecord[];
  expenses: ExpenseRecord[];
  summary: TimeExpenseSummary;
}

export interface NewTimeEntry {
  description: string;
  minutes: number;
  hourlyRate: number;
  workDate: string;
}

export interface NewExpense {
  description: string;
  amount: number;
  markupPercent: number;
  billable: boolean;
  spentOn: string;
}

/* ---------- Pure helpers (unit tested) ---------- */

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function timeAmount(minutes: number, hourlyRate: number): number {
  return round2((minutes / 60) * hourlyRate);
}

export function expenseBilledAmount(amount: number, markupPercent: number): number {
  return round2(amount * (1 + markupPercent / 100));
}

export function summarize(time: TimeEntryRecord[], expenses: ExpenseRecord[]): TimeExpenseSummary {
  const openTime = time.filter((entry) => !entry.invoiceId);
  const openExpenses = expenses.filter((expense) => expense.billable && !expense.invoiceId);
  const unbilledMinutes = openTime.reduce((sum, entry) => sum + entry.minutes, 0);
  // Same grouping as buildBillLines, so the "Bill $X" figure is exactly what the invoice will total.
  const unbilledTime = round2(laborGroups(openTime).reduce((sum, group) => sum + group.amount, 0));
  const unbilledExpenses = round2(openExpenses.reduce((sum, expense) => sum + expense.billedAmount, 0));
  const expenseCost = round2(expenses.reduce((sum, expense) => sum + expense.amount, 0));
  return { unbilledMinutes, unbilledTime, unbilledExpenses, unbilledTotal: round2(unbilledTime + unbilledExpenses), expenseCost };
}

export function formatHours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/**
 * Invoice lines for the unbilled work: one line per hourly rate (hours as the quantity)
 * and one line per billable expense (markup folded into the price).
 */
export function buildBillLines(time: TimeEntryRecord[], expenses: ExpenseRecord[]): LineItem[] {
  const lines: LineItem[] = [];
  for (const group of laborGroups(time.filter((item) => !item.invoiceId))) {
    const notes = [...new Set(group.entries.map((entry) => entry.description.trim()).filter(Boolean))].slice(0, 4).join('; ');
    const hours = round2(group.minutes / 60);
    // Hours as the quantity only when that multiplies out to the exact labor total. Otherwise
    // (20 minutes is 0.333... hours) bill one line at the exact amount so the invoice never drifts by a cent.
    const exact = Math.abs(hours * group.rate - group.amount) < 0.000001;
    lines.push({
      description: `Labor, ${formatHours(group.minutes)}${exact ? '' : ` at ${group.rate}/h`}${notes ? ` (${notes})` : ''}`,
      quantity: exact ? hours : 1,
      unitRate: exact ? group.rate : group.amount,
    });
  }
  for (const expense of expenses.filter((item) => item.billable && !item.invoiceId)) {
    lines.push({ description: expense.description, quantity: 1, unitRate: expense.billedAmount });
  }
  return lines;
}

interface LaborGroup {
  rate: number;
  minutes: number;
  amount: number;
  entries: TimeEntryRecord[];
}

/** Unbilled time grouped by hourly rate, highest rate first, each group priced once on its total minutes. */
function laborGroups(time: TimeEntryRecord[]): LaborGroup[] {
  const byRate = new Map<number, TimeEntryRecord[]>();
  for (const entry of time) byRate.set(entry.hourlyRate, [...(byRate.get(entry.hourlyRate) ?? []), entry]);
  return [...byRate.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([rate, entries]) => {
      const minutes = entries.reduce((sum, entry) => sum + entry.minutes, 0);
      return { rate, minutes, amount: timeAmount(minutes, rate), entries };
    });
}

export function validateTimeEntry(input: Partial<NewTimeEntry>): NewTimeEntry {
  const description = String(input.description ?? '').trim().slice(0, 200);
  const minutes = Math.round(Number(input.minutes));
  const hourlyRate = Number(input.hourlyRate);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 24 * 60) throw new Error('Enter between 1 minute and 24 hours of time');
  if (!Number.isFinite(hourlyRate) || hourlyRate < 0 || hourlyRate > 10000) throw new Error('Enter an hourly rate between 0 and 10,000');
  return { description, minutes, hourlyRate: round2(hourlyRate), workDate: validDate(input.workDate) };
}

export function validateExpense(input: Partial<NewExpense>): NewExpense {
  const description = String(input.description ?? '').trim().slice(0, 200);
  const amount = Number(input.amount);
  const markupPercent = Number(input.markupPercent ?? 0);
  if (!description) throw new Error('Add a description for the expense');
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) throw new Error('Enter an expense amount above 0');
  if (!Number.isFinite(markupPercent) || markupPercent < 0 || markupPercent > 500) throw new Error('Enter a markup between 0 and 500 percent');
  return { description, amount: round2(amount), markupPercent, billable: input.billable !== false, spentOn: validDate(input.spentOn) };
}

function validDate(value: unknown): string {
  if (!value) return new Date().toISOString();
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) throw new Error('Enter a valid date');
  return date.toISOString();
}

