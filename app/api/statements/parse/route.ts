import { NextRequest, NextResponse } from 'next/server';
import { statementAiConfigured } from '@/lib/statements/ai';
import { parseStatementPdf } from '@/lib/statements/pdf';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_BYTES = 4 * 1024 * 1024;

function isPdf(bytes: Uint8Array): boolean {
  const head = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.length, 1024)));
  return head.includes('%PDF-');
}

export async function GET() {
  return NextResponse.json({ ai: statementAiConfigured() });
}

export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, code: 'not-pdf', message: 'Upload a PDF statement.' }, { status: 400 });
  }
  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, code: 'not-pdf', message: 'Upload a PDF statement. It is not saved.' }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({
      ok: false,
      code: 'too-large',
      message: 'That PDF is over 4 MB. Download a single monthly statement and try again. The file was not saved.',
    }, { status: 413 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isPdf(bytes)) {
    return NextResponse.json({
      ok: false,
      code: 'not-pdf',
      message: 'That file is not a PDF. Export the statement as a PDF from your bank. The file was not saved.',
    }, { status: 400 });
  }
  const result = await parseStatementPdf(bytes);
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
