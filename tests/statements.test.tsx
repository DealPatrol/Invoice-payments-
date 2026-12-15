import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import sitemap from '@/app/sitemap';
import BankStatementConverterPage from '@/app/bank-statement-converter/page';
import ConvertBankPage from '@/app/convert/[slug]/page';
import { POST } from '@/app/api/statements/parse/route';
import { statementGate } from '@/lib/statements/access';
import { extractStatementWithModel, redactStatementText, statementAiConfigured } from '@/lib/statements/ai';
import { STATEMENT_BANKS, bankBySlug } from '@/lib/statements/banks';
import { toCsv, toIif, toQbo, toXeroCsv, toXlsx } from '@/lib/statements/export';
import { SCANNED_PDF_MESSAGE } from '@/lib/statements/messages';
import { linesFromTextItems, parseStatementText } from '@/lib/statements/parse-text';
import { parseStatementPdf } from '@/lib/statements/pdf';
import { buildTextPdf, sampleStatementPdf } from '@/lib/statements/sample-pdf';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('statement text', () => {
  it('reads a checking statement with a running balance', () => {
    const parsed = parseStatementText([
      'Chase Total Checking',
      'Statement period January 1, 2026 to January 31, 2026',
      '01/04/2026 Customer payment 500.00 1500.00',
      '01/15/2026 SHELL OIL -45.20 1454.80',
      '01/16/2026 HOME DEPOT -86.12 1368.68',
    ].join('\n'));
    expect(parsed.accountKind).toBe('checking');
    expect(parsed.transactions).toEqual([
      { date: '2026-01-04', description: 'Customer payment', amount: 500, balance: 1500 },
      { date: '2026-01-15', description: 'SHELL OIL', amount: -45.2, balance: 1454.8 },
      { date: '2026-01-16', description: 'HOME DEPOT', amount: -86.12, balance: 1368.68 },
    ]);
  });

  it('reads a card statement with a post date and skips the ending balance', () => {
    const parsed = parseStatementText([
      'Citi Credit Card',
      '01/02/2026 01/03/2026 UBER TRIP 18.40',
      '01/04/2026 01/04/2026 AUTOPAY PAYMENT THANK YOU 200.00',
      '01/31/2026 Ending balance 900.00',
    ].join('\n'));
    expect(parsed.accountKind).toBe('credit');
    expect(parsed.transactions.map((row) => [row.description, row.amount])).toEqual([
      ['UBER TRIP', -18.4],
      ['AUTOPAY PAYMENT THANK YOU', 200],
    ]);
  });

  it('reads American Express month names and parentheses on a bank line', () => {
    const amex = parseStatementText('American Express\nJanuary 15, 2026 STARBUCKS NEW YORK 6.40\nJanuary 16, 2026 PAYMENT RECEIVED THANK YOU 100.00');
    expect(amex.transactions.map((row) => row.amount)).toEqual([-6.4, 100]);
    const wells = parseStatementText('Wells Fargo Everyday Checking\n01/08/2026 POS PURCHASE HOME DEPOT (86.12) 900.00');
    expect(wells.transactions[0]).toMatchObject({ description: 'POS PURCHASE HOME DEPOT', amount: -86.12, balance: 900 });
  });

  it('joins positioned text into one row', () => {
    const lines = linesFromTextItems([
      { x: 300, y: 400, str: '-45.20', width: 40 },
      { x: 10, y: 400, str: '01/15/2026', width: 70 },
      { x: 120, y: 400, str: 'SHELL OIL', width: 80 },
      { x: 380, y: 400, str: '1454.80', width: 50 },
    ]);
    expect(parseStatementText(`Checking\n${lines[0]}`).transactions[0]).toMatchObject({
      date: '2026-01-15',
      description: 'SHELL OIL',
      amount: -45.2,
    });
  });

  it('quotes commas and neutralizes a spreadsheet formula', () => {
    const csv = toCsv([{ date: '2026-02-02', description: '=SMITH, JOHN', amount: -12, balance: null }]);
    expect(csv).toContain("\"'=SMITH, JOHN\"");
    const xero = toXeroCsv([{ date: '2026-02-02', description: 'AT&T', amount: -12, balance: null }]);
    expect(xero.split('\n')[0]).toBe('Date,Amount,Payee,Description,Reference');
    expect(xero).toContain('02/02/2026,-12.00,AT&T,AT&T,');
  });

  it('writes QuickBooks QBO and IIF and an Excel workbook', () => {
    const rows = [{ date: '2026-01-15', description: 'SHELL OIL', amount: -45.2, balance: 1454.8 }];
    const qbo = toQbo(rows, 'checking');
    expect(qbo).toContain('OFXHEADER:100');
    expect(qbo).toContain('<TRNAMT>-45.20');
    expect(qbo).toContain('<ACCTTYPE>CHECKING');
    expect(qbo).not.toContain('CREDITCARDMSGSRSV1');
    const card = toQbo(rows, 'credit');
    expect(card).toContain('<CREDITCARDMSGSRSV1>');
    expect(card).not.toContain('<ACCTTYPE>CHECKING');
    const iif = toIif(rows, 'checking');
    expect(iif).toContain('!TRNS');
    expect(iif).toContain('CHECK');
    expect(iif).toContain('-45.20');
    expect(iif).toContain('45.20');
    const dir = mkdtempSync(join(tmpdir(), 'stmt-xlsx-'));
    const file = join(dir, 'statement.xlsx');
    writeFileSync(file, toXlsx(rows));
    const sheet = execFileSync('python3', ['-c', `import zipfile; print(zipfile.ZipFile(${JSON.stringify(file)}).read("xl/worksheets/sheet1.xml").decode())`], { encoding: 'utf8' });
    expect(sheet).toContain('SHELL OIL');
    expect(sheet).toContain('-45.20');
  });
});

describe('statement PDF', () => {
  it('converts a generated text PDF without calling a model', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    vi.stubEnv('DEMO_MODE', '');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await parseStatementPdf(sampleStatementPdf());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.source).toBe('text');
    expect(result.transactions.map((row) => [row.date, row.description, row.amount])).toEqual([
      ['2026-01-04', 'Customer payment', 500],
      ['2026-01-15', 'SHELL OIL', -45.2],
      ['2026-01-16', 'HOME DEPOT', -86.12],
    ]);
    expect(fetchSpy.mock.calls.some((call) => String(call[0]).includes('anthropic'))).toBe(false);
  });

  it('tells the visitor when a PDF has no text and no assistant key', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    vi.stubEnv('DEMO_MODE', '');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await parseStatementPdf(buildTextPdf(['']));
    expect(result).toMatchObject({ ok: false, code: 'scanned', ai: false, message: SCANNED_PDF_MESSAGE });
    expect(fetchSpy.mock.calls.some((call) => String(call[0]).includes('anthropic'))).toBe(false);
  });

  it('uses the configured assistant only as a fallback', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    vi.stubEnv('DEMO_MODE', '');
    const realFetch = globalThis.fetch.bind(globalThis);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      if (String(input).includes('api.anthropic.com')) {
        return Promise.resolve(new Response(JSON.stringify({
          content: [{ type: 'text', text: '{"accountKind":"checking","transactions":[{"date":"2026-03-01","description":"RENT","amount":-1000}]}' }],
        }), { status: 200 }));
      }
      return realFetch(input, init);
    });
    const result = await parseStatementPdf(buildTextPdf([
      'This notice explains your rights under the account agreement. Account 1234 5678 9012. No transaction rows are printed here.',
    ]));
    expect(result).toMatchObject({
      ok: true,
      source: 'llm',
      transactions: [{ date: '2026-03-01', description: 'RENT', amount: -1000, balance: null }],
    });
    const modelCall = fetchSpy.mock.calls.find((call) => String(call[0]).includes('api.anthropic.com'));
    expect(modelCall).toBeTruthy();
    const body = JSON.parse(String((modelCall?.[1] as RequestInit | undefined)?.body));
    expect(body.messages[0].content[0].text).toContain('[redacted]');
    expect(body.messages[0].content[0].text).not.toContain('1234 5678 9012');
    expect(statementAiConfigured()).toBe(true);
    vi.stubEnv('DEMO_MODE', 'true');
    expect(statementAiConfigured()).toBe(false);
    expect(await extractStatementWithModel({ text: 'ignored' })).toBeNull();
  });

  it('redacts long account numbers before a model sees the text', () => {
    expect(redactStatementText('Account 1234 5678 9012 payment')).toContain('[redacted]');
  });

  it('accepts the sample PDF through the route and does not keep a copy', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    const pdf = sampleStatementPdf();
    const form = new FormData();
    const copy = new Uint8Array(pdf.byteLength);
    copy.set(pdf);
    form.set('file', new File([copy], 'sample-statement.pdf', { type: 'application/pdf' }));
    const response = await POST(new NextRequest('http://localhost/api/statements/parse', { method: 'POST', body: form }));
    expect(response.status).toBe(200);
    const payload = await response.json() as { ok: boolean; source: string; transactions: { description: string }[] };
    expect(payload.ok).toBe(true);
    expect(payload.source).toBe('text');
    expect(payload.transactions.map((row) => row.description)).toEqual(['Customer payment', 'SHELL OIL', 'HOME DEPOT']);
    const route = readFileSync(new URL('../app/api/statements/parse/route.ts', import.meta.url), 'utf8');
    expect(route).not.toMatch(/prisma|writeFile|createWriteStream|@netlify\/blobs|from 'fs'|from "fs"/);
    const parser = readFileSync(new URL('../lib/statements/pdf.ts', import.meta.url), 'utf8');
    expect(parser).not.toMatch(/prisma|writeFile|createWriteStream/);
  });
});

describe('statement pages', () => {
  it('offers one free conversion, then an account, with prices that do not check out', () => {
    expect(statementGate(0)).toBe('open');
    expect(statementGate(1)).toBe('offer');
    const html = renderToStaticMarkup(<BankStatementConverterPage />);
    expect(html).toContain('needs no signup');
    expect(html).toContain('/books');
    expect(html).toContain('/free-invoice-generator');
    expect(html).toContain(SCANNED_PDF_MESSAGE);
    expect(html).toContain('$4.99/week');
    expect(html).toContain('$9.99/month');
    expect(html).toContain('$59.99/year');
    expect(html).not.toMatch(/buy\.stripe\.com|checkout\.stripe\.com/);
    for (const bank of STATEMENT_BANKS) expect(html).toContain(`/convert/${bank.slug}`);
  });

  it('writes a distinct page for each bank and lists them on the sitemap', async () => {
    const leads = new Set(STATEMENT_BANKS.map((bank) => bank.lead));
    const bodies = new Set(STATEMENT_BANKS.map((bank) => bank.download));
    expect(leads.size).toBe(STATEMENT_BANKS.length);
    expect(bodies.size).toBe(STATEMENT_BANKS.length);
    expect(bankBySlug('missing')).toBeUndefined();
    const urls = sitemap().map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith('/bank-statement-converter'))).toBe(true);
    for (const bank of STATEMENT_BANKS) {
      expect(urls.some((url) => url.endsWith(`/convert/${bank.slug}`))).toBe(true);
      const html = renderToStaticMarkup(await ConvertBankPage({ params: Promise.resolve({ slug: bank.slug }) }));
      expect(html).toContain(`Convert a ${bank.name} statement to Excel`);
      expect(html).toContain('/bank-statement-converter');
      expect(html).toContain('/books');
      expect(html).toContain('/free-invoice-generator');
      expect(html).not.toMatch(/buy\.stripe\.com|checkout\.stripe\.com/);
    }
    const books = readFileSync(new URL('../app/books/page.tsx', import.meta.url), 'utf8');
    const invoice = readFileSync(new URL('../app/free-invoice-generator/page.tsx', import.meta.url), 'utf8');
    expect(books).toContain('/bank-statement-converter');
    expect(books).toContain('/free-invoice-generator');
    expect(invoice).toContain('/bank-statement-converter');
    expect(invoice).toContain('/books');
  });
});
