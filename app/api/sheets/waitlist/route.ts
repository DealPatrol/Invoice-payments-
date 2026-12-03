import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { saveSheetsWaitlist } from '@/lib/sheets-addon';
import { waitlistMailto } from '@/lib/sheets-public';

export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().trim().email().max(200),
  company: z.string().max(200).optional(),
});

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }
  if (parsed.data.company?.trim()) {
    return NextResponse.json({ ok: true, stored: 'database' });
  }
  const email = parsed.data.email.toLowerCase();
  const stored = await saveSheetsWaitlist(email);
  if (stored === 'database') {
    return NextResponse.json({ ok: true, stored: 'database' });
  }
  const mailto = waitlistMailto(email);
  if (mailto) {
    return NextResponse.json({ ok: true, stored: 'mailto', mailto });
  }
  return NextResponse.json({
    error: 'We could not save that email yet. Use the contact on the privacy page and we will add you by hand.',
  }, { status: 503 });
}

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const host = request.headers.get('host');
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
