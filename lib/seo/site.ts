/** Public site + App Store identity for invoicejot.com (SEO / GEO / AEO). */
export const SITE_NAME = 'Invoice Jot';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://invoicejot.com').replace(/\/$/, '');
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || 'support@invoicejot.com';
export const APP_TITLE = 'Invoice Jot: Estimate Maker';
export const APP_SUBTITLE = 'Receipts, Quotes & Get Paid';
export const BUNDLE_ID = 'com.frontporchgrowth.invoicejot';

/** Numeric App Store id (set NEXT_PUBLIC_APP_STORE_ID once App Store Connect creates the app). */
export function appStoreId(): string | null {
  const v = process.env.NEXT_PUBLIC_APP_STORE_ID?.trim();
  return v && /^\d+$/.test(v) ? v : null;
}

export function appStoreUrl(): string {
  const id = appStoreId();
  return id ? `https://apps.apple.com/app/id${id}` : '/support#download';
}

export const PRICING = {
  free: 'Free: unlimited drafts, estimates, clients and receipts; send your first 3 invoices.',
  weekly: '$4.99/week',
  monthly: '$9.99/month',
  yearly: '$59.99/year',
};

export function softwareAppJsonLd(extra: Record<string, unknown> = {}) {
  const id = appStoreId();
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    alternateName: APP_TITLE,
    operatingSystem: 'iOS',
    applicationCategory: 'BusinessApplication',
    description: 'Make invoices, estimates and receipts on your iPhone in a minute. No account, works offline, PDF in one tap.',
    url: SITE_URL,
    ...(id ? { downloadUrl: `https://apps.apple.com/app/id${id}`, installUrl: `https://apps.apple.com/app/id${id}` } : {}),
    offers: [
      { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'Invoice Jot Pro (weekly)', price: '4.99', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'Invoice Jot Pro (monthly)', price: '9.99', priceCurrency: 'USD' },
      { '@type': 'Offer', name: 'Invoice Jot Pro (yearly)', price: '59.99', priceCurrency: 'USD' },
    ],
    publisher: { '@type': 'Organization', name: 'Front Porch Growth', url: SITE_URL },
    ...extra,
  };
}

export function faqJsonLd(faqs: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}

export function howToJsonLd(name: string, steps: { name: string; text: string }[], totalTime = 'PT2M') {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name,
    totalTime,
    tool: [{ '@type': 'HowToTool', name: 'Invoice Jot (iPhone) or the free web invoice generator' }],
    step: steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.name, text: s.text })),
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: `${SITE_URL}${it.path}` })),
  };
}

export const INVOICE_HOWTO_STEPS = [
  { name: 'Add your business', text: 'Enter your business name, email and phone once. Add a logo and a payment link if you have one.' },
  { name: 'Add the client', text: 'Type the client’s name and contact details, or pick a saved client.' },
  { name: 'List the work', text: 'Add each service or part as a line with quantity and rate. Saved items autofill.' },
  { name: 'Add tax, discount or deposit', text: 'Set the tax rate and any discount or deposit; totals update instantly.' },
  { name: 'Send the PDF', text: 'Tap Send to share the invoice PDF by text, email, AirDrop or Save to Files, then mark it paid when the money arrives.' },
];

/**
 * JSON-LD for a free in-browser tool page (WebApplication). The tool itself is free, so the only offer is $0.
 * No ratings: we only publish what is true on the page.
 */
export function freeToolJsonLd({ name, path, description }: { name: string; path: string; description: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name,
    url: `${SITE_URL}${path}`,
    description,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Any (web browser)',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
  };
}

/** Free tools that link to each other (internal links for SEO, and a way back to the core app). */
export const FREE_TOOLS = [
  { path: '/free-invoice-generator', name: 'Free invoice generator', blurb: 'Make a PDF invoice or estimate with no account.' },
  { path: '/templates', name: 'Invoice templates by trade', blurb: 'Plumbing, HVAC, lawn care, cleaning and 30+ more.' },
  { path: '/bank-statement-converter', name: 'Bank statement converter', blurb: 'Statement PDF to Excel, CSV, QuickBooks or Xero.' },
  { path: '/books', name: 'Books: categorize a CSV', blurb: 'Sort bank transactions into Schedule C lines.' },
  { path: '/schedule-c-categories', name: 'Schedule C category lookup', blurb: 'Type a merchant, see the Schedule C line.' },
  { path: '/quarterly-estimated-tax-calculator', name: 'Quarterly estimated tax calculator', blurb: 'Estimate a quarterly payment from self-employment income.' },
  { path: '/estimated-tax-deadlines-2027', name: 'Estimated tax deadlines 2027', blurb: 'April 15, June 15, September 15, and January 15.' },
  { path: '/pricing-engine', name: 'Quote pricing engine', blurb: 'Find the price that wins jobs from your past quotes.' },
  { path: '/invoice-payment-reminders', name: 'Overdue payment reminders', blurb: 'Automatic emails at 3, 7 and 14 days late.' },
] as const;

/** Page-level Open Graph + Twitter tags (a page's openGraph replaces the root one, so the image is repeated). */
export function socialMeta(title: string, description: string, path: string) {
  const images = [{ url: '/og.png', width: 1200, height: 630, alt: SITE_NAME }];
  return {
    openGraph: { title, description, url: `${SITE_URL}${path}`, type: 'website' as const, siteName: SITE_NAME, images },
    twitter: { card: 'summary_large_image' as const, title, description, images: ['/og.png'] },
  };
}
