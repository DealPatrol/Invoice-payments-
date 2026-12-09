import type { Metadata } from 'next';
import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { authOptions } from '@/lib/authOptions';
import { isPaidPlanId, stripeSessionsEnabled } from '@/lib/config';
import { getStripe } from '@/lib/stripe';
import { handlePlanLinkCheckout } from '@/lib/stripe-webhook';

export const metadata: Metadata = { title: 'You are subscribed | Invoice Jot', robots: { index: false } };
export const dynamic = 'force-dynamic';

/**
 * Stripe sends people here after Checkout. We confirm the session belongs to the signed-in account and
 * activate the plan right away; the Stripe webhook does the same and is the source of truth.
 */
async function confirm(sessionId: string | undefined, userId: string | undefined): Promise<'active' | 'pending'> {
  if (!sessionId || !userId || !stripeSessionsEnabled()) return 'pending';
  try {
    const checkout = await getStripe().checkout.sessions.retrieve(sessionId);
    const plan = checkout.metadata?.plan;
    if (checkout.client_reference_id !== userId || checkout.status !== 'complete' || !isPaidPlanId(plan)) return 'pending';
    await handlePlanLinkCheckout(checkout, plan);
    return 'active';
  } catch (error) {
    console.warn('Could not confirm checkout', error instanceof Error ? error.message : error);
    return 'pending';
  }
}

export default async function BillingSuccessPage({ searchParams }: { searchParams: Promise<{ plan?: string; session_id?: string }> }) {
  const { plan, session_id: sessionId } = await searchParams;
  const session = await getServerSession(authOptions).catch(() => null);
  const state = await confirm(sessionId, session?.user?.id);
  const planName = plan === 'solo' ? 'Solo' : 'Pro';

  return (
    <SiteShell>
      <main className="panel web-only">
        <div className="eyebrow">Payment received</div>
        <h2 style={{ fontSize: 40, margin: '8px 0 12px' }}>Thanks! Invoice Jot {planName} is on.</h2>
        <p className="muted">
          {state === 'active'
            ? 'Your plan is active. Stripe will email your receipt.'
            : 'Stripe has your subscription and will email your receipt. Your plan can take a minute to switch on; refresh Settings if it still shows Free.'}
        </p>
        {!session && (
          <p className="muted"><b>Next:</b> create your account (or sign in) with the same email you used at checkout so we can attach your plan to it.</p>
        )}
        <ol className="steps">
          <li><b>Set your five numbers</b>: labor rate, trip fee, markup, minimum job and tax rate.</li>
          <li><b>Add your price book</b>, then snap your first job.</li>
          <li><b>Manage billing</b> any time in Settings: change plan, update your card or cancel.</li>
        </ol>
        <div className="cta-row">
          {session
            ? <Link className="btn" href="/dashboard">Open my dashboard</Link>
            : <><Link className="btn" href="/login?signup=1">Create my account</Link><Link className="btn ghost" href="/login">I already have one</Link></>}
          {session && <Link className="btn ghost" href="/settings">Billing settings</Link>}
        </div>
      </main>
    </SiteShell>
  );
}
