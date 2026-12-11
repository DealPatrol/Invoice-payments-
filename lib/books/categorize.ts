import { type BookCategoryId } from './categories';

/**
 * Deterministic merchant rules. First match wins.
 * Phrases are matched as substrings; single tokens require a non-letter boundary
 * so "mobil" does not match "mobile".
 */
const RULES: { id: BookCategoryId; terms: string[] }[] = [
  { id: 'bank', terms: ['service fee', 'service charge', 'overdraft', 'nsf', 'atm fee', 'monthly fee', 'interest charge', 'foreign transaction', 'wire fee', 'bank fee', 'maintenance fee', 'cash advance fee'] },
  { id: 'advertising', terms: ['google ads', 'facebook ads', 'fb ads', 'meta ads', 'yelp', 'thumbtack', 'angi', 'homeadvisor', 'advertising', 'mailchimp', 'adwords'] },
  { id: 'meals', terms: ['starbucks', 'mcdonald', 'doordash', 'grubhub', 'uber eats', 'restaurant', 'cafe', 'coffee', 'chipotle', 'subway', 'dunkin', 'meal'] },
  { id: 'car', terms: ['shell', 'chevron', 'exxon', 'mobil', 'sunoco', 'valero', 'circle k', 'speedway', 'parking', 'parkwhiz', 'uber', 'lyft', 'ez pass', 'ezpass', 'autozone', "o'reilly", 'oreilly', 'jiffy lube', 'toll', 'fuel', 'gas station'] },
  { id: 'contract', terms: ['subcontractor', 'contract labor', '1099', 'contractor pay'] },
  { id: 'insurance', terms: ['geico', 'state farm', 'progressive', 'allstate', 'hiscox', 'next insurance', 'insurance'] },
  { id: 'legal', terms: ['attorney', 'lawyer', 'law office', 'legalzoom', 'cpa', 'accountant', 'bookkeep', 'h&r block', 'hrblock'] },
  { id: 'office', terms: ['staples', 'office depot', 'officemax', 'usps', 'fedex', 'ups store', 'postage'] },
  { id: 'rent', terms: ['landlord', 'public storage', 'extra space', 'cubesmart', 'wework', 'rent'] },
  { id: 'repairs', terms: ['repair', 'maintenance'] },
  { id: 'supplies', terms: ['home depot', 'lowe', 'lowes', 'harbor freight', 'menards', 'sherwin', 'grainger', 'supply'] },
  { id: 'taxes', terms: ['irs', 'eftps', 'franchise tax', 'business license', 'permit', 'dept of revenue', 'tax payment', 'secretary of state'] },
  { id: 'travel', terms: ['united air', 'delta air', 'american air', 'southwest', 'airbnb', 'marriott', 'hilton', 'hotel', 'expedia', 'airfare', 'booking.com'] },
  { id: 'utilities', terms: ['electric', 'comcast', 'xfinity', 'verizon', 'at&t', 'internet', 'waste management', 'republic services', 'pg&e', 'pge', 'duke energy', 'alabama power', 'georgia power', 'water bill', 'utility'] },
  { id: 'software', terms: ['adobe', 'microsoft', 'google workspace', 'dropbox', 'zoom', 'slack', 'github', 'quickbooks', 'freshbooks', 'intuit', 'openai', 'anthropic', 'notion', 'figma', 'canva', 'amazon web services', 'aws', 'digitalocean', 'vercel', 'apple.com/bill', 'subscription'] },
];

const TRANSFER = ['online transfer', 'transfer to', 'transfer from', 'xfer', 'payment thank you', 'autopay', 'credit card payment', 'cr card pmt', 'venmo cashout', 'to savings', 'from checking', 'from savings'];

function termHit(text: string, term: string): boolean {
  if (term.includes(' ')) return text.includes(term);
  return new RegExp(`(?:^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`, 'i').test(text);
}

export function suggestCategory(description: string, amount: number): BookCategoryId {
  const text = description.toLowerCase().replace(/\s+/g, ' ').trim();
  if (amount > 0 && /(stripe|square|shopify|paypal)\s+(payout|transfer|deposit)/.test(text)) return 'income';
  if (TRANSFER.some((term) => text.includes(term)) || termHit(text, 'transfer')) return 'transfer';
  for (const rule of RULES) {
    if (rule.terms.some((term) => termHit(text, term))) return rule.id;
  }
  if (['walmart', 'target', 'kroger', 'publix', 'netflix', 'spotify', 'amazon', 'whole foods'].some((term) => termHit(text, term))) return 'personal';
  if (amount > 0 && /refund/.test(text)) return 'personal';
  if (amount > 0) return 'income';
  return 'personal';
}

export function suggestCategories<T extends { id: string; description: string; amount: number }>(rows: T[]): { id: string; categoryId: BookCategoryId }[] {
  return rows.map((row) => ({ id: row.id, categoryId: suggestCategory(row.description, row.amount) }));
}
