import { readFileSync } from 'fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import QuarterlyEstimatedTaxCalculatorPage from '@/app/quarterly-estimated-tax-calculator/page';
import EstimatedTaxDeadlines2027Page from '@/app/estimated-tax-deadlines-2027/page';
import sitemap from '@/app/sitemap';
import { daysUntil, deadlinesForYear, ESTIMATED_TAX_DEADLINES, nextDeadline } from '@/lib/tax/deadlines';
import { estimateQuarterlyTax, federalIncomeTax, selfEmploymentTax } from '@/lib/tax/estimated';
import { deadlinesDueForReminder, taxEmailRemindersConfigured } from '@/lib/tax/reminders';

describe('estimated tax math', () => {
  it('computes 2026 self-employment tax on 92.35% of net income', () => {
    const se = selfEmploymentTax(60_000, 'single');
    expect(se.seEarnings).toBe(55_410);
    expect(se.tax).toBe(8_477.73);
    expect(se.deductibleHalf).toBe(4_238.87);
  });

  it('applies the 2026 single standard deduction and brackets', () => {
    expect(federalIncomeTax(0, 'single')).toBe(0);
    expect(federalIncomeTax(12_400, 'single')).toBe(1_240);
    const result = estimateQuarterlyTax({ netSelfEmploymentIncome: 60_000, filingStatus: 'single', state: 'TX' });
    expect(result.stateIncomeTax).toBe(0);
    expect(result.quarterlyPayment).toBeGreaterThan(0);
    expect(result.setAsidePercent).toBeGreaterThan(15);
    expect(result.annualTax).toBeCloseTo(result.selfEmploymentTax + result.federalIncomeTax + result.stateIncomeTax, 2);
  });

  it('adds a simplified state amount outside no-tax states', () => {
    const texas = estimateQuarterlyTax({ netSelfEmploymentIncome: 80_000, filingStatus: 'mfj', state: 'TX' });
    const california = estimateQuarterlyTax({ netSelfEmploymentIncome: 80_000, filingStatus: 'mfj', state: 'CA' });
    expect(california.stateIncomeTax).toBeGreaterThan(texas.stateIncomeTax);
    expect(california.quarterlyPayment).toBeGreaterThan(texas.quarterlyPayment);
  });
});

describe('estimated tax deadlines', () => {
  it('lists the 2026-2027 IRS dates, including the weekend shift for January 2028', () => {
    expect(ESTIMATED_TAX_DEADLINES.map((item) => item.statutoryDate)).toEqual([
      '2026-04-15', '2026-06-15', '2026-09-15', '2027-01-15',
      '2027-04-15', '2027-06-15', '2027-09-15', '2028-01-15',
    ]);
    expect(deadlinesForYear(2026).map((item) => item.dueDate)).toEqual(['2026-04-15', '2026-06-15', '2026-09-15', '2027-01-15']);
    expect(deadlinesForYear(2027)[3]?.dueDate).toBe('2028-01-18');
  });

  it('counts days until the next deadline and flags the week-before reminder day', () => {
    const now = new Date(2026, 11, 22);
    expect(nextDeadline(now)?.dueDate).toBe('2027-01-15');
    expect(daysUntil('2027-01-15', now)).toBe(24);
    expect(deadlinesDueForReminder(new Date(2027, 0, 8)).map((item) => item.dueDate)).toEqual(['2027-01-15']);
    expect(deadlinesDueForReminder(now)).toEqual([]);
  });
});

describe('estimated tax pages', () => {
  it('renders the public calculator with estimates, dates, and cross-links', () => {
    const html = renderToStaticMarkup(<QuarterlyEstimatedTaxCalculatorPage />);
    expect(html).toContain('Quarterly estimated tax calculator');
    expect(html).toContain('estimates, not tax advice');
    expect(html).toContain('/books');
    expect(html).toContain('/schedule-c-categories');
    expect(html).toContain('/estimated-tax-deadlines-2027');
    expect(html).toContain('January 15, 2027');
    expect(html).not.toMatch(/buy\.stripe\.com|checkout\.stripe\.com/);
  });

  it('renders the 2027 deadline page and lists both new URLs on the sitemap', () => {
    const html = renderToStaticMarkup(<EstimatedTaxDeadlines2027Page />);
    expect(html).toContain('Estimated tax deadlines for 2027');
    expect(html).toContain('/quarterly-estimated-tax-calculator');
    expect(html).toContain('/books');
    expect(html).toContain('/schedule-c-categories');
    expect(html).toContain('January 18, 2028');
    const urls = sitemap().map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith('/quarterly-estimated-tax-calculator'))).toBe(true);
    expect(urls.some((url) => url.endsWith('/estimated-tax-deadlines-2027'))).toBe(true);
    const books = readFileSync(new URL('../app/books/page.tsx', import.meta.url), 'utf8');
    const schedule = readFileSync(new URL('../app/schedule-c-categories/page.tsx', import.meta.url), 'utf8');
    expect(books).toContain('/quarterly-estimated-tax-calculator');
    expect(schedule).toContain('/quarterly-estimated-tax-calculator');
    const llms = readFileSync(new URL('../public/llms.txt', import.meta.url), 'utf8');
    expect(llms).toContain('/quarterly-estimated-tax-calculator');
    expect(llms).toContain('/estimated-tax-deadlines-2027');
  });

  it('keeps email reminders inactive without a Resend key', () => {
    expect(taxEmailRemindersConfigured()).toBe(false);
  });
});
