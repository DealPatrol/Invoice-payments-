import { NextResponse } from 'next/server';
import { reminderDelivery } from '@/lib/studio-mail';
import { getTenantId, UnauthorizedError } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

/** Whether overdue reminder email can leave the server. Does not reveal the key. */
export async function GET() {
  try {
    await getTenantId();
    const delivery = reminderDelivery();
    return NextResponse.json({
      active: delivery.active,
      note: delivery.active
        ? 'Email is set up. Reminders send only for invoices you turn on.'
        : delivery.note,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    const message = error instanceof Error ? error.message : 'Failed to read reminder status';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
