/** What a logged-out visitor may do before an account exists. Download and print are never blocked. */

export const GUEST_SAVED_INVOICE_CAP = 1;

export type GuestAction = 'download' | 'save-new' | 'send' | 'cloud';
export type GuestBlock = 'another' | 'send' | 'cloud';

export function guestInvoiceBlock(input: {
  signedIn: boolean;
  /** False when this environment has no accounts (local / demo with no database session to join). */
  accountsAvailable: boolean;
  savedInvoiceCount: number;
  action: GuestAction;
}): GuestBlock | null {
  if (input.action === 'download') return null;
  if (!input.accountsAvailable || input.signedIn) return null;
  if (input.action === 'send') return 'send';
  if (input.action === 'cloud') return 'cloud';
  if (input.savedInvoiceCount >= GUEST_SAVED_INVOICE_CAP) return 'another';
  return null;
}

export function guestSignupHref(callbackPath: string): string {
  return `/login?signup=1&callbackUrl=${encodeURIComponent(callbackPath)}`;
}
