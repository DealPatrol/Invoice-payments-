import { amountDue } from './amount-due';
import { consentText, decideCustomerSms, type SmsSendDecision } from './consent';
import { payLinkText, formatMoney } from './messages';

export function payLinkDecision(input: {
  smsEnabled: boolean;
  phone: string | null | undefined;
  consent: { optedIn: boolean; optedOut: boolean } | null;
  globallyOptedOut: boolean;
  attestConsent: boolean;
  shopName: string;
  invoiceNumber: string;
  currency: string;
  total: number;
  lateFeePercent: number;
  overdue?: boolean;
  payUrl: string;
}): { ok: true; to: string; body: string; disclosure: string } | { ok: false; reason: Exclude<SmsSendDecision, { send: true }>['reason'] } {
  const decision = decideCustomerSms({
    smsEnabled: input.smsEnabled,
    phone: input.phone,
    consent: input.consent,
    globallyOptedOut: input.globallyOptedOut,
    attestConsent: input.attestConsent,
  });
  if (!decision.send) return { ok: false, reason: decision.reason };
  const disclosure = consentText(input.shopName);
  const body = payLinkText({
    shopName: input.shopName,
    invoiceNumber: input.invoiceNumber,
    amount: formatMoney(input.currency, amountDue(input.total, input.lateFeePercent, Boolean(input.overdue))),
    payUrl: input.payUrl,
  });
  return { ok: true, to: decision.to, body, disclosure };
}
