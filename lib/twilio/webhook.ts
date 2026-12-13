// Request parsing and TwiML adapted from DealPatrol/fpg-local-growth lib/twilio-webhook.js
// and DealPatrol/AI-Business-Workforce lib/twilio/route-helpers.ts + missed-call.ts.
// Signature checks use lib/twilio/signature.ts. There is no shared-secret fallback:
// a webhook without TWILIO_AUTH_TOKEN is refused.

import { validateTwilioSignature } from './signature';

export type TwilioRequest = {
  urls: string[];
  signature: string;
  params: Record<string, string>;
};

type HeaderSource = { get(name: string): string | null };

export function parseTwilioForm(rawBody: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(rawBody)) params[key] = value;
  return params;
}

/** Public URLs Twilio may have signed: the request URL, the forwarded host, and the configured app origin. */
export function requestUrlCandidates(requestUrl: string, headers: HeaderSource, publicOrigin?: string): string[] {
  const candidates = [requestUrl];
  try {
    const parsed = new URL(requestUrl);
    const host = headers.get('x-forwarded-host') || headers.get('host');
    const proto = (headers.get('x-forwarded-proto') || 'https').split(',')[0].trim();
    if (host) candidates.push(`${proto}://${host.split(',')[0].trim()}${parsed.pathname}${parsed.search}`);
    if (publicOrigin) candidates.push(`${publicOrigin.replace(/\/$/, '')}${parsed.pathname}${parsed.search}`);
  } catch {
    // Keep the raw URL only.
  }
  return Array.from(new Set(candidates.filter(Boolean)));
}

export async function readTwilioRequest(req: Request, publicOrigin?: string): Promise<TwilioRequest> {
  const rawBody = await req.text();
  return {
    urls: requestUrlCandidates(req.url, req.headers, publicOrigin),
    signature: req.headers.get('x-twilio-signature') || '',
    params: parseTwilioForm(rawBody),
  };
}

export function emptyTwiml(): string {
  return '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
}

export function escXml(value: string): string {
  return String(value).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c] as string));
}

export function twimlMessage(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escXml(body)}</Message></Response>`;
}

export function authorizeTwilio(
  req: TwilioRequest,
  env: { TWILIO_AUTH_TOKEN?: string },
): { ok: true } | { ok: false; status: number; body: string } {
  const authToken = (env.TWILIO_AUTH_TOKEN || '').trim();
  if (!authToken) return { ok: false, status: 503, body: emptyTwiml() };
  const valid = validateTwilioSignature({
    authToken,
    signature: req.signature,
    urls: req.urls,
    params: req.params,
  });
  if (!valid) return { ok: false, status: 403, body: emptyTwiml() };
  return { ok: true };
}
