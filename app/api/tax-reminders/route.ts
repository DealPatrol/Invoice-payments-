import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { isDemoMode } from '@/lib/config';
import { prisma } from '@/lib/db';
import { taxEmailRemindersConfigured } from '@/lib/tax/reminders';

export const dynamic = 'force-dynamic';

async function currentUserId(): Promise<string | null> {
  if (isDemoMode()) return null;
  const session = await getServerSession(authOptions).catch(() => null);
  return session?.user?.id ?? null;
}

/** Save the signed-in user's email opt-in. Default remains off. */
export async function POST(request: NextRequest) {
  if (!taxEmailRemindersConfigured()) {
    return NextResponse.json({ error: 'Email reminders are not configured.' }, { status: 409 });
  }
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: 'Sign in to change email reminders.' }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { enabled?: unknown };
  if (typeof body.enabled !== 'boolean') {
    return NextResponse.json({ error: 'enabled must be true or false.' }, { status: 400 });
  }

  const row = await prisma.taxDeadlineReminder.upsert({
    where: { userId },
    create: { userId, enabled: body.enabled },
    update: { enabled: body.enabled },
  });
  return NextResponse.json({ optedIn: row.enabled });
}
