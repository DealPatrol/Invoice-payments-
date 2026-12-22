import type { MetadataRoute } from 'next';
import { statementSitemapPaths } from '@/lib/statements/banks';
import { TRADES } from '@/lib/seo/trades';

const PATHS = ['/', '/pricing', '/sheets', '/support', '/privacy', '/terms', '/free-invoice-generator', '/templates', '/plans', '/compare', '/glossary', '/books', '/schedule-c-categories', '/quickbooks-alternative-for-self-employed', '/invoice-payment-reminders', '/pricing-engine', '/quarterly-estimated-tax-calculator', '/estimated-tax-deadlines-2027', ...statementSitemapPaths()] as const;

function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return (configured || 'https://invoicejot.com').replace(/\/$/, '');
}

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  return [
    ...PATHS.map((path) => ({
      url: new URL(path, `${origin}/`).toString(),
      changeFrequency: path === '/' ? ('weekly' as const) : ('monthly' as const),
      priority: path === '/' ? 1 : path === '/support' || path === '/pricing' || path === '/books' || path === '/quickbooks-alternative-for-self-employed' || path === '/bank-statement-converter' || path === '/quarterly-estimated-tax-calculator' || path === '/estimated-tax-deadlines-2027' ? 0.8 : path.startsWith('/convert/') ? 0.6 : 0.5,
    })),
    ...TRADES.map((t) => ({
      url: new URL(`/templates/${t.slug}`, `${origin}/`).toString(),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ];
}
