import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { ToolFunnel } from '@/components/seo/ToolFunnel';
import { FreeInvoiceGenerator } from '@/components/seo/FreeInvoiceGenerator';
import { tradeBySlug } from '@/lib/seo/trades';
import { INVOICE_HOWTO_STEPS, SITE_URL, faqJsonLd, freeToolJsonLd, howToJsonLd, socialMeta } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Free Invoice Generator: PDF Invoice, No Sign-Up | Invoice Jot',
  description: 'Create an invoice or estimate PDF in your browser. Free, no account, nothing uploaded. Add line items, tax and a payment link, then download.',
  alternates: { canonical: `${SITE_URL}/free-invoice-generator` },
  ...socialMeta('Free Invoice Generator: PDF Invoice, No Sign-Up | Invoice Jot', 'Create an invoice or estimate PDF in your browser. Free, no account, nothing uploaded. Add line items, tax and a payment link, then download.', '/free-invoice-generator'),
};

const FAQS = [
  { q: 'Is the invoice generator really free?', a: 'Yes. There is no account, no trial and no watermark beyond a small “Made with Invoice Jot” line at the bottom of the PDF.' },
  { q: 'Is my data uploaded anywhere?', a: 'The PDF is created in your browser and the draft is saved only in this browser’s local storage. It is uploaded only if you sign in and choose Save to my account.' },
  { q: 'When do I need an account?', a: 'Never for the first invoice. Download or print it with no account. Create an account only to save it to Invoice Jot, email it to a client, or keep more invoices.' },
  { q: 'Can I add a payment link?', a: 'Yes. Paste your own Stripe, Square, PayPal or Venmo link and it prints as a tappable “Pay online” link on the PDF. Clients pay you directly.' },
  { q: 'How do I invoice from my phone?', a: 'Open this page on your phone, or create a free Invoice Jot account and add it to your home screen. The account saves clients and items, turns estimates into invoices, and shows who has paid.' },
];

export default async function FreeGeneratorPage({ searchParams }: { searchParams: Promise<{ trade?: string }> }) {
  const sp = await searchParams;
  const tr = sp.trade ? tradeBySlug(sp.trade) : undefined;
  return (
    <SiteShell>
      <JsonLd data={freeToolJsonLd({ name: 'Invoice Jot Free Invoice Generator', path: '/free-invoice-generator', description: 'Create an invoice or estimate PDF in your browser with no account. Add line items, tax and a payment link, then download.' })} />
      <JsonLd data={faqJsonLd(FAQS)} />
      <JsonLd data={howToJsonLd('How to make an invoice online for free', INVOICE_HOWTO_STEPS)} />
      <main className="wrap page">
        <div className="eyebrow">Free · no sign-up · nothing uploaded</div>
        <h1>Free invoice generator{tr ? ` for ${tr.pros}` : ''}</h1>
        <p className="lead">Fill in the form, then download a clean PDF invoice or estimate. {tr ? <>Sample {tr.name.toLowerCase()} lines are filled in; change them to your own prices. </> : null}Need a trade-specific starting point? <Link href="/templates">Browse templates</Link>.</p>
        <p className="fine">Sorting the money that already hit the bank is separate. <Link href="/books">Books</Link> categorizes a CSV, and the <Link href="/bank-statement-converter">bank statement converter</Link> turns a text PDF into Excel, CSV, QuickBooks, or Xero.</p>
        <section style={{ borderTop: 0, paddingTop: 24 }}>
          <FreeInvoiceGenerator sample={tr ? tr.lines : null} />
        </section>
        <section>
          <h2>Invoice generator FAQ</h2>
          {FAQS.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </section>
        <ToolFunnel current="/free-invoice-generator" heading="Send it, track it, get paid: save your invoices free" />
      </main>
    </SiteShell>
  );
}
