/** A short checking statement used to try the converter. ASCII only, so the PDF text layer stays simple. */
export const SAMPLE_STATEMENT_LINES = [
  'Chase Total Checking',
  'Statement period January 1, 2026 to January 31, 2026',
  'DATE DESCRIPTION AMOUNT BALANCE',
  '01/04/2026 Customer payment 500.00 1500.00',
  '01/15/2026 SHELL OIL -45.20 1454.80',
  '01/16/2026 HOME DEPOT -86.12 1368.68',
];

function pdfEscape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/** A one-page text PDF. Each line is a real text operator, not an image. */
export function buildTextPdf(lines: readonly string[]): Uint8Array {
  const commands = ['BT', '/F1 11 Tf', '50 740 Td', '16 TL'];
  for (const line of lines) {
    commands.push(`(${pdfEscape(line)}) Tj`, 'T*');
  }
  commands.push('ET');
  const stream = commands.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(body);
}

export function sampleStatementPdf(): Uint8Array {
  return buildTextPdf(SAMPLE_STATEMENT_LINES);
}
