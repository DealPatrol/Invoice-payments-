// Outbound SMS adapted from DealPatrol/fpg-local-growth lib/sms.js.
// Nothing is sent unless SMS_ENABLED is on and Twilio credentials are present.
// Missing credentials return a result; they do not throw, so the app still runs without Twilio.

export type DeliverResult =
  | { status: 'sent'; sid: string }
  | { status: 'disabled'; reason: string }
  | { status: 'unconfigured'; reason: string }
  | { status: 'error'; reason: string };

type Env = Record<string, string | undefined>;

export function smsEnabled(env: Env = process.env): boolean {
  const value = (env.SMS_ENABLED ?? '').trim().toLowerCase();
  return value === 'true' || value === '1';
}

export function smsConfigured(env: Env = process.env): boolean {
  return Boolean(
    env.TWILIO_ACCOUNT_SID?.trim() &&
      env.TWILIO_AUTH_TOKEN?.trim() &&
      (env.TWILIO_FROM_NUMBER?.trim() || env.TWILIO_MESSAGING_SERVICE_SID?.trim()),
  );
}

export async function deliver(
  input: { to: string; body: string },
  env: Env = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<DeliverResult> {
  if (!smsEnabled(env)) return { status: 'disabled', reason: 'SMS_ENABLED is off' };
  const sid = env.TWILIO_ACCOUNT_SID?.trim();
  const token = env.TWILIO_AUTH_TOKEN?.trim();
  const from = env.TWILIO_FROM_NUMBER?.trim();
  const messagingServiceSid = env.TWILIO_MESSAGING_SERVICE_SID?.trim();
  if (!sid || !token || (!from && !messagingServiceSid)) {
    return { status: 'unconfigured', reason: 'Twilio credentials missing' };
  }
  const params = new URLSearchParams({ To: input.to, Body: input.body.slice(0, 1600) });
  if (messagingServiceSid) params.set('MessagingServiceSid', messagingServiceSid);
  else params.set('From', from as string);
  try {
    const response = await fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    const json = (await response.json().catch(() => ({}))) as { sid?: string; message?: string };
    if (!response.ok) return { status: 'error', reason: json.message || `HTTP ${response.status}` };
    return { status: 'sent', sid: json.sid || '' };
  } catch (error) {
    return { status: 'error', reason: error instanceof Error ? error.message : 'SMS send failed' };
  }
}
