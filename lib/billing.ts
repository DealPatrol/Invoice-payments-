import { appUrl, isPaidPlanId, PLAN_PRICE_IDS, PORTAL_CONFIG_ID, PORTAL_LOGIN_URL, stripeSessionsEnabled } from './config';
import { prisma } from './db';
import { trialEndsAt, upgradeHref } from './lab-plan';
import { getStripe } from './stripe';

/** Stripe wants a trial_end at least 48 hours out; stay a little above that. */
const MIN_TRIAL_MS = 49 * 60 * 60 * 1000;

const ACTIVE_STATUSES = ['active', 'trialing', 'past_due'];

/**
 * Stripe Checkout (subscription) for Invoice Jot Solo or Pro. Returns the URL to send the browser to.
 * Default: the Workspace Payment Link tagged with the signed-in account (client_reference_id), which the webhook understands.
 * With INVOICEJOT_STRIPE_SESSIONS=true (needs a Workspace API key): a Checkout session created here, carrying the account id as
 * client_reference_id and metadata. A shop still inside its free Pro trial who picks Pro keeps the rest of the trial
 * (card now, first charge on day 15).
 */
export async function createSubscriptionCheckout(userId: string, email: string, requestedPlan: string): Promise<{ url: string | null }> {
  if (!isPaidPlanId(requestedPlan)) throw new Error('Choose the Solo or Pro plan');
  const plan = requestedPlan;

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.stripeSubscriptionId && ACTIVE_STATUSES.includes(user.subscriptionStatus)) {
    throw new Error('You already have a subscription. Use Manage billing to change or cancel it.');
  }
  if (!stripeSessionsEnabled()) return { url: upgradeHref(plan, { id: userId, email }) };

  const stripe = getStripe();
  let customerId = user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({ email, metadata: { userId, app: 'invoice-jot' } });
    customerId = customer.id;
    await prisma.user.update({ where: { id: userId }, data: { stripeCustomerId: customerId } });
  }

  const trialEnd = trialEndsAt(user.createdAt).getTime();
  const keepTrial = plan === 'pro' && trialEnd - Date.now() >= MIN_TRIAL_MS;

  return stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    client_reference_id: userId,
    line_items: [{ price: PLAN_PRICE_IDS[plan], quantity: 1 }],
    allow_promotion_codes: true,
    billing_address_collection: 'auto',
    success_url: `${appUrl()}/billing/success?plan=${plan}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl()}/pricing?billing=cancelled`,
    metadata: { kind: 'invoicejot_plan', userId, plan },
    subscription_data: {
      metadata: { userId, app: 'invoice-jot' },
      ...(keepTrial ? { trial_end: Math.floor(trialEnd / 1000) } : {}),
    },
  });
}

export async function createPortalSession(userId: string): Promise<{ url: string | null }> {
  if (!stripeSessionsEnabled()) return { url: PORTAL_LOGIN_URL };
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.stripeCustomerId) throw new Error('No paid plan yet. Pick Solo or Pro on the pricing page first.');
  return getStripe().billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    configuration: PORTAL_CONFIG_ID,
    return_url: `${appUrl()}/settings`,
  });
}
