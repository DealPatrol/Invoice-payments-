import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { StatementConverter } from '@/components/statements/Converter';
import { STATEMENT_BANKS } from '@/lib/statements/banks';
import { SCANNED_PDF_MESSAGE } from '@/lib/statements/messages';
import { PRICING, SITE_URL, faqJsonLd, freeToolJsonLd, socialMeta } from '@/lib/seo/site';
import { ToolFunnel } from '@/components/seo/ToolFunnel';

export const metadata: Metadata = {
  title: 'Free bank statement converter: PDF to Excel, CSV, QuickBooks, Xero | Invoice Jot',
  description: 'Upload a bank or credit card statement PDF and download CSV, Excel, QuickBooks (QBO or IIF), or Xero CSV. The first conversion needs no account. Text PDFs are read with no paid AI. Files are not saved.',
  alternates: { canonical: `${SITE_URL}/bank-statement-converter` },
  ...socialMeta('Free bank statement converter: PDF to Excel, CSV, QuickBooks, Xero | Invoice Jot', 'Upload a bank or credit card statement PDF and download CSV, Excel, QuickBooks (QBO or IIF), or Xero CSV. The first conversion needs no account. Text PDFs are read with no paid AI. Files are not saved.', '/bank-statement-converter'),
};

const FAQS = [
  { q: 'Is the first conversion free?', a: 'Yes. Upload one statement PDF with no account. After that, the page offers a free Invoice Jot account or a link to Invoice Jot. It does not take payment.' },
  { q: 'Which files can I download?', a: 'CSV, an Excel workbook (.xlsx), a QuickBooks QBO file, a QuickBooks IIF file, and a Xero CSV. You build those downloads in the browser from the rows on the page.' },
  { q: 'Do you store my statement?', a: 'No. The PDF is read so the transactions can be sent back to your browser, and it is not written to a database or a file store. Leave the page and the rows are gone.' },
  { q: 'What if the PDF is a scan?', a: SCANNED_PDF_MESSAGE },
  { q: 'Does this change Invoice Jot prices?', a: `No. Invoice Jot Pro remains ${PRICING.weekly}, ${PRICING.monthly}, or ${PRICING.yearly}. Those prices are display only on this page.` },
];

export default function BankStatementConverterPage() {
  return (
    <SiteShell>
      <JsonLd data={freeToolJsonLd({ name: 'Invoice Jot Bank Statement Converter', path: '/bank-statement-converter', description: 'Convert a bank or credit card statement PDF to CSV, Excel, QuickBooks (QBO or IIF) or Xero CSV. The statement is read once and not stored.' })} />
      <JsonLd data={faqJsonLd(FAQS)} />
      <main className="wrap page">
        <div className="eyebrow">Free · first statement · no account</div>
        <h1>Bank statement converter</h1>
        <p className="lead">Upload a bank or credit card statement PDF and download CSV, Excel, QuickBooks, or Xero. Invoice Jot reads the text in the file. It does not log in to your bank, and it does not keep the upload.</p>
        <p className="fine">The first conversion needs no signup. After that, you can create a free account or open Invoice Jot. Invoice Jot Pro is {PRICING.weekly}, {PRICING.monthly}, or {PRICING.yearly}. That is the existing app plan, shown for reference. This page does not take payment.</p>
        <p>Already have a CSV? Categorize it in <Link href="/books">Books</Link>. Need a bill instead of a statement? Use the <Link href="/free-invoice-generator">free invoice generator</Link>.</p>
        <section style={{ borderTop: 0, paddingTop: 12 }}>
          <StatementConverter />
        </section>
        <section>
          <h2>What you can download</h2>
          <div className="grid3">
            <div className="feature"><h3>CSV and Excel</h3><p>Date, description, amount, and balance when the statement printed one. Open the workbook in Excel or Google Sheets.</p></div>
            <div className="feature"><h3>QuickBooks</h3><p>A QBO file for a bank or card statement, and an IIF file with a checking or credit-card side and an offset line.</p></div>
            <div className="feature"><h3>Xero CSV</h3><p>Date, amount, payee, description, and reference. Amounts are signed. Dates are month/day/year.</p></div>
          </div>
        </section>
        <section>
          <h2>Statements by bank and card</h2>
          <ul className="tiles">
            {STATEMENT_BANKS.map((bank) => (
              <li key={bank.slug}><Link href={`/convert/${bank.slug}`}>{bank.name} statement to Excel</Link></li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Questions</h2>
          {FAQS.map((item) => (
            <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
          ))}
        </section>
        <ToolFunnel current="/bank-statement-converter" heading="Statements sorted. Now get paid faster." />
      </main>
    </SiteShell>
  );
}
