import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { isDemoMode } from '@/lib/config';
import { prisma } from '@/lib/db';
import { TAX_REMINDER_INACTIVE_NOTE, taxEmailRemindersConfigured } from '@/lib/tax/reminders';

export const dynamic = 'force-dynamic';

/** Public: whether email reminders can be offered. Does not reveal keys. */
export async function GET() {
  const emailConfigured = taxEmailRemindersConfigured();
  if (!emailConfigured) {
    return NextResponse.json({
      emailConfigured: false,
      signedIn: false,
      optedIn: false,
      note: TAX_REMINDER_INACTIVE_NOTE,
    });
  }

  if (isDemoMode()) {
    return NextResponse.json({
      emailConfigured: true,
      signedIn: false,
      optedIn: false,
      note: 'Sign in to opt in. Email reminders stay off until you turn them on.',
    });
  }

  const session = await getServerSession(authOptions).catch(() => null);
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({
      emailConfigured: true,
      signedIn: false,
      optedIn: false,
      note: 'Sign in to opt in. Email reminders stay off until you turn them on.',
    });
  }

  const row = await prisma.taxDeadlineReminder.findUnique({ where: { userId } }).catch(() => null);
  return NextResponse.json({
    emailConfigured: true,
    signedIn: true,
    optedIn: Boolean(row?.enabled),
    note: 'Email reminders send only if you opt in. They are off by default.',
  });
}
