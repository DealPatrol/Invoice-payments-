import { nanoid } from 'nanoid';
import { isDemoMode } from './config';
import { prisma } from './db';
import { getJob } from './field-service';
import { fieldDemo } from './field-demo-store';
import { createInvoice } from './invoice-service';
import { demoStore } from './demo-store';
import type { Invoice } from './types';
import {
  buildBillLines,
  expenseBilledAmount,
  summarize,
  timeAmount,
  validateExpense,
  validateTimeEntry,
  type ExpenseRecord,
  type NewExpense,
  type NewTimeEntry,
  type TimeEntryRecord,
  type TimeExpenseList,
} from './time-expenses-math';

/*
 * Time tracking and job expenses, billed to the client in one tap.
 * The feature set follows BosBooks (github.com/wesbos/freshbos, MIT): time on projects, billable
 * expenses with markup, and "invoice unbilled time and expenses". The code here is written for
 * Invoice Jot's own Next.js + Prisma stack; no BosBooks code is copied.
 */

export * from './time-expenses-math';

/* ---------- Demo store (DEMO_MODE previews) ---------- */

const demo = {
  time: [] as Array<TimeEntryRecord & { userId: string }>,
  expenses: [] as Array<ExpenseRecord & { userId: string }>,
};

export function resetTimeExpenseDemo(): void {
  demo.time = [];
  demo.expenses = [];
}

/* ---------- Service ---------- */

type TimeRow = { id: string; jobId: string; description: string; minutes: number; hourlyRate: number; workDate: Date; invoiceId: string | null };
type ExpenseRow = { id: string; jobId: string; description: string; amount: number; markupPercent: number; billable: boolean; spentOn: Date; invoiceId: string | null };

function presentTime(row: TimeRow): TimeEntryRecord {
  return { ...row, workDate: row.workDate.toISOString(), amount: timeAmount(row.minutes, row.hourlyRate) };
}

function presentExpense(row: ExpenseRow): ExpenseRecord {
  return { ...row, spentOn: row.spentOn.toISOString(), billedAmount: expenseBilledAmount(row.amount, row.markupPercent) };
}

async function assertJob(userId: string, jobId: string) {
  const job = await getJob(userId, jobId);
  if (!job) throw new Error('Job not found');
  return job;
}

export async function listTimeExpenses(userId: string, jobId: string): Promise<TimeExpenseList> {
  await assertJob(userId, jobId);
  let time: TimeEntryRecord[];
  let expenses: ExpenseRecord[];
  if (isDemoMode()) {
    time = demo.time.filter((row) => row.userId === userId && row.jobId === jobId);
    expenses = demo.expenses.filter((row) => row.userId === userId && row.jobId === jobId);
  } else {
    const [timeRows, expenseRows] = await Promise.all([
      prisma.timeEntry.findMany({ where: { userId, jobId }, orderBy: { workDate: 'desc' } }),
      prisma.jobExpense.findMany({ where: { userId, jobId }, orderBy: { spentOn: 'desc' } }),
    ]);
    time = timeRows.map(presentTime);
    expenses = expenseRows.map(presentExpense);
  }
  return { time, expenses, summary: summarize(time, expenses) };
}

export async function addTimeEntry(userId: string, jobId: string, raw: Partial<NewTimeEntry>): Promise<TimeEntryRecord> {
  await assertJob(userId, jobId);
  const input = validateTimeEntry(raw);
  if (isDemoMode()) {
    const record = { id: `time_${nanoid(10)}`, userId, jobId, ...input, invoiceId: null, amount: timeAmount(input.minutes, input.hourlyRate) };
    demo.time.unshift(record);
    return record;
  }
  const row = await prisma.timeEntry.create({ data: { userId, jobId, ...input, workDate: new Date(input.workDate) } });
  return presentTime(row);
}

export async function addExpense(userId: string, jobId: string, raw: Partial<NewExpense>): Promise<ExpenseRecord> {
  await assertJob(userId, jobId);
  const input = validateExpense(raw);
  if (isDemoMode()) {
    const record = { id: `exp_${nanoid(10)}`, userId, jobId, ...input, invoiceId: null, billedAmount: expenseBilledAmount(input.amount, input.markupPercent) };
    demo.expenses.unshift(record);
    return record;
  }
  const row = await prisma.jobExpense.create({ data: { userId, jobId, ...input, spentOn: new Date(input.spentOn) } });
  return presentExpense(row);
}

/** Deletes an unbilled entry. Billed ones stay, so the invoice keeps its paper trail. */
export async function deleteTimeExpense(userId: string, jobId: string, kind: 'time' | 'expense', id: string): Promise<boolean> {
  if (isDemoMode()) {
    const list = kind === 'time' ? demo.time : demo.expenses;
    const index = list.findIndex((row) => row.id === id && row.userId === userId && row.jobId === jobId);
    if (index < 0) return false;
    if (list[index].invoiceId) throw new Error('This entry is already on an invoice and cannot be deleted');
    list.splice(index, 1);
    return true;
  }
  const where = { id, userId, jobId };
  const row = kind === 'time' ? await prisma.timeEntry.findFirst({ where }) : await prisma.jobExpense.findFirst({ where });
  if (!row) return false;
  if (row.invoiceId) throw new Error('This entry is already on an invoice and cannot be deleted');
  if (kind === 'time') await prisma.timeEntry.delete({ where: { id } });
  else await prisma.jobExpense.delete({ where: { id } });
  return true;
}

/** Creates a draft invoice for every unbilled hour and billable expense on the job, then marks them billed. */
export async function billUnbilled(userId: string, jobId: string, options: { dueInDays?: number; taxRate?: number } = {}): Promise<{ invoice: Invoice; lines: number }> {
  const job = await assertJob(userId, jobId);
  const { time, expenses } = await listTimeExpenses(userId, jobId);
  const items = buildBillLines(time, expenses);
  if (items.length === 0) throw new Error('Nothing to bill yet: add time or a billable expense first');
  const due = new Date();
  due.setUTCDate(due.getUTCDate() + Math.min(Math.max(Math.round(options.dueInDays ?? 14), 0), 120));
  const timeIds = time.filter((entry) => !entry.invoiceId).map((entry) => entry.id);
  const expenseIds = expenses.filter((expense) => expense.billable && !expense.invoiceId).map((expense) => expense.id);
  const { invoice } = await createInvoice(userId, {
    clientId: isDemoMode() ? undefined : job.clientId,
    clientName: job.clientName,
    clientEmail: job.clientEmail,
    country: job.country || 'US',
    currency: job.currency,
    dueDate: due.toISOString().slice(0, 10),
    taxRate: Math.min(Math.max(options.taxRate ?? 0, 0), 0.5),
    notes: `Time and materials for ${job.title}.`,
    items,
    jobId: isDemoMode() ? undefined : jobId,
  });
  if (isDemoMode()) {
    for (const row of demo.time) if (timeIds.includes(row.id)) row.invoiceId = invoice.id;
    for (const row of demo.expenses) if (expenseIds.includes(row.id)) row.invoiceId = invoice.id;
    demoStore.attachOrigin(invoice.id, { jobId, jobTitle: job.title });
    fieldDemo.rememberInvoice(userId, jobId, { id: invoice.id, invoiceNumber: invoice.invoiceNumber, status: invoice.status, total: invoice.total });
  } else {
    await prisma.$transaction([
      prisma.timeEntry.updateMany({ where: { id: { in: timeIds }, userId, invoiceId: null }, data: { invoiceId: invoice.id } }),
      prisma.jobExpense.updateMany({ where: { id: { in: expenseIds }, userId, invoiceId: null }, data: { invoiceId: invoice.id } }),
    ]);
  }
  return { invoice, lines: items.length };
}
