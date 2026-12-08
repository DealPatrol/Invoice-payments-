import { readFileSync } from 'fs';
import { resolve } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import sitemap from '@/app/sitemap';
import { DEFAULT_SUPPORT_EMAIL, supportEmail } from '@/lib/legal';

const read = (path: string) => readFileSync(resolve(path), 'utf8');

function pngSize(path: string) {
  const buf = readFileSync(resolve(path));
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('Invoice Jot mark', () => {
  it('replaces the old IL monogram in the icon SVGs', () => {
    for (const path of ['app/icon.svg', 'public/icon.svg']) {
      const svg = read(path);
      expect(svg).not.toMatch(/>IL</);
      expect(svg).not.toMatch(/<text[\s>]/);
      expect(svg).toContain('#8c4a22');
      expect(svg).toContain('#f3efe6');
    }
  });

  it('ships favicon, apple touch, manifest, and OG sizes', () => {
    expect(pngSize('public/apple-touch-icon.png')).toEqual({ width: 180, height: 180 });
    expect(pngSize('public/icons/icon-192.png')).toEqual({ width: 192, height: 192 });
    expect(pngSize('public/icons/icon-512.png')).toEqual({ width: 512, height: 512 });
    expect(pngSize('public/icons/icon-192-maskable.png')).toEqual({ width: 192, height: 192 });
    expect(pngSize('public/icons/icon-512-maskable.png')).toEqual({ width: 512, height: 512 });
    expect(pngSize('public/og.png')).toEqual({ width: 1200, height: 630 });
    expect(pngSize('resources/icon-1024.png')).toEqual({ width: 1024, height: 1024 });
    const layout = read('app/layout.tsx');
    expect(layout).toContain('/og.png');
    expect(layout).toContain('/apple-touch-icon.png');
  });
});

describe('support page', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses the configured address, otherwise support@invoicejot.com', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPPORT_EMAIL', ' desk@example.com ');
    expect(supportEmail()).toBe('desk@example.com');
    vi.stubEnv('NEXT_PUBLIC_SUPPORT_EMAIL', '');
    expect(supportEmail()).toBe(DEFAULT_SUPPORT_EMAIL);
    expect(DEFAULT_SUPPORT_EMAIL).toBe('support@invoicejot.com');
  });

  it('describes the trial from the plan code and links the footer', () => {
    const page = read('app/support/page.tsx');
    expect(page).toContain('TRIAL_DAYS');
    expect(page).toContain('LAB_PLANS');
    expect(page).toContain('FOUNDING_PROMO_CODE');
    expect(page).toContain('aiEstimatesPerMonth');
    const storekit = read('ios/App/App/InvoiceLab.storekit');
    expect(page).toContain('$29.99');
    expect(page).toContain('$299.99');
    expect(storekit).toContain('"displayPrice" : "29.99"');
    expect(storekit).toContain('"displayPrice" : "299.99"');
    expect(read('app/pricing/page.tsx')).toContain('$19/mo');
    expect(page).toContain('$19/mo');
    const footer = read('components/marketing/SiteChrome.tsx');
    expect(footer).toContain('href="/support"');
    const config = read('next.config.js');
    expect(config).toMatch(/source:\s*'\/contact'/);
    expect(config).toMatch(/destination:\s*'\/support'/);
    expect(config).toMatch(/permanent:\s*true/);
  });

  it('lists /support on the sitemap for invoicejot.com', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain('https://invoicejot.com/support');
    expect(urls).toContain('https://invoicejot.com/');
    expect(urls).toContain('https://invoicejot.com/pricing');
    expect(urls).toContain('https://invoicejot.com/privacy');
    expect(urls).toContain('https://invoicejot.com/terms');
    expect(urls).toContain('https://invoicejot.com/sheets');
  });
});
