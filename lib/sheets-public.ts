import { supportEmail } from './legal';

/** Marketplace install URL, once Cole sets it. Blank until the listing is live. */
export function sheetsMarketplaceUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_SHEETS_MARKETPLACE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Used when the database cannot store the address yet. */
export function waitlistMailto(email: string): string | null {
  const to = supportEmail();
  if (!to) return null;
  const subject = encodeURIComponent('Invoice Jot Sheets add-on waitlist');
  const body = encodeURIComponent(
    `Please add this address to the Invoice Jot Google Sheets add-on waitlist:\n\n${email}\n`
  );
  return `mailto:${to}?subject=${subject}&body=${body}`;
}
