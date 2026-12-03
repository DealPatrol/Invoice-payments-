'use client';

import { useEffect, useState } from 'react';
import { btnGhost, btnPrimary } from '@/components/ui/kit';

type Active = { active: true; lastFour: string; createdAt: string } | { active: false };

export function SheetsLink() {
  const [active, setActive] = useState<Active | null>(null);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/sheets/link')
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load the link key.');
        return data as Active;
      })
      .then((data) => { if (!cancelled) setActive(data.active ? data : { active: false }); })
      .catch((err: unknown) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the link key.'); });
    return () => { cancelled = true; };
  }, []);

  async function createKey() {
    setPending(true);
    setError('');
    setCopied(false);
    setConfirmRevoke(false);
    try {
      const response = await fetch('/api/sheets/link', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not create a link key.');
      setToken(data.token);
      setActive({ active: true, lastFour: data.lastFour, createdAt: data.createdAt });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create a link key.');
    } finally {
      setPending(false);
    }
  }

  async function revoke() {
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/sheets/link', { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not revoke the link key.');
      setToken('');
      setActive({ active: false });
      setConfirmRevoke(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke the link key.');
    } finally {
      setPending(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
    } catch {
      setCopied(false);
      setError('Select the key and copy it by hand.');
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--text-muted)]">
        Paste this key into the Invoice Jot sidebar in Sheets if you want a pay link on the invoice. It can create invoices in your account. It cannot see your card, change your plan, or open the rest of your Drive.
      </p>
      {active?.active && !token && (
        <p className="text-sm text-[var(--text)]">A key is active, ending in <span className="font-mono">{active.lastFour}</span>. The full key was shown once.</p>
      )}
      {token && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[var(--text)]">Copy this key now. It will not be shown again.</p>
          <input readOnly value={token} aria-label="Invoice Jot link key" className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-high)] px-3 py-2 font-mono text-xs text-[var(--text)]" onFocus={(event) => event.target.select()} />
          <button type="button" className={btnGhost} onClick={copy}>{copied ? 'Copied' : 'Copy key'}</button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} disabled={pending} onClick={createKey}>
          {active?.active ? 'Create a new key' : 'Create link key'}
        </button>
        {active?.active && !confirmRevoke && (
          <button type="button" className={btnGhost} disabled={pending} onClick={() => setConfirmRevoke(true)}>Revoke key</button>
        )}
        {confirmRevoke && (
          <button type="button" className={btnGhost} disabled={pending} onClick={revoke}>Revoke now</button>
        )}
      </div>
      {error && <p className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}
