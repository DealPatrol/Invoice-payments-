import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { PricingCards } from '@/components/marketing/PricingCards';
import { foundingPilotLink } from '@/lib/config';
import { SITE_URL } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Pricing | Invoice Jot',
  description: 'Free, Solo $19/mo and Pro $29/mo. Try Pro free for 14 days. No card needed. Cancel anytime.',
  alternates: { canonical: `${SITE_URL}/pricing` },
};

export default function PricingPage() {
  return (
    <SiteShell>
      <main className="wrap">
        <section style={{ borderTop: 0 }}>
          <div className="eyebrow">Pricing</div>
          <p className="fine" data-testid="iphone-pricing-link" style={{ marginBottom: 12 }}>
            Looking for the iPhone app? Its pricing (free to start, Pro $4.99/week, $9.99/month or $59.99/year, billed by Apple) is on the <Link href="/plans">iPhone app pricing page</Link>. The plans below are for the web workspace only.
          </p>
          <h2>Pick a plan. Change it anytime.</h2>
          <p className="muted" style={{ marginBottom: 28 }}>Every plan includes unlimited manual estimates and invoices, client approval links and your own price book.</p>
          <PricingCards />
          <div className="card" style={{ marginTop: 28 }}>
            <h3 style={{ fontSize: 22 }}>Founding pilot: first 25 shops</h3>
            <p className="muted">Pro at $19/mo for your first 12 months. The code is applied for you at checkout.</p>
            <div className="cta-row"><a className="btn" href={foundingPilotLink()} rel="noopener">Claim a founding spot</a></div>
          </div>
          <p className="fine" style={{ marginTop: 18 }}>
            Prices in USD. Checkout is handled securely by Stripe, and you can cancel any time in Settings. Pick a plan and we will ask you to <Link href="/login?signup=1">create your free account</Link> first, so your plan is attached to it (the founding spot above is bought first; use the same email when you create your account). See the <Link href="/terms">Terms</Link> for billing and refunds.
            Invoice Jot takes no cut of the payments you collect.
          </p>
        </section>
      </main>
    </SiteShell>
  );
}
