import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { BOOK_CATEGORIES, isBookCategoryId } from '@/lib/books/categories';
import { parseAmount, parseBankCsv, parseBankDate, splitCsv } from '@/lib/books/parse-csv';
import { suggestCategory } from '@/lib/books/categorize';
import { profitAndLoss, summaryCsv, transactionsCsv } from '@/lib/books/report';
import { booksAiConfigured, categorizeBooks, redactDescription } from '@/lib/books/ai';
import { SAMPLE_BANK_CSV } from '@/lib/books/sample';
import { GET, POST } from '@/app/api/books/categorize/route';

describe('bank CSV parsing', () => {
  it('reads a signed amount column and ignores a preamble', () => {
    const csv = `Checking account 1234\nDate,Description,Amount\n01/04/2026,"Smith, John",-150.00\n2026-03-02,Stripe payout,80\n`;
    const rows = parseBankCsv(csv);
    expect(rows.map((row) => [row.date, row.description, row.amount])).toEqual([
      ['2026-01-04', 'Smith, John', -150],
      ['2026-03-02', 'Stripe payout', 80],
    ]);
  });

  it('reads separate debit and credit columns', () => {
    const csv = `Date,Description,Debit,Credit\n01/02/2026,HOME DEPOT,86.12,\n01/03/2026,STRIPE PAYOUT,,1200.00\n`;
    const rows = parseBankCsv(csv);
    expect(rows.map((row) => row.amount)).toEqual([-86.12, 1200]);
  });

  it('reads a Chase-style export', () => {
    const csv = `Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #\nDEBIT,01/15/2026,SHELL OIL,-45.20,DEBIT,1000.00,\nCREDIT,01/16/2026,CUSTOMER PAYMENT,500.00,CREDIT,1500.00,\n`;
    const rows = parseBankCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ date: '2026-01-15', description: 'SHELL OIL', amount: -45.2 });
    expect(rows[1].amount).toBe(500);
  });

  it('parses amounts and dates used by bank files', () => {
    expect(parseAmount('($1,234.50)')).toBe(-1234.5);
    expect(parseAmount('12.00-')).toBe(-12);
    expect(parseBankDate('15/01/2026')).toBe('2026-01-15');
    expect(parseBankDate('01-Mar-26')).toBe('2026-03-01');
    expect(splitCsv('a,"b,c"\n').length).toBe(1);
  });

  it('returns nothing for an empty file', () => {
    expect(parseBankCsv('Date,Description,Amount\n')).toEqual([]);
  });
});

describe('Schedule C rules', () => {
  it('covers every category id the product lists', () => {
    expect(BOOK_CATEGORIES.map((category) => category.id)).toEqual([
      'advertising', 'car', 'contract', 'insurance', 'legal', 'office', 'rent', 'repairs', 'supplies', 'taxes', 'travel', 'meals', 'utilities', 'software', 'bank', 'income', 'transfer', 'personal',
    ]);
    expect(isBookCategoryId('meals')).toBe(true);
    expect(isBookCategoryId('payroll')).toBe(false);
  });

  it('sorts the sample statement onto Schedule C lines', () => {
    const rows = parseBankCsv(SAMPLE_BANK_CSV);
    const categories = rows.map((row) => suggestCategory(row.description, row.amount));
    expect(categories).toEqual([
      'income', 'car', 'supplies', 'meals', 'advertising', 'transfer', 'software', 'utilities', 'bank', 'personal',
    ]);
  });

  it('does not treat a stripe payout as a transfer, and keeps uber eats as meals', () => {
    expect(suggestCategory('STRIPE TRANSFER', 40)).toBe('income');
    expect(suggestCategory('UBER EATS', -18)).toBe('meals');
    expect(suggestCategory('ONLINE TRANSFER TO SAVINGS', -200)).toBe('transfer');
    expect(suggestCategory('MYSTERY MERCHANT', -9)).toBe('personal');
  });
});

describe('profit and loss and exports', () => {
  const rows = parseBankCsv(SAMPLE_BANK_CSV).map((row) => ({
    ...row,
    categoryId: suggestCategory(row.description, row.amount),
    approved: true,
  }));

  it('sums income, expenses, and net, and leaves transfers off the statement', () => {
    const report = profitAndLoss(rows);
    expect(report.income).toBe(1280);
    expect(report.expenseTotal).toBe(318.84);
    expect(report.net).toBe(961.16);
    expect(report.expenses.map((line) => line.id)).toEqual(['advertising', 'car', 'supplies', 'meals', 'utilities', 'software', 'bank']);
    expect(report.excluded).toBe(-263.44);
  });

  it('exports transactions and a category summary', () => {
    const transactions = transactionsCsv(rows);
    expect(transactions.split('\n')[0]).toBe('Date,Description,Amount,Category,Schedule C,Approved');
    expect(transactions).toContain('Car and truck');
    expect(transactions).toContain('Line 9');
    const summary = summaryCsv(rows);
    expect(summary).toContain('Income,Part I,1280.00');
    expect(summary).toContain('Net,,961.16');
  });
});

describe('categorize API', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('stays on rules when no AI key is configured', async () => {
    vi.stubEnv('DEMO_MODE', 'false');
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    expect(booksAiConfigured()).toBe(false);
    const result = await categorizeBooks([{ id: '1', description: 'SHELL OIL', amount: -20 }]);
    expect(result).toEqual({ source: 'rules', categories: [{ id: '1', categoryId: 'car' }] });
  });

  it('uses the configured model and falls back per row', async () => {
    vi.stubEnv('DEMO_MODE', 'false');
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ content: [{ type: 'text', text: '{"items":[{"id":"1","category":"supplies"},{"id":"2","category":"not-a-line"}]}' }] }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const result = await categorizeBooks([
      { id: '1', description: 'SHELL OIL 4111111111111111', amount: -20 },
      { id: '2', description: 'STARBUCKS', amount: -5 },
    ]);
    expect(result.source).toBe('anthropic');
    expect(result.categories).toEqual([
      { id: '1', categoryId: 'supplies' },
      { id: '2', categoryId: 'meals' },
    ]);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(body.messages[0].content).toContain('[redacted]');
    expect(body.messages[0].content).not.toContain('4111111111111111');
    expect(redactDescription('card 4111111111111111')).toBe('card [redacted]');
  });

  it('falls back to rules when the model request fails', async () => {
    vi.stubEnv('DEMO_MODE', 'false');
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    const result = await categorizeBooks([{ id: '1', description: 'SHELL OIL', amount: -20 }]);
    expect(result.source).toBe('rules');
    expect(result.categories[0].categoryId).toBe('car');
  });

  it('reports whether AI is configured and rejects a bad body', async () => {
    vi.stubEnv('DEMO_MODE', 'true');
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    const probe = await GET();
    expect(await probe.json()).toEqual({ ai: false });
    const res = await POST(new NextRequest('http://localhost/api/books/categorize', { method: 'POST', body: '{}' }));
    expect(res.status).toBe(400);
  });
});
