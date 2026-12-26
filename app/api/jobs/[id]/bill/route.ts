import { NextRequest, NextResponse } from 'next/server';
import { jsonError } from '@/lib/field-http';
import { assertProFeature } from '@/lib/plan-usage';
import { getTenantId } from '@/lib/tenant';
import { billUnbilled } from '@/lib/time-expenses';

export const dynamic = 'force-dynamic';

/** Turns the job's unbilled time and billable expenses into one draft invoice. Body: { dueInDays?, taxRate? } */
export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const userId = await getTenantId();
    await assertProFeature(userId, 'timeExpenses');
    const body = (await request.json().catch(() => ({}))) as { dueInDays?: number; taxRate?: number };
    const result = await billUnbilled(userId, params.id, { dueInDays: Number(body.dueInDays ?? 14), taxRate: Number(body.taxRate ?? 0) });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return jsonError(error, 'Failed to create the invoice');
  }
}
