import type { Metadata } from 'next';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { StartCheckout } from './StartCheckout';

export const metadata: Metadata = { title: 'Checkout | Invoice Jot', robots: { index: false } };

export default async function BillingStartPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  const chosen = plan === 'solo' ? 'solo' : 'pro';
  return (
    <SiteShell>
      <main className="panel web-only">
        <div className="eyebrow">Checkout</div>
        <StartCheckout plan={chosen} />
      </main>
    </SiteShell>
  );
}
