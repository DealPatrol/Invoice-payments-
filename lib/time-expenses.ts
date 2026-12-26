import { nanoid } from 'nanoid';
import { isDemoMode } from './config';
import { prisma } from './db';
import { getJob } from './field-service';
import { fieldDemo } from './field-demo-store';
import { createInvoice, createInvoiceInTransaction } from './invoice-service';
import { demoStore } from './demo-store';
import type { CreateInvoiceInput, Invoice } from './types';
import { resetTimeExpenseDemo, timeExpenseDemo as demo } from './time-expenses-demo';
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

export { resetTimeExpenseDemo };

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
  // One conditional delete, so an entry that gets billed a moment earlier is never removed.
  const where = { id, userId, jobId, invoiceId: null };
  const result = kind === 'time' ? await prisma.timeEntry.deleteMany({ where }) : await prisma.jobExpense.deleteMany({ where });
  if (result.count === 1) return true;
  const exists = kind === 'time'
    ? await prisma.timeEntry.findFirst({ where: { id, userId, jobId }, select: { id: true } })
    : await prisma.jobExpense.findFirst({ where: { id, userId, jobId }, select: { id: true } });
  if (exists) throw new Error('This entry is already on an invoice and cannot be deleted');
  return false;
}

function invoiceInput(job: Awaited<ReturnType<typeof assertJob>>, jobId: string, items: CreateInvoiceInput['items'], options: { dueInDays?: number; taxRate?: number }): CreateInvoiceInput {
  const due = new Date();
  due.setUTCDate(due.getUTCDate() + Math.min(Math.max(Math.round(options.dueInDays ?? 14), 0), 120));
  const taxRate = Number(options.taxRate ?? 0);
  return {
    clientId: isDemoMode() ? undefined : job.clientId,
    clientName: job.clientName,
    clientEmail: job.clientEmail,
    country: job.country || 'US',
    currency: job.currency,
    dueDate: due.toISOString().slice(0, 10),
    taxRate: Number.isFinite(taxRate) ? Math.min(Math.max(taxRate, 0), 0.5) : 0,
    notes: `Time and materials for ${job.title}.`,
    items,
    jobId: isDemoMode() ? undefined : jobId,
  };
}

const NOTHING_TO_BILL = 'Nothing to bill yet: add time or a billable expense first';

/**
 * Creates a draft invoice for every unbilled hour and billable expense on the job and marks them billed.
 * In Postgres it all runs in one transaction with the job row locked, so two taps (or two devices)
 * can never bill the same work twice, and a failure leaves nothing half done.
 */
export async function billUnbilled(userId: string, jobId: string, options: { dueInDays?: number; taxRate?: number } = {}): Promise<{ invoice: Invoice; lines: number }> {
  const job = await assertJob(userId, jobId);

  if (isDemoMode()) {
    const { time, expenses } = await listTimeExpenses(userId, jobId);
    const items = buildBillLines(time, expenses);
    if (items.length === 0) throw new Error(NOTHING_TO_BILL);
    const timeIds = time.filter((entry) => !entry.invoiceId).map((entry) => entry.id);
    const expenseIds = expenses.filter((expense) => expense.billable && !expense.invoiceId).map((expense) => expense.id);
    const { invoice } = await createInvoice(userId, invoiceInput(job, jobId, items, options));
    for (const row of demo.time) if (timeIds.includes(row.id)) row.invoiceId = invoice.id;
    for (const row of demo.expenses) if (expenseIds.includes(row.id)) row.invoiceId = invoice.id;
    demoStore.attachOrigin(invoice.id, { jobId, jobTitle: job.title });
    fieldDemo.rememberInvoice(userId, jobId, { id: invoice.id, invoiceNumber: invoice.invoiceNumber, status: invoice.status, total: invoice.total });
    return { invoice, lines: items.length };
  }

  return prisma.$transaction(async (tx) => {
    // Waits for any other billing run on this job to finish before reading what is unbilled.
    await tx.$queryRaw`SELECT "id" FROM "Job" WHERE "id" = ${jobId} AND "userId" = ${userId} FOR UPDATE`;
    const [timeRows, expenseRows] = await Promise.all([
      tx.timeEntry.findMany({ where: { userId, jobId, invoiceId: null }, orderBy: { workDate: 'desc' } }),
      tx.jobExpense.findMany({ where: { userId, jobId, invoiceId: null, billable: true }, orderBy: { spentOn: 'desc' } }),
    ]);
    const time = timeRows.map(presentTime);
    const expenses = expenseRows.map(presentExpense);
    const items = buildBillLines(time, expenses);
    if (items.length === 0) throw new Error(NOTHING_TO_BILL);
    const invoice = await createInvoiceInTransaction(tx, userId, invoiceInput(job, jobId, items, options));
    const [timeMarked, expenseMarked] = await Promise.all([
      tx.timeEntry.updateMany({ where: { id: { in: time.map((entry) => entry.id) }, userId, invoiceId: null }, data: { invoiceId: invoice.id } }),
      tx.jobExpense.updateMany({ where: { id: { in: expenses.map((expense) => expense.id) }, userId, invoiceId: null }, data: { invoiceId: invoice.id } }),
    ]);
    if (timeMarked.count !== time.length || expenseMarked.count !== expenses.length) {
      throw new Error('Some of this work was billed at the same moment. Refresh and try again.');
    }
    return { invoice, lines: items.length };
  });
}
