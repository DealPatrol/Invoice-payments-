import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  findUniqueOrThrow: vi.fn(),
  update: vi.fn(),
  sessionsCreate: vi.fn(),
  customersCreate: vi.fn(),
  portalCreate: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ prisma: { user: { findUniqueOrThrow: m.findUniqueOrThrow, update: m.update } } }));
vi.mock('@/lib/stripe', () => ({
  getStripe: () => ({
    checkout: { sessions: { create: m.sessionsCreate } },
    customers: { create: m.customersCreate },
    billingPortal: { sessions: { create: m.portalCreate } },
  }),
}));

import { createPortalSession, createSubscriptionCheckout } from '@/lib/billing';
import { PLAN_PRICE_IDS, PLAN_LINKS, PORTAL_CONFIG_ID, PORTAL_LOGIN_URL } from '@/lib/config';

const DAY = 24 * 60 * 60 * 1000;

describe('createSubscriptionCheckout (Checkout sessions, INVOICEJOT_STRIPE_SESSIONS=true)', () => {
  beforeEach(() => {
    vi.stubEnv('INVOICEJOT_STRIPE_SESSIONS', 'true');
    Object.values(m).forEach((fn) => fn.mockReset());
    m.sessionsCreate.mockResolvedValue({ url: 'https://checkout.stripe.com/c/pay/cs_test' });
    m.customersCreate.mockResolvedValue({ id: 'cus_new' });
  });

  it('uses the live Solo/Pro prices ($19 / $29 products already in Stripe)', () => {
    expect(PLAN_PRICE_IDS.solo).toBe('price_1UaHEVRJZZUpaweBCImHfRDU');
    expect(PLAN_PRICE_IDS.pro).toBe('price_1UaHEbRJZZUpaweBHWUMl8Aq');
  });

  it('rejects plans that are not Solo or Pro', async () => {
    await expect(createSubscriptionCheckout('u1', 'a@b.co', 'starter')).rejects.toThrow('Solo or Pro');
    await expect(createSubscriptionCheckout('u1', 'a@b.co', 'free')).rejects.toThrow('Solo or Pro');
  });

  it('creates a customer and a subscription session that carries the account id', async () => {
    m.findUniqueOrThrow.mockResolvedValue({ id: 'u1', stripeCustomerId: null, subscriptionStatus: 'inactive', stripeSubscriptionId: null, createdAt: new Date(Date.now() - 20 * DAY) });
    const result = await createSubscriptionCheckout('u1', 'A@B.co', 'solo');
    expect(result.url).toContain('checkout.stripe.com');
    expect(m.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { stripeCustomerId: 'cus_new' } });
    const args = m.sessionsCreate.mock.calls[0][0];
    expect(args.mode).toBe('subscription');
    expect(args.customer).toBe('cus_new');
    expect(args.client_reference_id).toBe('u1');
    expect(args.line_items).toEqual([{ price: PLAN_PRICE_IDS.solo, quantity: 1 }]);
    expect(args.metadata).toEqual({ kind: 'invoicejot_plan', userId: 'u1', plan: 'solo' });
    expect(args.success_url).toContain('/billing/success');
    expect(args.cancel_url).toContain('/pricing');
    expect(args.subscription_data.trial_end).toBeUndefined();
  });

  it('keeps the rest of the free Pro trial (card now, first charge on day 15)', async () => {
    const createdAt = new Date(Date.now() - 3 * DAY);
    m.findUniqueOrThrow.mockResolvedValue({ id: 'u2', stripeCustomerId: 'cus_old', subscriptionStatus: 'inactive', stripeSubscriptionId: null, createdAt });
    await createSubscriptionCheckout('u2', 'a@b.co', 'pro');
    expect(m.customersCreate).not.toHaveBeenCalled();
    expect(m.sessionsCreate.mock.calls[0][0].subscription_data.trial_end).toBe(Math.floor((createdAt.getTime() + 14 * DAY) / 1000));
  });

  it('charges right away when under 49 hours of trial remain', async () => {
    m.findUniqueOrThrow.mockResolvedValue({ id: 'u3', stripeCustomerId: 'cus_old', subscriptionStatus: 'inactive', stripeSubscriptionId: null, createdAt: new Date(Date.now() - 13 * DAY) });
    await createSubscriptionCheckout('u3', 'a@b.co', 'pro');
    expect(m.sessionsCreate.mock.calls[0][0].subscription_data.trial_end).toBeUndefined();
  });

  it('refuses a second subscription for an account that already pays', async () => {
    m.findUniqueOrThrow.mockResolvedValue({ id: 'u4', stripeCustomerId: 'cus_x', subscriptionStatus: 'active', stripeSubscriptionId: 'sub_x', createdAt: new Date() });
    await expect(createSubscriptionCheckout('u4', 'a@b.co', 'pro')).rejects.toThrow('already have a subscription');
    expect(m.sessionsCreate).not.toHaveBeenCalled();
  });
});

describe('createPortalSession (sessions on)', () => {
  beforeEach(() => { vi.stubEnv('INVOICEJOT_STRIPE_SESSIONS', 'true'); Object.values(m).forEach((fn) => fn.mockReset()); });

  it('opens the Invoice Jot portal configuration for the stored customer', async () => {
    m.findUniqueOrThrow.mockResolvedValue({ stripeCustomerId: 'cus_1' });
    m.portalCreate.mockResolvedValue({ url: 'https://billing.stripe.com/p/session/x' });
    await createPortalSession('u1');
    expect(m.portalCreate).toHaveBeenCalledWith(expect.objectContaining({ customer: 'cus_1', configuration: PORTAL_CONFIG_ID }));
  });

  it('explains when there is no Stripe customer yet', async () => {
    m.findUniqueOrThrow.mockResolvedValue({ stripeCustomerId: null });
    await expect(createPortalSession('u1')).rejects.toThrow('No paid plan yet');
  });
});

describe('default mode (no Workspace API key): Payment Links + hosted portal login', () => {
  beforeEach(() => { vi.unstubAllEnvs(); Object.values(m).forEach((fn) => fn.mockReset()); });

  it('sends the account to the Workspace Payment Link tagged with its id and email', async () => {
    m.findUniqueOrThrow.mockResolvedValue({ id: 'u5', stripeCustomerId: null, subscriptionStatus: 'inactive', stripeSubscriptionId: null, createdAt: new Date() });
    const { url } = await createSubscriptionCheckout('u5', 'shop@example.com', 'solo');
    const parsed = new URL(url!);
    expect(`${parsed.origin}${parsed.pathname}`).toBe(PLAN_LINKS.solo);
    expect(parsed.searchParams.get('client_reference_id')).toBe('u5');
    expect(parsed.searchParams.get('prefilled_email')).toBe('shop@example.com');
    expect(m.sessionsCreate).not.toHaveBeenCalled();
  });

  it('still blocks a second subscription and bad plans', async () => {
    m.findUniqueOrThrow.mockResolvedValue({ id: 'u6', stripeCustomerId: 'c', subscriptionStatus: 'trialing', stripeSubscriptionId: 's', createdAt: new Date() });
    await expect(createSubscriptionCheckout('u6', 'a@b.co', 'pro')).rejects.toThrow('already have a subscription');
    await expect(createSubscriptionCheckout('u6', 'a@b.co', 'enterprise')).rejects.toThrow('Solo or Pro');
  });

  it('opens the hosted Customer Portal login page', async () => {
    const { url } = await createPortalSession('u5');
    expect(url).toBe(PORTAL_LOGIN_URL);
    expect(PORTAL_LOGIN_URL).toMatch(/^https:\/\/billing\.stripe\.com\/p\/login\//);
    expect(m.portalCreate).not.toHaveBeenCalled();
  });
});
