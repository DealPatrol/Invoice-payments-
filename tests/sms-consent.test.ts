import { afterEach, describe, expect, it, vi } from 'vitest';
import { decideCustomerSms, parseSmsConsent, stopConfirm } from '@/lib/sms/consent';
import { deliver } from '@/lib/sms/deliver';
import { handleInboundSms, type InboundStore } from '@/lib/sms/inbound';
import { classifyInbound } from '@/lib/sms/keywords';
import { normalizePhone } from '@/lib/sms/phone';
import { payLinkDecision } from '@/lib/sms/text-pay';

const PHONE = '+15555550100';

function memory() {
  const suppressed = new Set<string>();
  const consents = new Map<string, { optedIn: boolean; optedOut: boolean }>();
  const logs: Array<{ kind: string; reason: string }> = [];
  const store: InboundStore = {
    suppress: async (phone) => { suppressed.add(phone); },
    clearSuppression: async (phone) => { suppressed.delete(phone); },
    optOutConsents: async (phone) => { consents.set(phone, { optedIn: false, optedOut: true }); },
    optInConsents: async (phone) => {
      if (!consents.has(phone)) return 0;
      consents.set(phone, { optedIn: true, optedOut: false });
      return 1;
    },
    shopLabel: async () => ({ name: 'Rivera Plumbing', phone: '555-0100' }),
    log: async (row) => { logs.push({ kind: row.kind, reason: row.reason }); },
  };
  return { suppressed, consents, logs, store };
}

describe('SMS consent and opt-out', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('treats a missing or unchecked consent as no consent', () => {
    expect(parseSmsConsent(undefined)).toBe(false);
    expect(parseSmsConsent(false)).toBe(false);
    expect(parseSmsConsent('no')).toBe(false);
    expect(parseSmsConsent('on')).toBe(true);
    expect(parseSmsConsent(true)).toBe(true);
  });

  it('normalizes US numbers and rejects everything else', () => {
    expect(normalizePhone('(256) 555-0100')).toBe('+12565550100');
    expect(normalizePhone('+1 256-555-0100')).toBe('+12565550100');
    expect(normalizePhone('+447700900123')).toBeNull();
  });

  it('does not text without consent, and a later checkbox cannot override STOP', () => {
    expect(decideCustomerSms({
      smsEnabled: true,
      phone: PHONE,
      consent: null,
      globallyOptedOut: false,
    })).toEqual({ send: false, reason: 'no_consent' });

    expect(decideCustomerSms({
      smsEnabled: true,
      phone: PHONE,
      consent: { optedIn: true, optedOut: false },
      globallyOptedOut: false,
    })).toEqual({ send: true, to: PHONE });

    expect(decideCustomerSms({
      smsEnabled: true,
      phone: PHONE,
      consent: { optedIn: true, optedOut: true },
      globallyOptedOut: false,
      attestConsent: true,
    })).toEqual({ send: false, reason: 'opted_out' });

    expect(decideCustomerSms({
      smsEnabled: true,
      phone: PHONE,
      consent: { optedIn: true, optedOut: false },
      globallyOptedOut: true,
      attestConsent: true,
    })).toEqual({ send: false, reason: 'opted_out' });
  });

  it('records STOP immediately, ignores a non-keyword, and lets START restore an existing opt-in', async () => {
    const box = memory();
    box.consents.set(PHONE, { optedIn: true, optedOut: false });

    const stop = await handleInboundSms({
      from: PHONE,
      body: 'Stop!',
      messagingServiceReplies: false,
      supportEmail: 'support@invoicejot.com',
      store: box.store,
    });
    expect(classifyInbound('Stop!')).toBe('stop');
    expect(stop.reply).toBe(stopConfirm('Rivera Plumbing'));
    expect(box.suppressed.has(PHONE)).toBe(true);
    expect(box.consents.get(PHONE)).toEqual({ optedIn: false, optedOut: true });
    expect(decideCustomerSms({
      smsEnabled: true,
      phone: PHONE,
      consent: box.consents.get(PHONE) ?? null,
      globallyOptedOut: box.suppressed.has(PHONE),
      attestConsent: true,
    }).send).toBe(false);

    const other = await handleInboundSms({
      from: PHONE,
      body: 'please stop',
      messagingServiceReplies: false,
      supportEmail: 'support@invoicejot.com',
      store: box.store,
    });
    expect(other.keyword).toBe('other');
    expect(other.reply).toBeNull();

    const start = await handleInboundSms({
      from: PHONE,
      body: 'START',
      messagingServiceReplies: false,
      supportEmail: 'support@invoicejot.com',
      store: box.store,
    });
    expect(start.keyword).toBe('start');
    expect(box.suppressed.has(PHONE)).toBe(false);
    expect(box.consents.get(PHONE)).toEqual({ optedIn: true, optedOut: false });
    expect(decideCustomerSms({
      smsEnabled: true,
      phone: PHONE,
      consent: box.consents.get(PHONE) ?? null,
      globallyOptedOut: false,
    })).toEqual({ send: true, to: PHONE });
  });

  it('answers HELP without changing consent, and stays quiet when a messaging service replies itself', async () => {
    const box = memory();
    box.consents.set(PHONE, { optedIn: true, optedOut: false });
    const help = await handleInboundSms({
      from: '(555) 555-0100',
      body: 'HELP',
      messagingServiceReplies: false,
      supportEmail: 'support@invoicejot.com',
      store: box.store,
    });
    expect(help.phone).toBe(PHONE);
    expect(help.reply).toMatch(/Reply STOP to opt out/);
    expect(help.reply).toMatch(/support@invoicejot.com/);
    expect(box.consents.get(PHONE)).toEqual({ optedIn: true, optedOut: false });

    const quiet = await handleInboundSms({
      from: PHONE,
      body: 'STOP',
      messagingServiceReplies: true,
      supportEmail: 'support@invoicejot.com',
      store: box.store,
    });
    expect(quiet.reply).toBeNull();
    expect(box.suppressed.has(PHONE)).toBe(true);
  });

  it('refuses the pay-link text when the flag is off or the number opted out', () => {
    const base = {
      phone: PHONE,
      consent: { optedIn: true, optedOut: false },
      globallyOptedOut: false,
      attestConsent: false,
      shopName: 'Rivera Plumbing',
      invoiceNumber: 'INV-9',
      currency: 'USD',
      total: 40,
      lateFeePercent: 0,
      payUrl: 'https://invoicejot.test/pay/tok',
    };
    expect(payLinkDecision({ ...base, smsEnabled: false }).ok).toBe(false);
    const blocked = payLinkDecision({ ...base, smsEnabled: true, globallyOptedOut: true, attestConsent: true });
    expect(blocked).toEqual({ ok: false, reason: 'opted_out' });
    const ready = payLinkDecision({ ...base, smsEnabled: true });
    expect(ready.ok).toBe(true);
    if (ready.ok) {
      expect(ready.body).toContain('https://invoicejot.test/pay/tok');
      expect(ready.body).toMatch(/Reply STOP to opt out/);
      expect(ready.to).toBe(PHONE);
    }
  });

  it('does not call Twilio unless SMS is enabled and credentials exist', async () => {
    const fetchImpl = vi.fn();
    const creds = {
      TWILIO_ACCOUNT_SID: 'AC123',
      TWILIO_AUTH_TOKEN: 'token',
      TWILIO_FROM_NUMBER: '+15555550199',
    };
    const off = await deliver({ to: PHONE, body: 'Pay here' }, { ...creds, SMS_ENABLED: '' }, fetchImpl);
    expect(off.status).toBe('disabled');
    const missing = await deliver({ to: PHONE, body: 'Pay here' }, { SMS_ENABLED: 'true' }, fetchImpl);
    expect(missing.status).toBe('unconfigured');
    expect(fetchImpl).not.toHaveBeenCalled();

    fetchImpl.mockResolvedValue({ ok: true, json: async () => ({ sid: 'SM123' }) });
    const sent = await deliver({ to: PHONE, body: 'Pay here' }, { ...creds, SMS_ENABLED: 'true' }, fetchImpl as unknown as typeof fetch);
    expect(sent).toEqual({ status: 'sent', sid: 'SM123' });
    expect(fetchImpl).toHaveBeenCalledOnce();
    const init = fetchImpl.mock.calls[0][1] as RequestInit;
    expect(String(init.body)).toContain('To=%2B15555550100');
    expect(String(init.body)).not.toContain('token');
  });
});
