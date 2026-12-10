// Inbound STOP / HELP / START. Recording rules adapted from DealPatrol/fpg-local-growth lib/textback.js.
// STOP opts the number out immediately for every shop. START lifts that opt-out on existing consent rows.
// HELP does not change consent. A Messaging Service with Advanced Opt-Out replies itself, so we stay silent then.

import { helpReply, startConfirm, stopConfirm } from './consent';
import { classifyInbound, type InboundKeyword } from './keywords';
import { normalizePhone } from './phone';

export type InboundStore = {
  suppress(phone: string): Promise<void>;
  clearSuppression(phone: string): Promise<void>;
  optOutConsents(phone: string): Promise<void>;
  /** Returns how many consent rows were opted back in. */
  optInConsents(phone: string): Promise<number>;
  shopLabel(phone: string): Promise<{ name: string; phone?: string | null } | null>;
  log(row: { phone: string; body: string; kind: string; status: string; reason: string }): Promise<void>;
};

export type InboundResult = {
  keyword: InboundKeyword;
  phone: string | null;
  reply: string | null;
};

export async function handleInboundSms(input: {
  from: string;
  body: string;
  messagingServiceReplies: boolean;
  supportEmail: string;
  store: InboundStore;
}): Promise<InboundResult> {
  const phone = normalizePhone(input.from) || (input.from.trim().startsWith('+') ? input.from.trim() : null);
  const keyword = classifyInbound(input.body);
  if (!phone) {
    await input.store.log({ phone: input.from || 'unknown', body: input.body, kind: 'inbound', status: 'ignored', reason: 'unrecognized phone' });
    return { keyword, phone: null, reply: null };
  }

  const shop = await input.store.shopLabel(phone);
  const name = shop?.name || 'Invoice Jot';
  let reply: string | null = null;
  let kind = 'inbound';
  let reason = 'Message logged';

  if (keyword === 'stop') {
    await input.store.suppress(phone);
    await input.store.optOutConsents(phone);
    reply = stopConfirm(name);
    kind = 'stop';
    reason = 'STOP recorded. Number opted out of all future texts.';
  } else if (keyword === 'start') {
    await input.store.clearSuppression(phone);
    const restored = await input.store.optInConsents(phone);
    reply = startConfirm(name);
    kind = 'start';
    reason = restored > 0
      ? 'START recorded. Opt-out lifted.'
      : 'START recorded. Opt-out lifted. A new opt-in is still required before the next invoice text.';
  } else if (keyword === 'help') {
    reply = helpReply(name, shop?.phone || undefined, input.supportEmail);
    kind = 'help';
    reason = 'HELP reply';
  }

  await input.store.log({ phone, body: input.body, kind, status: 'recorded', reason });

  if (input.messagingServiceReplies) reply = null;
  return { keyword, phone, reply };
}
