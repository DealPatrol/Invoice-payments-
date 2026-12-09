'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCheckout } from '@/components/marketing/PlanButton';
import { btnPrimary, btnGhost } from '@/components/ui/kit';

interface Usage {
  plan: 'free' | 'solo' | 'pro';
  onTrial: boolean;
  trialEndsAt: string;
  mode: 'demo' | 'postgres';
}

const NAMES = { free: 'Free', solo: 'Solo ($19/mo)', pro: 'Pro ($29/mo)' } as const;

function daysLeft(iso: string) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

/** Web billing: current plan, Stripe Checkout upgrade buttons and the Stripe Customer Portal. */
export function BillingSection() {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [portalError, setPortalError] = useState('');
  const [portalBusy, setPortalBusy] = useState(false);
  const checkout = useCheckout();

  useEffect(() => {
    fetch('/api/plan').then((r) => (r.ok ? r.json() : null)).then(setUsage).catch(() => undefined);
  }, []);

  async function openBillingPortal() {
    setPortalError('');
    setPortalBusy(true);
    const response = await fetch('/api/billing/portal', { method: 'POST' });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.url) window.location.href = data.url;
    else { setPortalError(data.error || 'Billing portal unavailable'); setPortalBusy(false); }
  }

  const paid = usage && !usage.onTrial && usage.plan !== 'free';
  const summary = !usage
    ? 'Loading your plan…'
    : usage.onTrial
      ? `Pro trial: ${daysLeft(usage.trialEndsAt)} day${daysLeft(usage.trialEndsAt) === 1 ? '' : 's'} left. No card on file; you drop to Free after, never locked out.`
      : `You are on the ${NAMES[usage.plan]} plan.`;

  return (
    <div>
      <p className="text-sm text-[var(--text)]" data-testid="plan-summary">{summary}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {usage && !paid && (
          <>
            {usage.plan !== 'solo' && (
              <button type="button" disabled={checkout.busy} onClick={() => checkout.start('solo')} className={btnGhost}>Choose Solo, $19/mo</button>
            )}
            <button type="button" disabled={checkout.busy} onClick={() => checkout.start('pro')} className={btnPrimary}>
              {usage.onTrial ? 'Keep Pro, $29/mo' : 'Upgrade to Pro, $29/mo'}
            </button>
          </>
        )}
        {paid && (
          <button type="button" disabled={portalBusy} onClick={openBillingPortal} className={btnPrimary}>Manage billing</button>
        )}
      </div>
      <p className="mt-3 text-xs text-[var(--text-muted)]">
        Payments are handled by Stripe. Once you subscribe, Manage billing lets you change plan, update your card, download receipts or cancel (Stripe may ask for your account email and send you a sign-in link).
        See the <Link className="underline" href="/terms">Terms</Link> for billing and refunds.
      </p>
      {(checkout.error || portalError) && (
        <p className="mt-3 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]" role="alert">{checkout.error || portalError}</p>
      )}
    </div>
  );
}
