'use client';

import { useEffect, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { btnPrimary } from '@/components/ui/kit';

const ZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'UTC',
];

type TextState = {
  enabled: boolean;
  configured: boolean;
  phone: string;
  customerTimezone: string;
  ownerTimezone: string;
  optedOut: boolean;
  consented: boolean;
  shopName: string;
  disclosure: string;
};

export function TextPayPanel({ invoiceId, canText = true }: { invoiceId: string; canText?: boolean }) {
  const [state, setState] = useState<TextState | null>(null);
  const [phone, setPhone] = useState('');
  const [customerTimezone, setCustomerTimezone] = useState('');
  const [ownerTimezone, setOwnerTimezone] = useState('');
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/invoices/${invoiceId}/text`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Texting is unavailable');
        return data as TextState;
      })
      .then((data) => {
        if (cancelled) return;
        setState(data);
        setPhone(data.phone || '');
        setCustomerTimezone(data.customerTimezone || '');
        setOwnerTimezone(data.ownerTimezone || '');
        setConsent(data.consented);
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Texting is unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [invoiceId]);

  async function send() {
    setSending(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/invoices/${invoiceId}/text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, consent, customerTimezone, ownerTimezone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Text was not sent');
      const lines = [data.demo ? 'Demo mode does not send texts. This is the message that would go out.' : `Text sent to ${data.to}.`];
      if (data.preview) lines.push(data.preview);
      setNotice(lines.join('\n\n'));
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Text was not sent');
    } finally {
      setSending(false);
    }
  }

  if (error && !state) return <p className="text-sm text-[var(--danger)]">{error}</p>;
  if (!state) return <p className="text-sm text-[var(--text-muted)]">Loading text-to-pay…</p>;

  return (
    <div className="mt-4 space-y-3 border-t border-[var(--border)] pt-4">
      <p className="text-sm font-semibold text-[var(--text)]">Text the pay link</p>
      {!canText && <p className="text-sm text-[var(--text-muted)]">Paid invoices are not texted.</p>}
      {!state.enabled && (
        <p className="text-sm text-[var(--text-muted)]">Text-to-pay is off until SMS_ENABLED is turned on. The pay link above still works.</p>
      )}
      {state.enabled && (
        <p className="text-sm text-[var(--text-muted)]">Overdue invoices with consent are texted on day 1, 7, 14, and 30, after 8:00am and before 8:00pm in the customer&apos;s timezone.</p>
      )}
      {state.enabled && !state.configured && (
        <p className="text-sm text-[var(--text-muted)]">SMS is on, but Twilio is not configured yet, so nothing will be sent.</p>
      )}
      {state.optedOut && (
        <p className="text-sm text-[var(--danger)]">This number opted out. They can text START to opt back in. Invoice Jot will not text them until then.</p>
      )}
      <label className="block text-xs font-medium text-[var(--text-muted)]">
        Mobile number
        <input
          className="mt-1 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="(256) 555-0100"
          inputMode="tel"
          disabled={!state.enabled || state.optedOut || !canText}
        />
      </label>
      <label className="block text-xs font-medium text-[var(--text-muted)]">
        Customer timezone
        <select
          className="mt-1 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
          value={customerTimezone}
          onChange={(event) => setCustomerTimezone(event.target.value)}
          disabled={!state.enabled || state.optedOut || !canText}
        >
          <option value="">Use your timezone</option>
          {ZONES.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
        </select>
      </label>
      <label className="block text-xs font-medium text-[var(--text-muted)]">
        Your timezone
        <select
          className="mt-1 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
          value={ownerTimezone}
          onChange={(event) => setOwnerTimezone(event.target.value)}
          disabled={!state.enabled || state.optedOut || !canText}
        >
          <option value="">America/Chicago</option>
          {ZONES.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
        </select>
      </label>
      <label className="flex items-start gap-2 text-xs leading-5 text-[var(--text-muted)]">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          disabled={!state.enabled || state.optedOut || state.consented || !canText}
        />
        <span>{state.disclosure}</span>
      </label>
      <button
        type="button"
        className={btnPrimary + ' w-full justify-center'}
        disabled={!canText || !state.enabled || state.optedOut || sending || !phone.trim() || !consent}
        onClick={() => void send()}
      >
        <MessageSquare size={16} />{sending ? 'Sending…' : 'Text pay link'}
      </button>
      {notice && <p className="whitespace-pre-wrap text-sm text-[var(--text)]">{notice}</p>}
      {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}
