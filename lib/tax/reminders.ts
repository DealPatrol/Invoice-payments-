import { reminderDelivery } from '@/lib/studio-mail';
import { ESTIMATED_TAX_DEADLINES, formatDeadlineDate, isReminderDay } from './deadlines';

export const TAX_REMINDER_INACTIVE_NOTE =
  'Email reminders stay off until RESEND_API_KEY and RESEND_FROM_EMAIL are set. Browser reminders still work.';

/** Email opt-in is offered only when Resend can actually send. */
export function taxEmailRemindersConfigured(): boolean {
  return reminderDelivery().active;
}

export function taxReminderEmailCopy(input: { dueDate: string; label: string }): { subject: string; text: string } {
  const when = formatDeadlineDate(input.dueDate);
  return {
    subject: `Estimated tax reminder: ${input.label} is due ${when}`,
    text: [
      `This is a reminder you asked Invoice Jot to send.`,
      '',
      `${input.label} estimated tax is due ${when}, one week from this email.`,
      'Pay through IRS Direct Pay or your IRS account. Invoice Jot does not collect tax payments.',
      '',
      'These dates and any calculator amounts are estimates, not tax advice.',
      'https://invoicejot.com/quarterly-estimated-tax-calculator',
    ].join('\n'),
  };
}

export function deadlinesDueForReminder(now: Date = new Date()) {
  return ESTIMATED_TAX_DEADLINES.filter((item) => isReminderDay(item.dueDate, now));
}
