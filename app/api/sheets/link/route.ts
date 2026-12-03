import { NextResponse } from 'next/server';
import { createSheetsLink, getActiveSheetsLink, revokeSheetsLink, sheetsHttpError } from '@/lib/sheets-addon';
import { getTenantId, UnauthorizedError } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const userId = await getTenantId();
    const link = await getActiveSheetsLink(userId);
    return NextResponse.json(link ?? { active: false });
  } catch (error) {
    return fail(error);
  }
}

export async function POST() {
  try {
    const userId = await getTenantId();
    const created = await createSheetsLink(userId);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE() {
  try {
    const userId = await getTenantId();
    await revokeSheetsLink(userId);
    return NextResponse.json({ revoked: true });
  } catch (error) {
    return fail(error);
  }
}

function fail(error: unknown) {
  if (error instanceof UnauthorizedError) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  }
  const body = sheetsHttpError(error);
  return NextResponse.json({ error: body.error }, { status: body.status });
}
