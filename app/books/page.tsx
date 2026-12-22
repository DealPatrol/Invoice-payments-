import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { BooksApp } from '@/components/books/BooksApp';
import { SITE_URL, faqJsonLd, freeToolJsonLd, socialMeta } from '@/lib/seo/site';
import { ToolFunnel } from '@/components/seo/ToolFunnel';

export const metadata: Metadata = {
  title: 'Books: Schedule C categories from a bank CSV | Invoice Jot',
  description: 'Upload a bank or credit card CSV, get a Schedule C category for each transaction, and see a simple profit and loss. Free in your browser. No account and no bank login.',
  alternates: { canonical: `${SITE_URL}/books` },
  ...socialMeta('Books: Schedule C categories from a bank CSV | Invoice Jot', 'Upload a bank or credit card CSV, get a Schedule C category for each transaction, and see a simple profit and loss. Free in your browser. No account and no bank login.', '/books'),
};

const FAQS = [
  { q: 'Is Books a QuickBooks alternative?', a: 'For a sole proprietor who wants Schedule C categories and a simple profit and loss from a bank CSV, yes. It does not replace payroll, inventory, invoicing history, or a live bank feed.' },
  { q: 'Do I connect my bank?', a: 'No. Export a CSV from your bank or card and upload it here. Invoice Jot does not ask for bank credentials.' },
  { q: 'Where is my data stored?', a: 'In this browser. If an AI key is already configured for Invoice Jot, descriptions can be sent only to suggest a category, and the on-device rules are the fallback. There is no new paid API.' },
  { q: 'Is this tax advice?', a: 'No. Categories follow common Schedule C lines for sole proprietors. Confirm them with the current IRS form or a tax professional.' },
];

export default function BooksPage() {
  return (
    <SiteShell>
      <JsonLd data={freeToolJsonLd({ name: 'Invoice Jot Books', path: '/books', description: 'Upload a bank or credit card CSV, get a Schedule C category for each transaction, and see a simple profit and loss in your browser.' })} />
      <JsonLd data={faqJsonLd(FAQS)} />
      <main className="wrap page">
        <div className="eyebrow">Free · no account · no bank login</div>
        <h1>Books for self-employed Schedule C</h1>
        <p className="lead">Upload a bank or credit card CSV. Invoice Jot suggests a category for each row, you approve or change it, and a simple profit and loss adds itself up. Built for sole proprietors and tradespeople who do not want a full accounting suite.</p>
        <p>If the bank gave you a PDF instead of a CSV, <Link href="/bank-statement-converter">convert the statement</Link> to Excel, CSV, QuickBooks, or Xero first. To send a bill, use the <Link href="/free-invoice-generator">free invoice generator</Link>. After you know the year&apos;s net, estimate a payment with the <Link href="/quarterly-estimated-tax-calculator">quarterly estimated tax calculator</Link> or check the <Link href="/schedule-c-categories">Schedule C category lookup</Link>.</p>
        <p className="fine">Books is free in the browser. Other Invoice Jot plans are listed on <Link href="/pricing">pricing</Link> and are unchanged. This page does not add a charge.</p>
        <section style={{ borderTop: 0, paddingTop: 12 }}>
          <BooksApp />
        </section>
        <section>
          <h2>What you can do</h2>
          <div className="grid3">
            <div className="feature"><h3>Read the CSV you already have</h3><p>Date, description, and amount, or separate debit and credit columns. Chase, bank, and card exports that follow those shapes.</p></div>
            <div className="feature"><h3>Schedule C, not a guessing game</h3><p>Advertising through utilities, plus income, transfers, and personal. One-click approve, or approve every row.</p></div>
            <div className="feature"><h3>Take it to your tax folder</h3><p>Export the transactions with their category, and a category summary. <Link href="/schedule-c-categories">Look up one merchant</Link> without uploading a file.</p></div>
          </div>
        </section>
        <section>
          <h2>Questions</h2>
          {FAQS.map((item) => (
            <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
          ))}
          <p><Link href="/quickbooks-alternative-for-self-employed">QuickBooks alternative for the self-employed</Link></p>
        </section>
        <ToolFunnel current="/books" heading="Books tell you what came in. Invoice Jot gets it in faster." />
      </main>
    </SiteShell>
  );
}
