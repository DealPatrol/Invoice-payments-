import { NextRequest, NextResponse } from 'next/server';
import { appUrl } from '@/lib/config';
import { reminderDraft } from '@/lib/studio-ops';
import { reminderDelivery, sendReminderEmail } from '@/lib/studio-mail';
import { dueReminders } from '@/lib/studio-suite';
import { allWorkspaces, claimReminder, hasDatabase, releaseReminder, shareDocument, userDocuments } from '@/lib/studio-server';

/**
 * Daily overdue reminders for Invoice Studio documents the user opted in.
 * Sends only when a provider key is set (Resend, or AgentMail when that provider is selected).
 * Each offset is logged on the document so the same day is not emailed twice.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasDatabase()) return NextResponse.json({ skipped: 'no database', sent: [] });
  const today = new Date().toISOString().slice(0, 10);
  const delivery = reminderDelivery();
  if (!delivery.active) {
    return NextResponse.json({ today, inactive: true, note: delivery.note, sent: [], skipped: [] });
  }

  const sent: string[] = [];
  const skipped: { number: string; to: string; reason: string }[] = [];
  for (const ws of await allWorkspaces()) {
    const docs = await userDocuments(ws.userId);
    for (const r of dueReminders(docs, today, ws.extras.reminderOffsets)) {
      const inv = docs.find((d) => d.id === r.invoiceId)!;
      const token = await shareDocument(ws.userId, inv.id);
      const pay = (inv.paymentLink || inv.business.paymentLinkUrl || (token ? `${appUrl()}/i/${token}` : '')).trim();
      const draft = reminderDraft(inv, today, pay);
      if (!r.to) {
        skipped.push({ number: r.number, to: r.to, reason: 'no email' });
        continue;
      }
      const entry = `${r.key}@${today}`;
      const claimed = await claimReminder(inv.id, ws.userId, entry);
      if (!claimed) {
        skipped.push({ number: r.number, to: r.to, reason: 'already claimed' });
        continue;
      }
      try {
        await sendReminderEmail({ to: r.to, subject: draft.subject, text: draft.body, replyTo: inv.business.email || undefined }, delivery.provider);
        console.info('[studio-reminders] sent', { number: r.number, scheduleKey: r.key, to: r.to });
        sent.push(r.number);
      } catch (e) {
        await releaseReminder(inv.id, ws.userId, entry);
        skipped.push({ number: r.number, to: r.to, reason: e instanceof Error ? e.message : 'send failed' });
      }
    }
  }
  return NextResponse.json({ today, inactive: false, sent, skipped });
}
