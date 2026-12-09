'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useCheckout } from '@/components/marketing/PlanButton';

export function StartCheckout({ plan }: { plan: 'solo' | 'pro' }) {
  const { error, start } = useCheckout();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start(plan);
  }, [plan, start]);

  return (
    <>
      <h2 style={{ fontSize: 32, margin: '8px 0 12px' }}>{error ? 'We could not open checkout' : 'Opening secure checkout…'}</h2>
      {error
        ? <>
            <p className="muted" role="alert">{error}</p>
            <div className="cta-row">
              <Link className="btn" href="/pricing">Back to pricing</Link>
              <Link className="btn ghost" href="/dashboard">Go to my dashboard</Link>
            </div>
          </>
        : <p className="muted">Taking you to Stripe to finish your {plan === 'pro' ? 'Pro' : 'Solo'} subscription.</p>}
    </>
  );
}
