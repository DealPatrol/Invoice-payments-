// Consent copy and the send/no-send gate.
// Wording adapted from DealPatrol/fpg-local-growth lib/consent.js (shop-named STOP/HELP, consent is not required to purchase).
// The strict gate follows DealPatrol/AI-Business-Workforce lib/ava/sms-consent.ts: no consent, no text.

import { normalizePhone } from './phone';

export function consentText(shopName: string): string {
  const name = shopName.trim() || 'Invoice Jot';
  return `I agree to receive invoice and payment reminder texts from ${name} at this mobile number. Message frequency varies (about 1 to 4 messages per invoice). Message and data rates may apply. Reply STOP to opt out, HELP for help. Consent is not a condition of purchase or of paying the invoice.`;
}

export const PRIVACY_BLURB =
  'We use the mobile number only to send the invoice and payment texts the customer agreed to. We do not sell the number or share opt-in data with third parties for their marketing. The message provider (Twilio) delivers the texts for us.';

/** Checkbox or form value. Anything else is no consent. Adapted from parseSmsConsent. */
export function parseSmsConsent(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value !== 'string') return false;
  return ['on', 'true', '1', 'yes'].includes(value.trim().toLowerCase());
}

export type SmsSendDecision =
  | { send: true; to: string }
  | { send: false; reason: 'disabled' | 'no_phone' | 'bad_phone' | 'no_consent' | 'opted_out' };

/**
 * A number that replied STOP is never texted, even when the owner checks the consent box again.
 * START clears that block only through the inbound handler, which sets optedIn and clears optedOut.
 */
export function decideCustomerSms(input: {
  smsEnabled: boolean;
  phone: string | null | undefined;
  consent: { optedIn: boolean; optedOut: boolean } | null;
  globallyOptedOut: boolean;
  /** Owner is attesting fresh consent on this send. Ignored when the number is opted out. */
  attestConsent?: boolean;
}): SmsSendDecision {
  if (!input.smsEnabled) return { send: false, reason: 'disabled' };
  const to = normalizePhone(input.phone);
  if (!input.phone || !String(input.phone).trim()) return { send: false, reason: 'no_phone' };
  if (!to) return { send: false, reason: 'bad_phone' };
  if (input.globallyOptedOut || input.consent?.optedOut) return { send: false, reason: 'opted_out' };
  const alreadyIn = input.consent?.optedIn === true && input.consent.optedOut !== true;
  if (!alreadyIn && input.attestConsent !== true) return { send: false, reason: 'no_consent' };
  return { send: true, to };
}

export function stopConfirm(name: string): string {
  return `${name}: You're unsubscribed and won't get more texts. Reply START to resubscribe.`;
}

export function startConfirm(name: string): string {
  return `${name}: You're subscribed to invoice and payment texts again. Reply STOP to opt out. Msg & data rates may apply.`;
}

export function helpReply(name: string, phone: string | undefined, support: string): string {
  const who = `${name}${phone ? ` ${phone}` : ''}`;
  return `${who}. Invoice and payment reminders. Msg frequency varies. Msg & data rates may apply. Reply STOP to opt out. Help: ${support}`;
}
