import { NextResponse } from 'next/server';
import { appUrl } from '@/lib/config';
import { prisma } from '@/lib/db';
import { supportEmail } from '@/lib/legal';
import { smsEnabled } from '@/lib/sms/deliver';
import { handleInboundSms } from '@/lib/sms/inbound';
import { authorizeTwilio, emptyTwiml, readTwilioRequest, twimlMessage } from '@/lib/twilio/webhook';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function xml(body: string, status = 200) {
  return new NextResponse(body, {
    status,
    headers: { 'Content-Type': 'text/xml; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/** Twilio "A message comes in". STOP, HELP, and START are recorded. Unsigned requests are refused when SMS is on. */
export async function POST(req: Request) {
  if (!smsEnabled()) return xml(emptyTwiml());

  const twilioReq = await readTwilioRequest(req, appUrl());
  const auth = authorizeTwilio(twilioReq, { TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN });
  if (!auth.ok) return xml(auth.body, auth.status);

  const result = await handleInboundSms({
    from: twilioReq.params.From || '',
    body: twilioReq.params.Body || '',
    messagingServiceReplies: Boolean(process.env.TWILIO_MESSAGING_SERVICE_SID?.trim()),
    supportEmail: supportEmail(),
    store: {
      async suppress(phone) {
        await prisma.smsSuppression.upsert({
          where: { phone },
          create: { phone, reason: 'stop' },
          update: { reason: 'stop', optedOutAt: new Date() },
        });
      },
      async clearSuppression(phone) {
        await prisma.smsSuppression.deleteMany({ where: { phone } });
      },
      async optOutConsents(phone) {
        await prisma.smsConsent.updateMany({
          where: { phone },
          data: { optedOut: true, optedIn: false, optedOutAt: new Date() },
        });
      },
      async optInConsents(phone) {
        const updated = await prisma.smsConsent.updateMany({
          where: { phone },
          data: {
            optedOut: false,
            optedIn: true,
            method: 'inbound_start',
            consentedAt: new Date(),
            optedOutAt: null,
          },
        });
        return updated.count;
      },
      async shopLabel(phone) {
        const rows = await prisma.smsConsent.findMany({
          where: { phone },
          include: { user: { select: { company: true, name: true } } },
          take: 2,
        });
        if (rows.length !== 1) return null;
        const user = rows[0].user;
        return { name: user.company || user.name || 'Invoice Jot' };
      },
      async log(row) {
        await prisma.smsMessage.create({
          data: {
            phone: row.phone,
            direction: 'inbound',
            body: row.body.slice(0, 1600),
            kind: row.kind,
            status: row.status,
            reason: row.reason,
          },
        });
      },
    },
  });

  return xml(result.reply ? twimlMessage(result.reply) : emptyTwiml());
}
