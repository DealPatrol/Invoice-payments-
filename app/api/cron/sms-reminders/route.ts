import { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { appUrl, isDemoMode } from '@/lib/config';
import { prisma } from '@/lib/db';
import { amountDue } from '@/lib/sms/amount-due';
import { deliver, smsConfigured, smsEnabled } from '@/lib/sms/deliver';
import { dispatchSmsReminders, type ReminderCandidate } from '@/lib/sms/dispatch';
import { normalizePhone } from '@/lib/sms/phone';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function authorize(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret && request.headers.get('authorization') === `Bearer ${secret}`);
}

async function loadCandidates(): Promise<ReminderCandidate[]> {
  const invoices = await prisma.invoice.findMany({
    where: {
      status: { in: ['sent', 'pending', 'overdue'] },
      client: { phone: { not: null } },
    },
    include: {
      client: true,
      user: { select: { company: true, name: true, timezone: true } },
      smsReminders: true,
    },
  });
  const phones = [...new Set(invoices.map((invoice) => normalizePhone(invoice.client.phone)).filter((phone): phone is string => Boolean(phone)))];
  if (phones.length === 0) return [];
  const [suppressed, consents] = await Promise.all([
    prisma.smsSuppression.findMany({ where: { phone: { in: phones } } }),
    prisma.smsConsent.findMany({ where: { phone: { in: phones } } }),
  ]);
  const suppressedSet = new Set(suppressed.map((row) => row.phone));
  const consentByKey = new Map(consents.map((row) => [`${row.userId}:${row.phone}`, row]));

  const candidates: ReminderCandidate[] = [];
  for (const invoice of invoices) {
    const phone = normalizePhone(invoice.client.phone);
    if (!phone) continue;
    const consent = consentByKey.get(`${invoice.userId}:${phone}`) ?? null;
    const optedOut = suppressedSet.has(phone) || Boolean(consent?.optedOut);
    candidates.push({
      invoiceId: invoice.id,
      userId: invoice.userId,
      status: invoice.status,
      dueDate: invoice.dueDate,
      invoiceNumber: invoice.invoiceNumber,
      currency: invoice.currency,
      amountDue: amountDue(invoice.total, invoice.lateFeePercent, true),
      payUrl: `${appUrl()}/pay/${invoice.payToken}`,
      shopName: invoice.user.company || invoice.user.name || 'Invoice Jot',
      phone,
      customerTimeZone: invoice.client.timezone,
      ownerTimeZone: invoice.user.timezone,
      sentOffsets: invoice.smsReminders.map((row) => row.offset),
      optedOut,
      hasConsent: Boolean(consent?.optedIn) && !optedOut,
    });
  }
  return candidates;
}

/** Hourly check. Sends one overdue nudge per invoice when the local time is 8:00am–7:59pm and a schedule slot is due. */
export async function GET(request: NextRequest) {
  if (!authorize(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!smsEnabled()) return NextResponse.json({ sent: 0, deferred: 0, skipped: 0, failed: 0, skippedReason: 'sms disabled' });
  if (isDemoMode()) return NextResponse.json({ sent: 0, deferred: 0, skipped: 0, failed: 0, skippedReason: 'demo mode' });
  if (!smsConfigured()) return NextResponse.json({ sent: 0, deferred: 0, skipped: 0, failed: 0, skippedReason: 'twilio not configured' });

  const summary = await dispatchSmsReminders(await loadCandidates(), {
    now: new Date(),
    deliver: (input) => deliver(input),
    record: async (row) => {
      await prisma.smsMessage.create({
        data: {
          userId: row.userId,
          invoiceId: row.invoiceId,
          phone: row.phone,
          direction: 'outbound',
          body: row.body,
          kind: 'reminder',
          status: row.status,
          reason: row.reason,
          twilioSid: row.twilioSid,
        },
      });
      if (row.status !== 'sent') return;
      for (const offset of row.offsets) {
        try {
          await prisma.smsReminder.create({ data: { invoiceId: row.invoiceId, offset } });
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') continue;
          throw error;
        }
      }
    },
  });
  return NextResponse.json(summary);
}
