import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { appUrl, isDemoMode } from '@/lib/config';
import { prisma } from '@/lib/db';
import { demoStore } from '@/lib/demo-store';
import { consentText, parseSmsConsent } from '@/lib/sms/consent';
import { deliver, smsConfigured, smsEnabled } from '@/lib/sms/deliver';
import { normalizePhone } from '@/lib/sms/phone';
import { isValidTimeZone } from '@/lib/sms/quiet-hours';
import { payLinkDecision } from '@/lib/sms/text-pay';
import { getTenantId, UnauthorizedError } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

const REASONS: Record<string, string> = {
  disabled: 'Texting is turned off. Set SMS_ENABLED=true to send texts.',
  no_phone: 'Add a mobile number for this customer.',
  bad_phone: 'Enter a US or Canada mobile number.',
  no_consent: 'Confirm the customer agreed to receive invoice texts.',
  opted_out: 'This number opted out. They can text START to opt back in. Invoice Jot will not text them until then.',
};

const bodySchema = z.object({
  phone: z.string().optional(),
  consent: z.union([z.boolean(), z.string()]).optional(),
  customerTimezone: z.string().optional(),
  ownerTimezone: z.string().optional(),
});

function shopName(user: { company?: string | null; name?: string | null } | null | undefined): string {
  return user?.company?.trim() || user?.name?.trim() || 'Invoice Jot';
}

export async function GET(_request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const userId = await getTenantId();
    if (isDemoMode()) {
      const invoice = demoStore.getById(params.id);
      if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      return NextResponse.json({
        enabled: smsEnabled(),
        configured: smsConfigured(),
        phone: '',
        customerTimezone: '',
        ownerTimezone: '',
        optedOut: false,
        consented: false,
        shopName: 'Invoice Jot',
        disclosure: consentText('Invoice Jot'),
        invoiceNumber: invoice.invoiceNumber,
      });
    }
    const invoice = await prisma.invoice.findFirst({
      where: { id: params.id, userId },
      include: { client: true, user: { select: { company: true, name: true, timezone: true } } },
    });
    if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const name = shopName(invoice.user);
    const phone = normalizePhone(invoice.client.phone) || '';
    const [suppression, consent] = phone
      ? await Promise.all([
          prisma.smsSuppression.findUnique({ where: { phone } }),
          prisma.smsConsent.findUnique({ where: { userId_phone: { userId, phone } } }),
        ])
      : [null, null];
    const optedOut = Boolean(suppression) || Boolean(consent?.optedOut);
    return NextResponse.json({
      enabled: smsEnabled(),
      configured: smsConfigured(),
      phone: invoice.client.phone || '',
      customerTimezone: invoice.client.timezone || '',
      ownerTimezone: invoice.user.timezone || '',
      optedOut,
      consented: Boolean(consent?.optedIn) && !optedOut,
      shopName: name,
      disclosure: consentText(name),
      invoiceNumber: invoice.invoiceNumber,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) return NextResponse.json({ error: error.message }, { status: 401 });
    const message = error instanceof Error ? error.message : 'Failed to load texting';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const userId = await getTenantId();
    const body = bodySchema.parse(await request.json());
    const attestConsent = parseSmsConsent(body.consent);

    if (isDemoMode()) {
      const invoice = demoStore.getById(params.id);
      if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      if (invoice.status === 'paid') return NextResponse.json({ error: 'This invoice is already paid.' }, { status: 409 });
      const decision = payLinkDecision({
        smsEnabled: smsEnabled(),
        phone: body.phone,
        consent: null,
        globallyOptedOut: false,
        attestConsent,
        shopName: 'Invoice Jot',
        invoiceNumber: invoice.invoiceNumber,
        currency: invoice.currency,
        total: invoice.total,
        lateFeePercent: invoice.lateFeePercent ?? 0,
        overdue: invoice.status === 'overdue' || new Date(invoice.dueDate).getTime() < Date.now(),
        payUrl: `${appUrl()}/pay/${invoice.payToken}`,
      });
      if (!decision.ok) return NextResponse.json({ error: REASONS[decision.reason], reason: decision.reason }, { status: 409 });
      return NextResponse.json({ sent: false, demo: true, to: decision.to, preview: decision.body });
    }

    const invoice = await prisma.invoice.findFirst({
      where: { id: params.id, userId },
      include: { client: true, user: { select: { company: true, name: true, timezone: true } } },
    });
    if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (invoice.status === 'paid') return NextResponse.json({ error: 'This invoice is already paid.' }, { status: 409 });

    const rawPhone = body.phone?.trim() || invoice.client.phone || '';
    const phone = normalizePhone(rawPhone);
    const [suppression, consent] = phone
      ? await Promise.all([
          prisma.smsSuppression.findUnique({ where: { phone } }),
          prisma.smsConsent.findUnique({ where: { userId_phone: { userId, phone } } }),
        ])
      : [null, null];
    const name = shopName(invoice.user);
    const decision = payLinkDecision({
      smsEnabled: smsEnabled(),
      phone: rawPhone,
      consent: consent ? { optedIn: consent.optedIn, optedOut: consent.optedOut } : null,
      globallyOptedOut: Boolean(suppression),
      attestConsent,
      shopName: name,
      invoiceNumber: invoice.invoiceNumber,
      currency: invoice.currency,
      total: invoice.total,
      lateFeePercent: invoice.lateFeePercent,
      overdue: invoice.status === 'overdue' || invoice.dueDate.getTime() < Date.now(),
      payUrl: `${appUrl()}/pay/${invoice.payToken}`,
    });
    if (!decision.ok) return NextResponse.json({ error: REASONS[decision.reason], reason: decision.reason }, { status: 409 });

    const customerTimezone = isValidTimeZone(body.customerTimezone) ? body.customerTimezone.trim() : undefined;
    const ownerTimezone = isValidTimeZone(body.ownerTimezone) ? body.ownerTimezone.trim() : undefined;
    await prisma.$transaction([
      prisma.smsConsent.upsert({
        where: { userId_phone: { userId, phone: decision.to } },
        create: {
          userId,
          clientId: invoice.clientId,
          phone: decision.to,
          optedIn: true,
          optedOut: false,
          method: 'owner_attestation',
          consentText: decision.disclosure,
          source: 'invoice_text',
          consentedAt: new Date(),
        },
        update: attestConsent
          ? {
              clientId: invoice.clientId,
              optedIn: true,
              optedOut: false,
              method: 'owner_attestation',
              consentText: decision.disclosure,
              source: 'invoice_text',
              consentedAt: new Date(),
              optedOutAt: null,
            }
          : { clientId: invoice.clientId },
      }),
      prisma.client.update({
        where: { id: invoice.clientId },
        data: { phone: decision.to, ...(customerTimezone ? { timezone: customerTimezone } : {}) },
      }),
      ...(ownerTimezone ? [prisma.user.update({ where: { id: userId }, data: { timezone: ownerTimezone } })] : []),
    ]);

    const result = await deliver({ to: decision.to, body: decision.body });
    await prisma.smsMessage.create({
      data: {
        userId,
        invoiceId: invoice.id,
        phone: decision.to,
        direction: 'outbound',
        body: decision.body,
        kind: 'pay_link',
        status: result.status,
        reason: result.status === 'sent' ? undefined : result.reason,
        twilioSid: result.status === 'sent' ? result.sid : undefined,
      },
    });
    if (result.status === 'sent') return NextResponse.json({ sent: true, to: decision.to, sid: result.sid });
    const status = result.status === 'unconfigured' || result.status === 'disabled' ? 503 : 502;
    return NextResponse.json({ sent: false, error: result.reason, reason: result.status }, { status });
  } catch (error) {
    if (error instanceof UnauthorizedError) return NextResponse.json({ error: error.message }, { status: 401 });
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.flatten() }, { status: 400 });
    const message = error instanceof Error ? error.message : 'Failed to text the pay link';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
