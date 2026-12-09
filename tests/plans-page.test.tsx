import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import PlansPage from '../app/plans/page';
import { isAppChromePath } from '../lib/pwa';
import sitemap from '../app/sitemap';
import { PRICING } from '../lib/seo/site';
import { FALLBACK_PRICES, PRO_MONTHLY_ID, PRO_WEEKLY_ID, PRO_YEARLY_ID } from '../mobile/src/lib/config';
import { FREE_INVOICE_SENDS } from '../mobile/src/lib/gate';

const html = renderToStaticMarkup(<PlansPage />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('/plans pricing page', () => {
  it('shows the same prices as the app and the site constants', () => {
    expect(PRICING.weekly).toBe(`${FALLBACK_PRICES[PRO_WEEKLY_ID]}/week`);
    expect(PRICING.monthly).toBe(`${FALLBACK_PRICES[PRO_MONTHLY_ID]}/month`);
    expect(PRICING.yearly).toBe(`${FALLBACK_PRICES[PRO_YEARLY_ID]}/year`);
    for (const p of ['$4.99', '$9.99', '$59.99']) expect(text).toContain(p);
  });

  it('states yearly math honestly (rounded down, from real prices)', () => {
    expect(text).toContain('saves 49% vs monthly, 76% vs weekly');
    expect(text).toContain('about $5.00/month');
    expect(text).toContain('$259.48'); // 52 x 4.99
    expect(text).toContain('$119.88'); // 12 x 9.99
    expect(text).toContain(`First ${FREE_INVOICE_SENDS}`);
  });

  it('has no trial offer, no fake social proof and no web checkout for Pro', () => {
    expect(text).toMatch(/No trial/i);
    expect(text).not.toMatch(/free trial for|start (your )?(free )?trial|try pro free|days free/i);
    expect(text).not.toMatch(/testimonial|\d[\d,.]*\s*(k|m)?\+?\s*(happy|customers|users|reviews|downloads)/i);
    expect(html).not.toMatch(/buy\.stripe\.com|checkout\.stripe\.com/);
    expect(text).toContain('Restore Purchases');
    expect(text).toContain('Settings › Apple Account › Subscriptions');
  });

  it('is in the sitemap and linked from the legacy web pricing page', () => {
    expect(sitemap().some((e) => e.url.endsWith('/plans'))).toBe(true);
    expect(readFileSync('app/pricing/page.tsx', 'utf8')).toContain('href="/plans"');
  });

  it('renders as a public marketing page, without the signed-in app sidebar', () => {
    expect(readFileSync('components/AppShell.tsx', 'utf8')).toContain("'/plans'");
    expect(isAppChromePath('/plans')).toBe(false);
  });
});
