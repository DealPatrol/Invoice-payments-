import { createHmac } from 'crypto';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computeTwilioSignature, validateTwilioSignature } from '@/lib/twilio/signature';

const db = vi.hoisted(() => ({
  upsert: vi.fn(),
  updateMany: vi.fn(),
  findMany: vi.fn(),
  create: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    smsSuppression: { upsert: db.upsert },
    smsConsent: { updateMany: db.updateMany, findMany: db.findMany },
    smsMessage: { create: db.create },
  },
}));

import { POST } from '@/app/api/twilio/sms/route';

const TOKEN = 'test-auth-token';
const URL = 'https://invoicejot.test/api/twilio/sms';

function sign(params: Record<string, string>, token = TOKEN, url = URL): string {
  const data = Object.keys(params).sort().reduce((acc, key) => acc + key + params[key], url);
  return createHmac('sha1', token).update(Buffer.from(data, 'utf8')).digest('base64');
}

function request(params: Record<string, string>, signature?: string) {
  return new NextRequest(URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      ...(signature ? { 'x-twilio-signature': signature } : {}),
    },
    body: new URLSearchParams(params).toString(),
  });
}

describe('Twilio inbound SMS webhook', () => {
  const previous: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ['SMS_ENABLED', 'TWILIO_AUTH_TOKEN', 'TWILIO_MESSAGING_SERVICE_SID', 'NEXTAUTH_URL']) {
      previous[key] = process.env[key];
    }
    process.env.NEXTAUTH_URL = 'https://invoicejot.test';
    db.upsert.mockReset().mockResolvedValue({});
    db.updateMany.mockReset().mockResolvedValue({ count: 1 });
    db.findMany.mockReset().mockResolvedValue([]);
    db.create.mockReset().mockResolvedValue({});
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('matches Twilio’s HMAC and rejects a bad signature', () => {
    const params = { Body: 'STOP', From: '+15555550100' };
    const signature = computeTwilioSignature(TOKEN, URL, params);
    expect(signature).toBe(sign(params));
    expect(validateTwilioSignature({ authToken: TOKEN, signature, urls: [URL], params })).toBe(true);
    expect(validateTwilioSignature({ authToken: TOKEN, signature: 'nope', urls: [URL], params })).toBe(false);
    expect(validateTwilioSignature({ authToken: '', signature, urls: [URL], params })).toBe(false);
  });

  it('does nothing when SMS is off, so missing Twilio credentials are safe', async () => {
    delete process.env.SMS_ENABLED;
    delete process.env.TWILIO_AUTH_TOKEN;
    const response = await POST(request({ Body: 'STOP', From: '+15555550100' }));
    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain('<Message>');
    expect(db.upsert).not.toHaveBeenCalled();
    expect(db.create).not.toHaveBeenCalled();
  });

  it('refuses an unsigned or badly signed webhook once SMS is on', async () => {
    process.env.SMS_ENABLED = 'true';
    delete process.env.TWILIO_AUTH_TOKEN;
    const missing = await POST(request({ Body: 'STOP', From: '+15555550100' }, 'anything'));
    expect(missing.status).toBe(503);
    expect(db.upsert).not.toHaveBeenCalled();

    process.env.TWILIO_AUTH_TOKEN = TOKEN;
    const params = { Body: 'STOP', From: '+15555550100', To: '+15555550999' };
    const bad = await POST(request(params, sign(params, 'other-token')));
    expect(bad.status).toBe(403);
    expect(db.upsert).not.toHaveBeenCalled();
  });

  it('records STOP and replies, and stays silent when a messaging service handles keywords', async () => {
    process.env.SMS_ENABLED = 'true';
    process.env.TWILIO_AUTH_TOKEN = TOKEN;
    delete process.env.TWILIO_MESSAGING_SERVICE_SID;
    const params = { Body: 'STOP', From: '+15555550100', To: '+15555550999' };
    const response = await POST(request(params, sign(params)));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/xml');
    const xml = await response.text();
    expect(xml).toContain('unsubscribed');
    expect(xml).toContain('Reply START');
    expect(db.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { phone: '+15555550100' },
      create: expect.objectContaining({ phone: '+15555550100', reason: 'stop' }),
    }));
    expect(db.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { phone: '+15555550100' },
      data: expect.objectContaining({ optedOut: true, optedIn: false }),
    }));

    process.env.TWILIO_MESSAGING_SERVICE_SID = 'MGxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
    db.upsert.mockClear();
    const quiet = await POST(request(params, sign(params)));
    expect(await quiet.text()).not.toContain('<Message>');
    expect(db.upsert).toHaveBeenCalled();
  });
});
