import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { createSubscriptionCheckout } from '@/lib/billing';
import { isDemoMode } from '@/lib/config';
import { isNativeIosUserAgent } from '@/lib/native/platform';

export const dynamic = 'force-dynamic';

/** Web only: starts a Stripe Checkout subscription for Solo or Pro. The iPhone app uses StoreKit instead. */
export async function POST(request: NextRequest) {
  if (isNativeIosUserAgent(request.headers.get('user-agent'))) {
    return NextResponse.json({ error: 'Subscriptions in the iPhone app are handled by the App Store.' }, { status: 403 });
  }
  if (isDemoMode()) {
    return NextResponse.json({ error: 'Billing is disabled in demo mode' }, { status: 503 });
  }
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.email) {
    return NextResponse.json({ error: 'Sign in to continue' }, { status: 401 });
  }

  try {
    const { plan } = await request.json();
    const checkout = await createSubscriptionCheckout(session.user.id, session.user.email, plan);
    if (!checkout.url) throw new Error('Stripe did not return a checkout link');
    return NextResponse.json({ url: checkout.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Checkout failed';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
