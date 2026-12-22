'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { estimateQuarterlyTax, FILING_STATUSES, type FilingStatus } from '@/lib/tax/estimated';
import { daysUntil, ESTIMATED_TAX_DEADLINES, formatDeadlineDate, nextDeadline, upcomingDeadlines } from '@/lib/tax/deadlines';
import { US_STATES } from '@/lib/tax/states';

const STORAGE_KEY = 'invoicejot.tax-reminders.v1';

interface SavedReminders {
  savedIds: string[];
}

function money(value: number): string {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function loadSaved(): SavedReminders {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { savedIds: upcomingDeadlines().map((item) => item.id) };
    const parsed = JSON.parse(raw) as SavedReminders;
    return { savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [] };
  } catch {
    return { savedIds: upcomingDeadlines().map((item) => item.id) };
  }
}

export function EstimatedTaxCalculator() {
  const [income, setIncome] = useState('60000');
  const [filingStatus, setFilingStatus] = useState<FilingStatus>('single');
  const [state, setState] = useState('TX');
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState<{ emailConfigured: boolean; signedIn: boolean; optedIn: boolean; note: string } | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- localStorage is not available during SSR */
    setSavedIds(loadSaved().savedIds);
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    fetch('/api/tax-reminders/status')
      .then((res) => res.json())
      .then((data) => setEmail(data))
      .catch(() => setEmail({ emailConfigured: false, signedIn: false, optedIn: false, note: 'Browser reminders still work.' }));
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ savedIds }));
  }, [ready, savedIds]);

  const result = useMemo(() => estimateQuarterlyTax({
    netSelfEmploymentIncome: Number(income.replace(/[^0-9.]/g, '')) || 0,
    filingStatus,
    state,
  }), [income, filingStatus, state]);

  const next = nextDeadline();
  const reminderRows = ESTIMATED_TAX_DEADLINES.filter((item) => savedIds.includes(item.id) || daysUntil(item.dueDate) >= 0);

  async function toggleEmail(enabled: boolean) {
    setEmailBusy(true);
    try {
      const res = await fetch('/api/tax-reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save');
      setEmail((current) => current ? { ...current, optedIn: Boolean(data.optedIn) } : current);
    } catch {
      /* Keep the previous opt-in state. */
    } finally {
      setEmailBusy(false);
    }
  }

  return (
    <div className="books">
      <div className="card">
        <h2 style={{ fontSize: 28, marginTop: 0 }}>Estimate a quarterly payment</h2>
        <label>
          Net self-employment income for the year
          <input inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} aria-label="Net self-employment income" />
        </label>
        <label>
          Filing status
          <select value={filingStatus} onChange={(e) => setFilingStatus(e.target.value as FilingStatus)} aria-label="Filing status">
            {FILING_STATUSES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label>
          State
          <select value={state} onChange={(e) => setState(e.target.value)} aria-label="State">
            {US_STATES.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </label>
        <p className="answer" aria-live="polite">
          <b>Estimated quarterly payment: {money(result.quarterlyPayment)}</b>
          <br />
          Suggested set-aside: {result.setAsidePercent}% of net self-employment income
          <br />
          <span className="muted">
            Self-employment tax {money(result.selfEmploymentTax)} · federal income tax {money(result.federalIncomeTax)} · simplified state tax {money(result.stateIncomeTax)} · annual total {money(result.annualTax)}
          </span>
        </p>
        <p className="fine">These figures are estimates, not tax advice. They use 2026 federal figures, a simplified state rate, the standard deduction, and no credits, withholding, or other income. {result.stateNote} Confirm amounts with the current IRS Form 1040-ES or a tax professional.</p>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2 style={{ fontSize: 28, marginTop: 0 }}>Deadline reminders</h2>
        {next ? (
          <p className="answer" aria-live="polite">
            <b>{daysUntil(next.dueDate)} day{daysUntil(next.dueDate) === 1 ? '' : 's'}</b> until the next deadline: {next.label} on {formatDeadlineDate(next.dueDate)}.
          </p>
        ) : (
          <p>No remaining 2026–2027 estimated-tax deadlines are on this list.</p>
        )}
        <p className="fine">This reminder list is stored in this browser. No account is required.</p>
        <ul style={{ listStyle: 'none', padding: 0, margin: '12px 0' }}>
          {reminderRows.map((item) => {
            const days = daysUntil(item.dueDate);
            const saved = savedIds.includes(item.id);
            return (
              <li key={item.id} style={{ borderBottom: '1px solid var(--rule)', padding: '10px 0' }}>
                <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <input
                    type="checkbox"
                    checked={saved}
                    onChange={(e) => setSavedIds((current) => e.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))}
                  />
                  <span>
                    {item.label}: {formatDeadlineDate(item.dueDate)}
                    <small style={{ display: 'block' }}>{days >= 0 ? `${days} day${days === 1 ? '' : 's'} left` : 'Date passed'} · {item.period}</small>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {email?.emailConfigured ? (
          <div className="guest-note">
            <p>{email.note}</p>
            {email.signedIn ? (
              <label className="fine" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={email.optedIn}
                  disabled={emailBusy}
                  onChange={(e) => toggleEmail(e.target.checked)}
                />
                Email me a week before each deadline
              </label>
            ) : (
              <p><Link href="/login?callbackUrl=/quarterly-estimated-tax-calculator">Sign in</Link> to opt in. The box stays off until you turn it on.</p>
            )}
          </div>
        ) : (
          <p className="fine">Email reminders are not active. Keep this page for the browser reminder list.</p>
        )}
      </div>
    </div>
  );
}
