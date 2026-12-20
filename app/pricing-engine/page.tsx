// Quote Pricing Engine: from DealPatrol/quote-pricing-engine (Angus The Tech Bro reel https://www.facebook.com/reel/2321003512030375).
// The tool is a dependency-free static app in public/tools/pricing-engine/, embedded here so it inherits this site's routing.
import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { ToolFunnel } from '@/components/seo/ToolFunnel';
import { SITE_URL, freeToolJsonLd, socialMeta } from '@/lib/seo/site';

const DESCRIPTION =
  'Paste your past quotes with won or lost outcomes and see your win rate by price band, plus the price with the best expected profit for a new job. Free, runs in your browser.';

export const metadata: Metadata = {
  title: 'Quote Pricing Engine: price jobs from your past wins | Invoice Jot',
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/pricing-engine` },
  ...socialMeta('Quote Pricing Engine: price jobs from your past wins | Invoice Jot', DESCRIPTION, '/pricing-engine'),
};

export default function Page() {
  return (
    <SiteShell>
      <JsonLd data={freeToolJsonLd({ name: 'Quote Pricing Engine', path: '/pricing-engine', description: DESCRIPTION })} />
      <main className="wrap page">
        <div className="eyebrow">Free tool · nothing leaves your browser</div>
        <h1>Quote pricing engine</h1>
        <p className="lead">Your past quotes show which prices actually close. Paste them as a CSV, describe the new job, and see the price band with the best expected profit. Then send the estimate from <Link href="/login?signup=1">Invoice Jot</Link>, priced from your own book.</p>
        <section style={{ borderTop: 0, paddingTop: 12 }}>
          <iframe
            src="/tools/pricing-engine/index.html"
            title="Quote Pricing Engine"
            style={{ width: '100%', height: 'min(1100px, 150vh)', border: '1px solid var(--rule)', borderRadius: 8, background: '#0f1115' }}
          />
        </section>
        <ToolFunnel current="/pricing-engine" heading="Know your price? Send the estimate before you leave the driveway." />
      </main>
    </SiteShell>
  );
}
