import type { MetadataRoute } from 'next';

const PATHS = ['/', '/pricing', '/sheets', '/support', '/privacy', '/terms'] as const;

function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return (configured || 'https://invoicejot.com').replace(/\/$/, '');
}

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  return PATHS.map((path) => ({
    url: new URL(path, `${origin}/`).toString(),
    changeFrequency: path === '/' ? 'weekly' : 'monthly',
    priority: path === '/' ? 1 : path === '/support' || path === '/pricing' ? 0.8 : 0.5,
  }));
}
