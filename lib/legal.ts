/**
 * Contact shown on /support, /privacy and /terms.
 * NEXT_PUBLIC_SUPPORT_EMAIL overrides the fallback when it is set (for example in Vercel).
 * The fallback is not confirmed as a monitored mailbox in this repository.
 */
export const DEFAULT_SUPPORT_EMAIL = 'support@invoicejot.com';

export function supportEmail(): string {
  const v = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
  return v || DEFAULT_SUPPORT_EMAIL;
}

export const LEGAL_UPDATED = 'December 10, 2026';
