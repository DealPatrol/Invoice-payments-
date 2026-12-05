'use client';

import { useState, type FormEvent } from 'react';

type Result =
  | { kind: 'idle' }
  | { kind: 'saved' }
  | { kind: 'mailto'; href: string }
  | { kind: 'error'; text: string };

export function SheetsWaitlist() {
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result>({ kind: 'idle' });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setResult({ kind: 'idle' });
    try {
      const response = await fetch('/api/sheets/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, company }),
      });
      const data = await response.json();
      if (!response.ok) {
        setResult({ kind: 'error', text: data.error || 'We could not save that email.' });
      } else if (data.stored === 'mailto' && data.mailto) {
        setResult({ kind: 'mailto', href: data.mailto });
      } else {
        setResult({ kind: 'saved' });
        setEmail('');
      }
    } catch {
      setResult({ kind: 'error', text: 'We could not reach Invoice Jot. Try again in a moment.' });
    } finally {
      setPending(false);
    }
  }

  return (
    <form id="waitlist" className="card stack" onSubmit={submit}>
      <div className="eyebrow">Waitlist</div>
      <h2 style={{ fontSize: 28, margin: '6px 0 8px' }}>Get the install link</h2>
      <p className="muted" style={{ marginTop: 0 }}>Leave your email. When the free Marketplace listing is approved, we send the install link and nothing else.</p>
      <label htmlFor="waitlist-email">Email</label>
      <input
        id="waitlist-email"
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={200}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="you@shop.com"
      />
      <div className="hp" aria-hidden="true">
        <label htmlFor="company">Company</label>
        <input id="company" name="company" tabIndex={-1} autoComplete="off" value={company} onChange={(event) => setCompany(event.target.value)} />
      </div>
      <button className="btn" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Email me the install link'}</button>
      <p className="fine" role="status">
        {result.kind === 'saved' && 'You are on the list. We will email the install link when the listing is live.'}
        {result.kind === 'mailto' && (
          <>
            We could not store that on the server yet.{' '}
            <a href={result.href}>Email us this address</a> and we will add you by hand.
          </>
        )}
        {result.kind === 'error' && result.text}
      </p>
    </form>
  );
}
