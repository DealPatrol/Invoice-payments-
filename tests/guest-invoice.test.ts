import { describe, expect, it } from 'vitest';
import { guestInvoiceBlock, guestSignupHref } from '@/lib/guest-invoice';

const guest = { signedIn: false, accountsAvailable: true, savedInvoiceCount: 0 };

describe('guest invoice gate', () => {
  it('lets a logged-out visitor download or print, and save the first invoice', () => {
    expect(guestInvoiceBlock({ ...guest, action: 'download' })).toBeNull();
    expect(guestInvoiceBlock({ ...guest, action: 'save-new' })).toBeNull();
  });

  it('asks for an account to email, save to the cloud, or keep another invoice', () => {
    expect(guestInvoiceBlock({ ...guest, action: 'send' })).toBe('send');
    expect(guestInvoiceBlock({ ...guest, action: 'cloud' })).toBe('cloud');
    expect(guestInvoiceBlock({ ...guest, savedInvoiceCount: 1, action: 'save-new' })).toBe('another');
    expect(guestInvoiceBlock({ ...guest, savedInvoiceCount: 1, action: 'download' })).toBeNull();
  });

  it('does not block someone who is signed in, or a device with no accounts', () => {
    expect(guestInvoiceBlock({ ...guest, signedIn: true, savedInvoiceCount: 4, action: 'save-new' })).toBeNull();
    expect(guestInvoiceBlock({ ...guest, accountsAvailable: false, savedInvoiceCount: 4, action: 'send' })).toBeNull();
    expect(guestSignupHref('/free-invoice-generator')).toBe('/login?signup=1&callbackUrl=%2Ffree-invoice-generator');
  });
});
