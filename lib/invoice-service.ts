import { nanoid } from 'nanoid';
import type { Prisma } from '@prisma/client';
import { isDemoMode } from './config';
import { prisma } from './db';
import { demoStore } from './demo-store';
import { assertCanConvert, isChangeOrderStatus, isEstimateStatus, transitionChangeOrder } from './estimate-domain';
import { formatReminderOffsets } from './reminders';
import { releaseDemoBilledWork } from './time-expenses-demo';
import type { CreateInvoiceInput, DashboardStats, Invoice, InvoiceStatus } from './types';

type PrismaInvoice = {
  id: string;
  invoiceNumber: string;
  payToken: string;
  status: string;
  currency: string;
  amount: number;
  tax: number;
  total: number;
  issueDate: Date;
  dueDate: Date;
  paidDate: Date | null;
  network: string | null;
  notes: string | null;
  recurring: boolean;
  lateFeePercent: number;
  payScore: number;
  remindersEnabled?: boolean;
  reminderOffsets?: string;
  reminderLogs?: Array<{ kind: string; scheduleKey: string | null; sentTo: string; sentAt: Date }>;
  stripeSessionId: string | null;
  jobId?: string | null;
  job?: { id: string; title: string } | null;
  convertedFrom?: { id: string; estimateNumber: string } | null;
  client: { name: string; email: string; country: string };
  items: Array<{ description: string; quantity: number; unitPrice: number }>;
};

export type DataMode = 'postgres' | 'demo';

function toInvoice(row: PrismaInvoice): Invoice {
  return {
    id: row.id,
    invoiceNumber: row.invoiceNumber,
    clientName: row.client.name,
    clientEmail: row.client.email,
    country: row.client.country,
    currency: row.currency,
    network: row.network ?? '',
    status: row.status as InvoiceStatus,
    dueDate: row.dueDate.toISOString().slice(0, 10),
    issuedDate: row.issueDate.toISOString().slice(0, 10),
    paidDate: row.paidDate?.toISOString().slice(0, 10),
    subtotal: row.amount,
    taxRate: row.amount > 0 ? row.tax / row.amount : 0,
    taxAmount: row.tax,
    total: row.total,
    notes: row.notes ?? '',
    items: row.items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitRate: item.unitPrice,
    })),
    payToken: row.payToken,
    stripeSessionId: row.stripeSessionId ?? undefined,
    recurring: row.recurring,
    lateFeePercent: row.lateFeePercent,
    payScore: row.payScore,
    remindersEnabled: row.remindersEnabled ?? false,
    reminderOffsets: row.reminderOffsets || '3,7,14',
    reminderLogs: row.reminderLogs?.map((log) => ({
      kind: log.scheduleKey || log.kind,
      sentAt: log.sentAt.toISOString(),
      sentTo: log.sentTo,
    })),
    jobId: row.jobId ?? undefined,
    jobTitle: row.job?.title,
    estimateId: row.convertedFrom?.id,
    estimateNumber: row.convertedFrom?.estimateNumber,
  };
}

const invoiceInclude = {
  client: true,
  items: true,
  job: { select: { id: true, title: true } },
  convertedFrom: { select: { id: true, estimateNumber: true } },
  reminderLogs: { orderBy: { sentAt: 'desc' as const } },
} as const;

export async function listInvoices(
  userId: string,
  filters?: { status?: string; search?: string }
): Promise<{ invoices: Invoice[]; mode: DataMode }> {
  if (isDemoMode()) return { invoices: demoStore.list(filters), mode: 'demo' };

  const rows = await prisma.invoice.findMany({
    where: {
      userId,
      ...(filters?.status && filters.status !== 'all' ? { status: filters.status } : {}),
      ...(filters?.search
        ? {
            OR: [
              { invoiceNumber: { contains: filters.search, mode: 'insensitive' as const } },
              { client: { name: { contains: filters.search, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    },
    include: invoiceInclude,
    orderBy: { createdAt: 'desc' },
  });
  return { invoices: rows.map(toInvoice), mode: 'postgres' };
}

export async function getInvoice(userId: string, id: string): Promise<Invoice | null> {
  if (isDemoMode()) return demoStore.getById(id);
  const row = await prisma.invoice.findFirst({
    where: { id, userId },
    include: invoiceInclude,
  });
  return row ? toInvoice(row) : null;
}

export async function getInvoiceByPayToken(token: string): Promise<Invoice | null> {
  if (isDemoMode()) return demoStore.getByPayToken(token);
  const row = await prisma.invoice.findUnique({
    where: { payToken: token },
    include: invoiceInclude,
  });
  return row ? toInvoice(row) : null;
}

function clientEmail(input: CreateInvoiceInput): string {
  if (input.clientEmail) return input.clientEmail.toLowerCase();
  return `${input.clientName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@no-email.invoiceos`;
}


export async function createInvoice(
  userId: string,
  input: CreateInvoiceInput
): Promise<{ invoice: Invoice; mode: DataMode }> {
  if (isDemoMode()) return { invoice: demoStore.create(input), mode: 'demo' };
  const invoice = await prisma.$transaction((tx) => createInvoiceRow(tx, userId, input));
  return { invoice: toInvoice(invoice), mode: 'postgres' };
}

type Tx = Prisma.TransactionClient;

/** Creates the invoice inside a caller's transaction, so other writes can commit or roll back with it. */
export async function createInvoiceInTransaction(tx: Tx, userId: string, input: CreateInvoiceInput): Promise<Invoice> {
  return toInvoice(await createInvoiceRow(tx, userId, input));
}

async function createInvoiceRow(tx: Tx, userId: string, input: CreateInvoiceInput) {
  const subtotal = input.items.reduce(
    (sum, item) => sum + item.quantity * item.unitRate,
    0
  );
  const tax = subtotal * input.taxRate;
  const email = clientEmail(input);

  {
    const client = input.clientId
      ? await tx.client.findFirst({ where: { id: input.clientId, userId } })
      : await tx.client.upsert({
          where: { userId_email: { userId, email } },
          update: {
            name: input.clientName,
            country: input.country,
            currency: input.currency,
          },
          create: {
            userId,
            name: input.clientName,
            email,
            country: input.country,
            currency: input.currency,
          },
        });
    if (!client) throw new Error('Client not found');
    if (input.jobId) {
      const job = await tx.job.findFirst({ where: { id: input.jobId, userId } });
      if (!job) throw new Error('Job not found');
      if (job.clientId !== client.id) throw new Error('Job belongs to a different client');
    }
    const count = await tx.invoice.count({ where: { userId } });
    const invoice = await tx.invoice.create({
      data: {
        userId,
        clientId: client.id,
        jobId: input.jobId,
        invoiceNumber: `INV-${new Date().getUTCFullYear()}-${String(count + 1).padStart(4, '0')}`,
        payToken: nanoid(20),
        currency: input.currency,
        amount: subtotal,
        tax,
        total: subtotal + tax,
        issueDate: new Date(),
        dueDate: new Date(input.dueDate),
        network: input.network || null,
        notes: input.notes || null,
        recurring: input.recurring ?? false,
        lateFeePercent: input.lateFeePercent ?? 0,
        remindersEnabled: input.remindersEnabled ?? false,
        reminderOffsets: formatReminderOffsets(input.reminderOffsets),
        items: {
          create: input.items.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitRate,
            taxRate: input.taxRate,
            total: item.quantity * item.unitRate,
          })),
        },
      },
      include: invoiceInclude,
    });
    if (input.linkEstimateId) {
      const estimate = await tx.estimate.findFirst({ where: { id: input.linkEstimateId, userId } });
      if (!estimate) throw new Error('Estimate not found');
      const status = isEstimateStatus(estimate.status) ? estimate.status : 'draft';
      assertCanConvert(status, Boolean(estimate.convertedInvoiceId));
      await tx.estimate.update({
        where: { id: estimate.id },
        data: { status: 'converted', convertedInvoiceId: invoice.id },
      });
    }
    if (input.linkChangeOrderId) {
      const changeOrder = await tx.changeOrder.findFirst({ where: { id: input.linkChangeOrderId, userId } });
      if (!changeOrder) throw new Error('Change order not found');
      if (changeOrder.resolution === 'amended') {
        throw new Error('This change order was added to the estimate. Convert the estimate instead of invoicing it twice.');
      }
      const status = isChangeOrderStatus(changeOrder.status) ? changeOrder.status : 'draft';
      if (changeOrder.resolution === 'invoiced' || changeOrder.invoiceId || status === 'declined' || status === 'invoiced') {
        throw new Error(status === 'declined' ? 'This change order was declined' : 'This change order cannot be invoiced');
      }
      transitionChangeOrder(status, 'invoiced');
      await tx.changeOrder.update({
        where: { id: changeOrder.id },
        data: { status: 'invoiced', resolution: 'invoiced', invoiceId: invoice.id },
      });
    }
    return invoice;
  }
}

export async function updateInvoiceStatus(
  userId: string,
  id: string,
  status: InvoiceStatus
): Promise<Invoice | null> {
  if (isDemoMode()) return demoStore.updateStatus(id, status);
  const existing = await prisma.invoice.findFirst({ where: { id, userId } });
  if (!existing) return null;
  const row = await prisma.invoice.update({
    where: { id },
    data: { status, paidDate: status === 'paid' ? new Date() : undefined },
    include: invoiceInclude,
  });
  return toInvoice(row);
}

export async function updateInvoiceReminders(
  userId: string,
  id: string,
  input: { remindersEnabled?: boolean; reminderOffsets?: string }
): Promise<Invoice | null> {
  if (isDemoMode()) return demoStore.updateReminders(id, input);
  const existing = await prisma.invoice.findFirst({ where: { id, userId } });
  if (!existing) return null;
  const row = await prisma.invoice.update({
    where: { id },
    data: {
      ...(input.remindersEnabled !== undefined ? { remindersEnabled: input.remindersEnabled } : {}),
      ...(input.reminderOffsets !== undefined ? { reminderOffsets: formatReminderOffsets(input.reminderOffsets) } : {}),
    },
    include: invoiceInclude,
  });
  return toInvoice(row);
}

export async function deleteInvoice(userId: string, id: string): Promise<boolean> {
  if (isDemoMode()) {
    const removed = demoStore.delete(id);
    if (removed) releaseDemoBilledWork(id);
    return removed;
  }
  return prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findFirst({ where: { id, userId }, select: { id: true, status: true } });
    if (!invoice) return false;
    const [time, expenses] = await Promise.all([
      tx.timeEntry.count({ where: { invoiceId: id, userId } }),
      tx.jobExpense.count({ where: { invoiceId: id, userId } }),
    ]);
    if (time + expenses > 0) {
      // A draft that billed time or expenses can be deleted, which puts that work back on the job to bill again.
      // A sent or paid one keeps its billed work, so the same hours are never charged twice.
      if (invoice.status !== 'draft') {
        throw new InvoiceDeleteBlockedError('This invoice billed time or expenses and has already gone out, so it cannot be deleted. Mark it void or cancelled instead.');
      }
      await tx.timeEntry.updateMany({ where: { invoiceId: id, userId }, data: { invoiceId: null } });
      await tx.jobExpense.updateMany({ where: { invoiceId: id, userId }, data: { invoiceId: null } });
    }
    const result = await tx.invoice.deleteMany({ where: { id, userId } });
    return result.count === 1;
  });
}

export class InvoiceDeleteBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvoiceDeleteBlockedError';
  }
}

export async function getDashboardStats(
  userId: string
): Promise<{ stats: DashboardStats; mode: DataMode }> {
  if (isDemoMode()) return { stats: demoStore.stats(), mode: 'demo' };
  const invoices = await prisma.invoice.findMany({
    where: { userId },
    select: { status: true, total: true, payScore: true },
  });
  const totalRevenue = invoices.reduce((sum, invoice) => sum + invoice.total, 0);
  const collected = invoices
    .filter((invoice) => invoice.status === 'paid')
    .reduce((sum, invoice) => sum + invoice.total, 0);
  return {
    stats: {
      totalRevenue,
      collected,
      outstandingCount: invoices.filter((invoice) =>
        ['sent', 'pending'].includes(invoice.status)
      ).length,
      overdueCount: invoices.filter((invoice) => invoice.status === 'overdue').length,
      collectionRate: totalRevenue ? Math.round((collected / totalRevenue) * 1000) / 10 : 0,
      avgPayScore: invoices.length
        ? Math.round(invoices.reduce((sum, invoice) => sum + invoice.payScore, 0) / invoices.length)
        : 0,
    },
    mode: 'postgres',
  };
}
