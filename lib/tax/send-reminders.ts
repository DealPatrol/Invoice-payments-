import { prisma } from '@/lib/db';
import { reminderDelivery, sendReminderEmail } from '@/lib/studio-mail';
import { deadlinesDueForReminder, taxReminderEmailCopy } from './reminders';

function isUniqueConflict(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'P2002';
}

/**
 * Daily job: email opted-in accounts one week before each estimated-tax deadline.
 * Sends nothing unless email is configured and the user opted in.
 */
export async function sendTaxDeadlineReminders(now: Date = new Date()): Promise<{ sent: number; inactive: boolean; due: string[] }> {
  const due = deadlinesDueForReminder(now);
  const delivery = reminderDelivery();
  if (!delivery.active) return { sent: 0, inactive: true, due: due.map((item) => item.dueDate) };
  if (!due.length) return { sent: 0, inactive: false, due: [] };

  const optedIn = await prisma.taxDeadlineReminder.findMany({
    where: { enabled: true },
    include: { user: { select: { email: true } }, logs: true },
  });

  let sent = 0;
  for (const reminder of optedIn) {
    const to = reminder.user.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) continue;
    for (const deadline of due) {
      if (reminder.logs.some((log) => log.dueDate === deadline.dueDate)) continue;
      try {
        await prisma.taxDeadlineReminderLog.create({
          data: { userId: reminder.userId, dueDate: deadline.dueDate, sentTo: to },
        });
      } catch (error) {
        if (isUniqueConflict(error)) continue;
        throw error;
      }
      try {
        const copy = taxReminderEmailCopy({ dueDate: deadline.dueDate, label: deadline.label });
        await sendReminderEmail({ to, subject: copy.subject, text: copy.text }, delivery.provider);
        sent += 1;
      } catch (error) {
        await prisma.taxDeadlineReminderLog.deleteMany({ where: { userId: reminder.userId, dueDate: deadline.dueDate } });
        console.error('[tax-reminders] send failed', error instanceof Error ? error.message : error);
      }
    }
  }
  return { sent, inactive: false, due: due.map((item) => item.dueDate) };
}
