import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { MoreFreeTools } from '@/components/seo/ToolFunnel';
import { SITE_URL, faqJsonLd, socialMeta } from '@/lib/seo/site';
import { deadlinesForYear, formatDeadlineDate } from '@/lib/tax/deadlines';

export const metadata: Metadata = {
  title: 'Estimated tax deadlines 2027 | Invoice Jot',
  description: 'IRS quarterly estimated-tax due dates for 2027: April 15, June 15, September 15, and January 15. Includes the January 15, 2027 payment for 2026 and weekend or holiday shifts.',
  alternates: { canonical: `${SITE_URL}/estimated-tax-deadlines-2027` },
  ...socialMeta('Estimated tax deadlines 2027 | Invoice Jot', 'IRS quarterly estimated-tax due dates for 2027: April 15, June 15, September 15, and January 15. Includes the January 15, 2027 payment for 2026 and weekend or holiday shifts.', '/estimated-tax-deadlines-2027'),
};

const FAQS = [
  { q: 'What are the 2027 estimated tax due dates?', a: 'April 15, 2027, June 15, 2027, September 15, 2027, and January 18, 2028. January 15, 2028 is a Saturday, and January 17 is a legal holiday, so the last 2027 payment moves to the next business day.' },
  { q: 'When is the last 2026 estimated tax payment due?', a: 'January 15, 2027. You can skip that payment if you file your 2026 return and pay the full balance by February 1, 2027.' },
  { q: 'Where can I estimate the amount?', a: 'Use the free quarterly estimated tax calculator. It is an estimate, not tax advice, and it needs no account.' },
];

export default function EstimatedTaxDeadlines2027Page() {
  const year2026 = deadlinesForYear(2026);
  const year2027 = deadlinesForYear(2027);
  return (
    <SiteShell>
      <JsonLd data={faqJsonLd(FAQS)} />
      <main className="wrap page">
        <div className="eyebrow">IRS estimated tax · 2027</div>
        <h1>Estimated tax deadlines for 2027</h1>
        <p className="answer"><b>Short answer:</b> For calendar-year filers, estimated tax is generally due April 15, June 15, September 15, and January 15. The last 2026 payment is due January 15, 2027. The last 2027 payment is due January 18, 2028, because January 15, 2028 falls on a Saturday and the next Monday is a legal holiday.</p>
        <p className="lead">These dates are for federal estimated tax. They are not tax advice. Confirm the current IRS Form 1040-ES before you pay.</p>
        <div className="cta-row">
          <Link className="btn" href="/quarterly-estimated-tax-calculator">Open the quarterly calculator</Link>
          <Link className="btn ghost" href="/books">Categorize a bank CSV</Link>
        </div>
        <section>
          <h2>2027 tax year</h2>
          <div className="books-table-wrap">
            <table className="sheet">
              <thead>
                <tr><th>Payment</th><th>Income period</th><th>Due date</th></tr>
              </thead>
              <tbody>
                {year2027.map((item) => (
                  <tr key={item.id}>
                    <td>{item.label}</td>
                    <td>{item.period}</td>
                    <td>{formatDeadlineDate(item.dueDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h2>Still ahead from the 2026 tax year</h2>
          <p>The fourth 2026 payment is due January 15, 2027. Earlier 2026 dates are listed so the year is complete.</p>
          <div className="books-table-wrap">
            <table className="sheet">
              <thead>
                <tr><th>Payment</th><th>Income period</th><th>Due date</th></tr>
              </thead>
              <tbody>
                {year2026.map((item) => (
                  <tr key={item.id}>
                    <td>{item.label}</td>
                    <td>{item.period}</td>
                    <td>{formatDeadlineDate(item.dueDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h2>Related free tools</h2>
          <p>Estimate a quarterly amount with the <Link href="/quarterly-estimated-tax-calculator">quarterly estimated tax calculator</Link>. Sort income and expenses in <Link href="/books">Books</Link>, or look up a merchant on the <Link href="/schedule-c-categories">Schedule C category lookup</Link>.</p>
        </section>
        <section>
          <h2>Questions</h2>
          {FAQS.map((item) => (
            <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
          ))}
        </section>
        <MoreFreeTools current="/estimated-tax-deadlines-2027" />
      </main>
    </SiteShell>
  );
}
