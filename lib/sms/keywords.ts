// Keyword lists adapted from DealPatrol/fpg-local-growth lib/sms.js.
// Carrier opt-out keywords, plus START/UNSTOP/YES to resubscribe and HELP/INFO.

export const STOP_WORDS = ['stop', 'stopall', 'unsubscribe', 'cancel', 'end', 'quit', 'revoke', 'optout'];
export const START_WORDS = ['start', 'unstop', 'yes'];
export const HELP_WORDS = ['help', 'info'];

export type InboundKeyword = 'stop' | 'start' | 'help' | 'other';

/** Collapse punctuation and case the way the donor inbound handler does, then match the whole message. */
export function classifyInbound(text: string | null | undefined): InboundKeyword {
  const word = String(text || '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if (STOP_WORDS.includes(word)) return 'stop';
  if (START_WORDS.includes(word)) return 'start';
  if (HELP_WORDS.includes(word)) return 'help';
  return 'other';
}
