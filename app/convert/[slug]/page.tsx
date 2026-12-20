import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { ToolFunnel } from '@/components/seo/ToolFunnel';
import { bankBySlug, STATEMENT_BANKS } from '@/lib/statements/banks';
import { SITE_URL, breadcrumbJsonLd, faqJsonLd, socialMeta } from '@/lib/seo/site';

export function generateStaticParams() {
  return STATEMENT_BANKS.map((bank) => ({ slug: bank.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const bank = bankBySlug(slug);
  if (!bank) return { title: 'Statement converter | Invoice Jot' };
  return {
    title: `Convert a ${bank.name} statement to Excel | Invoice Jot`,
    description: bank.description,
    alternates: { canonical: `${SITE_URL}/convert/${bank.slug}` },
    ...socialMeta(`Convert a ${bank.name} statement to Excel | Invoice Jot`, bank.description, `/convert/${bank.slug}`),
  };
}

export default async function ConvertBankPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bank = bankBySlug(slug);
  if (!bank) notFound();
  return (
    <SiteShell>
      <JsonLd data={faqJsonLd(bank.faqs)} />
      <JsonLd data={breadcrumbJsonLd([
        { name: 'Bank statement converter', path: '/bank-statement-converter' },
        { name: bank.name, path: `/convert/${bank.slug}` },
      ])} />
      <main className="wrap page">
        <p className="crumbs"><Link href="/bank-statement-converter">Bank statement converter</Link> · {bank.name}</p>
        <div className="eyebrow">PDF to Excel · no bank login</div>
        <h1>Convert a {bank.name} statement to Excel</h1>
        <p className="lead">{bank.lead}</p>
        <div className="cta-row">
          <Link className="btn" href="/bank-statement-converter">Upload a {bank.name} PDF</Link>
          <Link className="btn ghost" href="/books">Categorize a CSV in Books</Link>
        </div>
        <p className="fine">{bank.note} The first conversion needs no signup. This page does not take payment.</p>
        <section>
          <h2>Download the {bank.name} PDF</h2>
          <p>{bank.download}</p>
          <ol className="steps">
            {bank.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </section>
        <section>
          <h2>How the rows are read</h2>
          <p>{bank.layout}</p>
          <p>When the statement is a bill you still need to send, make it with the <Link href="/free-invoice-generator">free invoice generator</Link>. When you already exported a CSV, <Link href="/books">Books</Link> suggests Schedule C categories and a simple profit and loss. The converter does not replace either of those.</p>
        </section>
        <section>
          <h2>Other statements</h2>
          <ul className="tiles">
            {STATEMENT_BANKS.filter((other) => other.slug !== bank.slug).map((other) => (
              <li key={other.slug}><Link href={`/convert/${other.slug}`}>{other.name}</Link></li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Questions</h2>
          {bank.faqs.map((item) => (
            <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
          ))}
        </section>
        <ToolFunnel current={`/convert/${bank.slug}`} heading="Your statement is sorted. Now get paid faster." />
      </main>
    </SiteShell>
  );
}
