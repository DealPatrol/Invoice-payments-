export function isDemoMode() {
  return process.env.DEMO_MODE === 'true';
}

export function hasStripe() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
}

export function appUrl() {
  if (process.env.NEXTAUTH_URL) return process.env.NEXTAUTH_URL.replace(/\/$/, '');
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'http://localhost:3000';
}

export const PRICING = {
  starter: { name: 'Starter', price: 12, invoices: 50, clients: 25, priceEnv: 'STRIPE_STARTER_PRICE_ID' },
  growth: { name: 'Growth', price: 29, invoices: 250, clients: 100, priceEnv: 'STRIPE_GROWTH_PRICE_ID' },
  scale: { name: 'Scale', price: 59, invoices: null, clients: null, priceEnv: 'STRIPE_SCALE_PRICE_ID' },
} as const;

export type Plan = keyof typeof PRICING;

export function isPlan(value: string): value is Plan {
  return value in PRICING;
}

export function stripePriceId(plan: Plan): string | undefined {
  return process.env[PRICING[plan].priceEnv];
}

/* ---------- Invoice Jot plans (marketing + checkout) ---------- */

export const PRODUCT_NAME = 'Invoice Jot';

/** Live Stripe Payment Links (public URLs, not secrets). Override per environment if needed. */
export const PLAN_LINKS = {
  solo: process.env.NEXT_PUBLIC_IL_SOLO_LINK || 'https://buy.stripe.com/cNidRb9jE2W97y97ec0Ba03',
  pro: process.env.NEXT_PUBLIC_IL_PRO_LINK || 'https://buy.stripe.com/3cIbJ3cvQeERcSt8ig0Ba04',
} as const;

/** Stripe Price ids for the live Invoice Jot plans (Workspace account; public ids, not secrets). */
export const PLAN_PRICE_IDS = {
  solo: process.env.STRIPE_SOLO_PRICE_ID || 'price_1UaHEVRJZZUpaweBCImHfRDU',
  pro: process.env.STRIPE_PRO_PRICE_ID || 'price_1UaHEbRJZZUpaweBHWUMl8Aq',
} as const;

/** Stripe Customer Portal configuration dedicated to Invoice Jot (plan switch between Solo/Pro, card, cancel, receipts). */
export const PORTAL_CONFIG_ID = process.env.STRIPE_PORTAL_CONFIG_ID || 'bpc_1UkpiPRJZZUpaweBOp9UMAfX';

/**
 * Hosted Customer Portal login page (public URL, not a secret): customers enter their email and Stripe mails a link.
 * Used while the app's own STRIPE_SECRET_KEY is not a Workspace-account key.
 */
export const PORTAL_LOGIN_URL = process.env.STRIPE_PORTAL_LOGIN_URL || 'https://billing.stripe.com/p/login/fZufZjeDY9kx2dP4200Ba00';

/**
 * Set INVOICEJOT_STRIPE_SESSIONS=true once STRIPE_SECRET_KEY is a key for the Workspace Stripe account (where the Solo/Pro prices and
 * the portal configuration live). Then the app creates Checkout and portal sessions itself. Until then, the Workspace Payment Links
 * and the hosted portal login page are used, which need no API key.
 */
export function stripeSessionsEnabled(): boolean {
  return process.env.INVOICEJOT_STRIPE_SESSIONS === 'true';
}

export type PaidPlanId = keyof typeof PLAN_PRICE_IDS;

export function isPaidPlanId(value: unknown): value is PaidPlanId {
  return value === 'solo' || value === 'pro';
}

/** Founding pilot promo code (first 25 shops, Pro at $19/mo for 12 months). */
export const FOUNDING_PROMO_CODE = 'ALFOUNDING';

export function foundingPilotLink(): string {
  return `${PLAN_LINKS.pro}?prefilled_promo_code=${FOUNDING_PROMO_CODE}`;
}

export type LabPlanId = 'free' | 'solo' | 'pro';

export interface LabPlan {
  id: LabPlanId;
  name: string;
  price: number;
  blurb: string;
  aiEstimatesPerMonth: number | null; // null = unlimited (fair use)
  features: string[];
  cta: string;
  featured?: boolean;
  note?: string;
}

export const LAB_PLANS: LabPlan[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    blurb: 'Trying it out',
    aiEstimatesPerMonth: 3,
    features: ['Unlimited manual estimates & invoices', '3 photo estimates / month', 'Client approval links', 'Your own price book'],
    cta: 'Start free',
  },
  {
    id: 'solo',
    name: 'Solo',
    price: 19,
    blurb: 'Part-time or new contractor',
    aiEstimatesPerMonth: 40,
    features: ['40 photo estimates / month', 'Price book + your 5 numbers', 'Jobs & photos, reminders', 'Convert estimate to invoice in one tap'],
    cta: 'Choose Solo',
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 29,
    blurb: 'Full-time solo shop',
    aiEstimatesPerMonth: null,
    features: ['Unlimited photo estimates (fair use)', 'Good / Better / Best options', 'Change orders', 'Time & expense billing with markup', 'All 8 invoice layouts, priority help'],
    cta: 'Try Pro free for 14 days',
    featured: true,
    note: 'No card needed to start. Add one before day 15 to keep Pro, or you simply drop to Free.',
  },
];

export function planCheckoutHref(id: LabPlanId): string {
  if (id === 'free') return '/login?signup=1';
  return PLAN_LINKS[id];
}
