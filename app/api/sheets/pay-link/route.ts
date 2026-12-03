import { NextRequest, NextResponse } from 'next/server';
import { createSheetsPayLink, sheetsHttpError, sheetsInvoiceSchema, userIdForSheetsToken } from '@/lib/sheets-addon';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const token = bearer(request);
  if (!token) {
    return NextResponse.json({ error: 'Missing link key.' }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Check the invoice fields and try again.' }, { status: 400 });
  }
  const parsed = sheetsInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Check the invoice fields and try again.' }, { status: 400 });
  }
  try {
    const userId = await userIdForSheetsToken(token);
    if (!userId) {
      return NextResponse.json({ error: 'That link key was rejected. Create a new one in Invoice Jot Settings.' }, { status: 401 });
    }
    const link = await createSheetsPayLink(userId, parsed.data);
    return NextResponse.json(link, { status: 201 });
  } catch (error) {
    const body = sheetsHttpError(error);
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
}

function bearer(request: NextRequest): string | null {
  const header = request.headers.get('authorization') || '';
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  if (!match) return null;
  const token = match[1];
  if (token.length < 20 || token.length > 200) return null;
  return token;
}
