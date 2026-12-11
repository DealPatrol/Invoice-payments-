import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { AppCta } from '@/components/seo/AppCta';
import { SITE_URL, faqJsonLd } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'QuickBooks Alternative for Self-Employed | Invoice Jot',
  description: 'A free QuickBooks alternative for sole proprietors and tradespeople: categorize a bank CSV onto Schedule C lines, see profit and loss, and invoice without an account.',
  alternates: { canonical: `${SITE_URL}/quickbooks-alternative-for-self-employed` },
};

const FAQS = [
  { q: 'What is a QuickBooks alternative for the self-employed?', a: 'A lighter set of tools for a sole proprietor: send invoices, and sort income and expenses onto Schedule C lines, without a full accounting subscription or a bank connection.' },
  { q: 'Who is Invoice Jot Books for?', a: 'Sole proprietors and tradespeople — HVAC, plumbing, electrical, landscaping, handyman, and similar one-truck shops — who export a CSV from the bank and want categories plus a simple profit and loss.' },
  { q: 'Does it connect to my bank like QuickBooks?', a: 'No. You upload a CSV export. There is no bank login and no paid bank-link service.' },
  { q: 'What does it cost?', a: 'Books and the Schedule C lookup are free in your browser and do not add a price. Invoice Jot plan prices are unchanged and are listed on the pricing page. Any plan price you see elsewhere on the site is the existing plan, not a new Books charge.' },
];

export default function QuickBooksAlternativePage() {
  return (
    <SiteShell>
      <JsonLd data={faqJsonLd(FAQS)} />
      <main className="wrap page">
        <div className="eyebrow">Sole proprietors and trades</div>
        <h1>A QuickBooks alternative for the self-employed</h1>
        <p className="answer"><b>Short answer:</b> If you need payroll, inventory, and a live bank feed, keep an accounting suite. If you need invoices plus Schedule C categories from a bank CSV, Invoice Jot does that in the browser with no account.</p>
        <p className="lead">Invoice Jot is not affiliated with Intuit or QuickBooks. Books does not file your return. It reads the CSV you upload, suggests a Schedule C category, and shows income, expenses, and net.</p>
        <div className="cta-row">
          <Link className="btn" href="/books">Categorize a bank CSV</Link>
          <Link className="btn ghost" href="/schedule-c-categories">Schedule C category lookup</Link>
        </div>
        <p className="fine">Display only: Books is free. It is not a new paid plan, and it does not change Invoice Jot prices.</p>
        <section>
          <h2>What a one-truck shop actually does at tax time</h2>
          <div className="grid2">
            <div className="feature"><h3>The bank already has the numbers</h3><p>Export the year from checking or the card. Books maps each row to advertising, supplies, car and truck, contract labor, and the other Schedule C lines you use.</p></div>
            <div className="feature"><h3>You still approve every category</h3><p>Suggestions are a starting point. Change a row, approve it, or approve them all. Transfers and personal spending stay off the profit and loss.</p></div>
          </div>
        </section>
        <section>
          <h2>Pair it with an invoice you can download today</h2>
          <p>Make the first invoice with <Link href="/free-invoice-generator">no account</Link>, then download or print the PDF. Sign up only if you want it saved to your account, emailed, or kept with the rest of your invoices.</p>
        </section>
        <section>
          <h2>Questions</h2>
          {FAQS.map((item) => (
            <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
          ))}
        </section>
        <AppCta heading="Invoice from the job, then sort the year in Books" />
      </main>
    </SiteShell>
  );
}
