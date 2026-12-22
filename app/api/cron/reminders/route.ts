import { NextRequest, NextResponse } from 'next/server';
import { appUrl, isDemoMode } from '@/lib/config';
import { prisma } from '@/lib/db';
import { daysPastDue, dueReminderOffset, parseReminderOffsets, reminderEmailCopy, reminderScheduleKey } from '@/lib/reminders';
import { reminderDelivery, sendReminderEmail } from '@/lib/studio-mail';
import { sendTaxDeadlineReminders } from '@/lib/tax/send-reminders';

function authorize(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret && request.headers.get('authorization') === `Bearer ${secret}`);
}

function isUniqueConflict(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'P2002';
}

/**
 * Daily overdue reminders for invoices the user opted in.
 * Sends nothing until RESEND_API_KEY and RESEND_FROM_EMAIL are set.
 * Each schedule day (default 3, 7, 14) is logged once on ReminderLog.scheduleKey.
 */
export async function GET(request: NextRequest) {
  if (!authorize(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ sent: 0, skipped: 'demo mode' });
  }
  const taxReminders = await sendTaxDeadlineReminders().catch((error) => {
    console.error('[tax-reminders] cron failed', error instanceof Error ? error.message : error);
    return { sent: 0, inactive: true, due: [] as string[] };
  });
  const delivery = reminderDelivery();
  if (!delivery.active) {
    return NextResponse.json({ sent: 0, inactive: true, note: delivery.note, taxReminders });
  }

  const now = new Date();
  const invoices = await prisma.invoice.findMany({
    where: {
      remindersEnabled: true,
      status: { in: ['sent', 'pending', 'overdue'] },
      dueDate: { lt: now },
      client: { email: { not: { endsWith: '@no-email.invoiceos' } } },
    },
    include: { client: true, reminderLogs: true },
  });

  let sent = 0;
  const failures: string[] = [];
  for (const invoice of invoices) {
    const daysLate = daysPastDue(invoice.dueDate, now);
    const sentKeys = invoice.reminderLogs.map((log) => log.scheduleKey || log.kind);
    const offset = dueReminderOffset(daysLate, parseReminderOffsets(invoice.reminderOffsets), sentKeys);
    if (offset == null) continue;
    const scheduleKey = reminderScheduleKey(offset);
    const to = invoice.client.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      failures.push(`${invoice.invoiceNumber}: invalid email`);
      continue;
    }

    try {
      await prisma.reminderLog.create({
        data: { invoiceId: invoice.id, kind: scheduleKey, scheduleKey, sentTo: to },
      });
    } catch (error) {
      if (isUniqueConflict(error)) continue;
      failures.push(`${invoice.invoiceNumber}: ${error instanceof Error ? error.message : 'could not log reminder'}`);
      continue;
    }

    const overdue = daysLate > 0;
    const lateFee = overdue ? invoice.total * (invoice.lateFeePercent / 100) : 0;
    const amountDue = invoice.total + lateFee;
    const copy = reminderEmailCopy({
      clientName: invoice.client.name,
      invoiceNumber: invoice.invoiceNumber,
      currency: invoice.currency,
      amountDue,
      daysLate,
      payUrl: `${appUrl()}/pay/${invoice.payToken}`,
      lateFeeNote: lateFee > 0
        ? `This includes a ${invoice.lateFeePercent}% late fee (${invoice.currency} ${lateFee.toFixed(2)}).`
        : '',
    });

    let delivered = false;
    try {
      await sendReminderEmail({ to, subject: copy.subject, text: copy.text }, delivery.provider);
      delivered = true;
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { lastReminderAt: now, ...(invoice.status !== 'overdue' ? { status: 'overdue' } : {}) },
      });
      console.info('[invoice-reminders] sent', { invoiceNumber: invoice.invoiceNumber, scheduleKey, to });
      sent += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'send failed';
      if (!delivered) {
        await prisma.reminderLog.deleteMany({ where: { invoiceId: invoice.id, scheduleKey } });
        failures.push(`${invoice.invoiceNumber}: ${message}`);
      } else {
        // The provider accepted the message. Keep the log so the next run does not send it again.
        console.error('[invoice-reminders] sent but invoice update failed', { invoiceNumber: invoice.invoiceNumber, scheduleKey, message });
        failures.push(`${invoice.invoiceNumber}: sent, follow-up update failed`);
        sent += 1;
      }
    }
  }

  return NextResponse.json({ sent, failed: failures.length, failures, inactive: false, taxReminders });
}
