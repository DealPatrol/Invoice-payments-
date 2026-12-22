import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { EstimatedTaxCalculator } from '@/components/tax/EstimatedTaxCalculator';
import { SITE_URL, faqJsonLd, freeToolJsonLd, socialMeta } from '@/lib/seo/site';
import { ToolFunnel } from '@/components/seo/ToolFunnel';
import { ESTIMATED_TAX_DEADLINES, formatDeadlineDate } from '@/lib/tax/deadlines';

export const metadata: Metadata = {
  title: 'Quarterly estimated tax calculator | Invoice Jot',
  description: 'Free quarterly estimated-tax calculator for self-employment income. See a simplified federal and state estimate, a set-aside percentage, and the 2026–2027 IRS due dates. No account.',
  alternates: { canonical: `${SITE_URL}/quarterly-estimated-tax-calculator` },
  ...socialMeta('Quarterly estimated tax calculator | Invoice Jot', 'Free quarterly estimated-tax calculator for self-employment income. See a simplified federal and state estimate, a set-aside percentage, and the 2026–2027 IRS due dates. No account.', '/quarterly-estimated-tax-calculator'),
};

const FAQS = [
  { q: 'Is this tax advice?', a: 'No. The calculator is a simplified estimate of self-employment tax plus federal income tax, with a rough state amount. It is not a Form 1040-ES worksheet and it is not tax advice.' },
  { q: 'Do I need an account?', a: 'No. Enter income, filing status, and state in the browser. Deadline reminders can stay in this browser with no sign-in.' },
  { q: 'When are 2026–2027 estimated taxes due?', a: 'The IRS dates are April 15, June 15, September 15, and January 15. For tax year 2026 the last payment is January 15, 2027. If a date falls on a weekend or holiday, the next business day applies.' },
  { q: 'Does Invoice Jot collect the tax payment?', a: 'No. Pay the IRS yourself. This page only estimates a quarterly amount and lists the due dates.' },
];

export default function QuarterlyEstimatedTaxCalculatorPage() {
  return (
    <SiteShell>
      <JsonLd data={freeToolJsonLd({ name: 'Invoice Jot Quarterly Estimated Tax Calculator', path: '/quarterly-estimated-tax-calculator', description: 'Estimate a quarterly self-employment tax payment from net income, filing status, and state. Free, no account.' })} />
      <JsonLd data={faqJsonLd(FAQS)} />
      <main className="wrap page">
        <div className="eyebrow">Free · no account · estimates only</div>
        <h1>Quarterly estimated tax calculator</h1>
        <p className="lead">Enter net self-employment income, filing status, and state. Invoice Jot estimates self-employment tax plus a simplified federal income tax, then splits that into a quarterly payment and a set-aside percentage.</p>
        <p>Need the dates without the math? See <Link href="/estimated-tax-deadlines-2027">estimated tax deadlines for 2027</Link>. Sort a bank CSV in <Link href="/books">Books</Link>, or look up a line on the <Link href="/schedule-c-categories">Schedule C category lookup</Link>.</p>
        <p className="fine">Results are estimates, not tax advice. This page does not change Invoice Jot prices and does not take a payment.</p>
        <section style={{ borderTop: 0, paddingTop: 12 }}>
          <EstimatedTaxCalculator />
        </section>
        <section>
          <h2>2026–2027 IRS quarterly due dates</h2>
          <div className="books-table-wrap">
            <table className="sheet">
              <thead>
                <tr><th>Payment</th><th>Period</th><th>Due date</th></tr>
              </thead>
              <tbody>
                {ESTIMATED_TAX_DEADLINES.map((item) => (
                  <tr key={item.id}>
                    <td>{item.label}</td>
                    <td>{item.period}</td>
                    <td>{formatDeadlineDate(item.dueDate)}{item.dueDate !== item.statutoryDate ? ` (moved from ${formatDeadlineDate(item.statutoryDate)})` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h2>Questions</h2>
          {FAQS.map((item) => (
            <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
          ))}
        </section>
        <ToolFunnel current="/quarterly-estimated-tax-calculator" heading="Set the tax aside, then send the invoice that funds it." />
      </main>
    </SiteShell>
  );
}
