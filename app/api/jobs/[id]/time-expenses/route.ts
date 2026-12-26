import { NextRequest, NextResponse } from 'next/server';
import { jsonError } from '@/lib/field-http';
import { assertProFeature } from '@/lib/plan-usage';
import { getTenantId } from '@/lib/tenant';
import { addExpense, addTimeEntry, listTimeExpenses } from '@/lib/time-expenses';

export const dynamic = 'force-dynamic';

export async function GET(_request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const userId = await getTenantId();
    return NextResponse.json(await listTimeExpenses(userId, params.id));
  } catch (error) {
    return jsonError(error, 'Failed to load time and expenses');
  }
}

/** Body: { kind: 'time', description, minutes, hourlyRate, workDate } or { kind: 'expense', description, amount, markupPercent, billable, spentOn }. */
export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const userId = await getTenantId();
    await assertProFeature(userId, 'timeExpenses');
    const body = (await request.json()) as Record<string, unknown>;
    if (body.kind === 'expense') {
      const expense = await addExpense(userId, params.id, body);
      return NextResponse.json({ expense }, { status: 201 });
    }
    const entry = await addTimeEntry(userId, params.id, body);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    return jsonError(error, 'Failed to save');
  }
}
