'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PLAN_LINKS, type LabPlanId } from '@/lib/config';

type Props = { plan: LabPlanId; label: string; featured?: boolean };

/** Where to send someone who is not signed in so they come back to checkout for this plan. */
export function signupThenCheckoutHref(plan: 'solo' | 'pro'): string {
  return `/login?signup=1&callbackUrl=${encodeURIComponent(`/billing/start?plan=${plan}`)}`;
}

/** Starts a Stripe Checkout subscription. Signed-out visitors are sent to create an account first. */
export function useCheckout() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function start(plan: 'solo' | 'pro') {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      if (response.status === 401) {
        window.location.href = signupThenCheckoutHref(plan);
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error || 'Checkout is unavailable right now. Please try again.');
    } catch {
      setError('Checkout is unavailable right now. Please try again.');
    }
    setBusy(false);
  }
  return { busy, error, start };
}

function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    fetch('/api/auth/session')
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => { if (live) setSignedIn(Boolean(s?.user)); })
      .catch(() => { if (live) setSignedIn(false); });
    return () => { live = false; };
  }, []);
  return signedIn;
}

export function PlanButton({ plan, label, featured }: Props) {
  const signedIn = useSignedIn();
  const { busy, error, start } = useCheckout();
  const cls = `btn${featured ? '' : ' ghost'}`;

  if (plan === 'free') {
    return signedIn
      ? <Link className={cls} href="/dashboard">Open my dashboard</Link>
      : <Link className={cls} href="/login?signup=1">{label}</Link>;
  }

  if (plan === 'pro' && !signedIn) {
    // Pro starts as a free 14-day trial with no card; buying right away is the secondary path.
    return (
      <>
        <Link className={cls} href="/login?signup=1">{label}</Link>
        <p className="fine web-only">
          Ready to pay now?{' '}
          <a href={PLAN_LINKS.pro} onClick={(e) => { e.preventDefault(); void start('pro'); }}>
            {busy ? 'Opening checkout…' : 'Subscribe to Pro'}
          </a>
        </p>
        {error && <p className="fine" role="alert">{error}</p>}
      </>
    );
  }

  const text = busy ? 'Opening checkout…' : plan === 'pro' ? 'Upgrade to Pro' : signedIn ? 'Upgrade to Solo' : label;
  return (
    <>
      <a className={`${cls} web-only`} href={PLAN_LINKS[plan]} onClick={(e) => { e.preventDefault(); void start(plan); }} aria-busy={busy}>
        {text}
      </a>
      {error && <p className="fine" role="alert">{error}</p>}
    </>
  );
}
