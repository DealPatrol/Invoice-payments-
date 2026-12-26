import { NextRequest, NextResponse } from 'next/server';
import { jsonError } from '@/lib/field-http';
import { getTenantId } from '@/lib/tenant';
import { deleteTimeExpense } from '@/lib/time-expenses';

export const dynamic = 'force-dynamic';

/** DELETE /api/jobs/:id/time-expenses/:entryId?kind=time|expense (unbilled entries only). */
export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string; entryId: string }> }) {
  const params = await props.params;
  try {
    const userId = await getTenantId();
    const kind = request.nextUrl.searchParams.get('kind') === 'expense' ? 'expense' : 'time';
    const removed = await deleteTimeExpense(userId, params.id, kind, params.entryId);
    if (!removed) return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, 'Failed to delete');
  }
}
