'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Play, Receipt, Square, Trash2 } from 'lucide-react';
import { btnGhost, btnPrimary, Panel } from '@/components/ui/kit';
import { formatHours, type TimeExpenseList } from '@/lib/time-expenses-math';
import { ProUpsell, usePlan } from './ProGate';
import { money } from './ui';

const input = 'w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]';
const RATE_KEY = 'ij.hourlyRate';
const TIMER_KEY = (jobId: string) => `ij.timer.${jobId}`;
const TAX_KEY = 'ij.taxPercent';

/** Time clock, expense log and "bill unbilled" for one job (Pro). */
export function JobTimeExpenses({ jobId, currency, onBilled }: { jobId: string; currency: string; onBilled?: () => void }) {
  const { plan, pro } = usePlan();
  const [data, setData] = useState<TimeExpenseList | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ text: string; href?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [timerStart, setTimerStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [time, setTime] = useState({ description: '', hours: '', minutes: '', hourlyRate: '' });
  const [expense, setExpense] = useState({ description: '', amount: '', markupPercent: '15', billable: true });
  const [taxPercent, setTaxPercent] = useState('');

  const load = useCallback(async () => {
    const response = await fetch(`/api/jobs/${jobId}/time-expenses`);
    const body = await response.json();
    if (!response.ok) setError(typeof body.error === 'string' ? body.error : 'Could not load time and expenses');
    else setData(body);
  }, [jobId]);

  useEffect(() => {
    let live = true;
    fetch(`/api/jobs/${jobId}/time-expenses`)
      .then(async (response) => {
        const body = await response.json();
        if (!live) return;
        if (!response.ok) setError(typeof body.error === 'string' ? body.error : 'Could not load time and expenses');
        else setData(body);
        const savedRate = window.localStorage.getItem(RATE_KEY);
        if (savedRate) setTime((t) => ({ ...t, hourlyRate: savedRate }));
        const savedTax = window.localStorage.getItem(TAX_KEY);
        if (savedTax) setTaxPercent(savedTax);
        const savedTimer = window.localStorage.getItem(TIMER_KEY(jobId));
        if (savedTimer) { setTimerStart(Number(savedTimer)); setNow(Date.now()); }
      })
      .catch(() => { if (live) setError('Could not load time and expenses'); });
    return () => { live = false; };
  }, [jobId]);

  useEffect(() => {
    if (!timerStart) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timerStart]);

  async function post(url: string, payload: unknown): Promise<Record<string, unknown> | null> {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) {
        setError(typeof body.error === 'string' ? body.error : 'Check the fields and try again');
        return null;
      }
      return body;
    } finally {
      setBusy(false);
    }
  }

  async function saveTime(minutes: number, description: string): Promise<boolean> {
    const rate = Number(time.hourlyRate);
    window.localStorage.setItem(RATE_KEY, time.hourlyRate);
    const ok = await post(`/api/jobs/${jobId}/time-expenses`, { kind: 'time', description, minutes, hourlyRate: rate });
    if (!ok) return false;
    setTime((t) => ({ ...t, description: '', hours: '', minutes: '' }));
    await load();
    return true;
  }

  function toggleTimer() {
    if (timerStart) {
      const minutes = Math.max(1, Math.round((Date.now() - timerStart) / 60000));
      // The timer keeps running until the time is saved, so a failed save never loses the hours.
      void saveTime(minutes, time.description || 'On site').then((saved) => {
        if (!saved) return;
        window.localStorage.removeItem(TIMER_KEY(jobId));
        setTimerStart(null);
      });
    } else {
      const start = Date.now();
      window.localStorage.setItem(TIMER_KEY(jobId), String(start));
      setTimerStart(start);
      setNow(start);
    }
  }

  async function saveExpense() {
    const ok = await post(`/api/jobs/${jobId}/time-expenses`, { kind: 'expense', ...expense, amount: Number(expense.amount), markupPercent: Number(expense.markupPercent || 0) });
    if (ok) {
      setExpense((e) => ({ ...e, description: '', amount: '' }));
      await load();
    }
  }

  async function remove(kind: 'time' | 'expense', id: string) {
    const response = await fetch(`/api/jobs/${jobId}/time-expenses/${id}?kind=${kind}`, { method: 'DELETE' });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setError(typeof body.error === 'string' ? body.error : 'Could not delete');
    }
    await load();
  }

  async function bill() {
    const percent = Number(taxPercent || 0);
    window.localStorage.setItem(TAX_KEY, taxPercent);
    const body = await post(`/api/jobs/${jobId}/bill`, { dueInDays: 14, taxRate: Number.isFinite(percent) ? percent / 100 : 0 });
    const invoice = body?.invoice as { id: string; invoiceNumber: string } | undefined;
    if (invoice) {
      setNotice({ text: `Draft ${invoice.invoiceNumber} is ready. Review it and send the pay link.`, href: `/invoices/${invoice.id}` });
      await load();
      onBilled?.();
    }
  }

  if (!pro) return <Panel title="Time & expenses"><ProUpsell feature="timeExpenses" plan={plan} /></Panel>;

  const elapsed = timerStart ? Math.floor((now - timerStart) / 1000) : 0;
  const clock = `${Math.floor(elapsed / 3600)}:${String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const summary = data?.summary;

  return (
    <Panel
      title="Time & expenses"
      actions={summary && summary.unbilledTotal > 0 ? (
        <span className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-xs text-slate-500">
            Tax
            <input type="number" min="0" max="50" step="0.01" inputMode="decimal" value={taxPercent} placeholder="0"
              onChange={(e) => setTaxPercent(e.target.value)} className="w-16 rounded-md border border-slate-300 px-2 py-1 text-sm" aria-label="Tax percent" />
            %
          </label>
          <button type="button" disabled={busy} onClick={bill} className={btnPrimary}>Bill {money(currency, summary.unbilledTotal)}</button>
        </span>
      ) : undefined}
    >
      {summary && (
        <p className="mb-4 text-sm text-[var(--text-muted)]">
          Unbilled: {formatHours(summary.unbilledMinutes)} of labor ({money(currency, summary.unbilledTime)}) and {money(currency, summary.unbilledExpenses)} in expenses. Spent on this job so far: {money(currency, summary.expenseCost)}.
        </p>
      )}
      {notice && (
        <p className="mb-4 rounded-[10px] bg-[var(--accent-soft)] px-3 py-2 text-sm text-[var(--text)]">
          {notice.text} {notice.href && <Link className="font-semibold text-[var(--accent)] underline" href={notice.href}>Open invoice</Link>}
        </p>
      )}
      {error && <p className="mb-4 text-sm text-[var(--danger)]">{error}</p>}

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]"><Clock size={15} />Log time</p>
          <input className={input} placeholder="What you did (e.g. framing, cleanup)" value={time.description} onChange={(e) => setTime({ ...time, description: e.target.value })} />
          <div className="grid grid-cols-3 gap-2">
            <input className={input} inputMode="numeric" placeholder="Hours" value={time.hours} onChange={(e) => setTime({ ...time, hours: e.target.value })} />
            <input className={input} inputMode="numeric" placeholder="Min" value={time.minutes} onChange={(e) => setTime({ ...time, minutes: e.target.value })} />
            <input className={input} inputMode="decimal" placeholder="$/hour" value={time.hourlyRate} onChange={(e) => setTime({ ...time, hourlyRate: e.target.value })} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !time.hourlyRate} className={btnGhost}
              onClick={() => saveTime(Number(time.hours || 0) * 60 + Number(time.minutes || 0), time.description)}>Add time</button>
            <button type="button" disabled={busy || !time.hourlyRate} className={timerStart ? btnPrimary : btnGhost} onClick={toggleTimer}>
              {timerStart ? <><Square size={14} />Stop {clock}</> : <><Play size={14} />Start timer</>}
            </button>
          </div>
        </div>
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]"><Receipt size={15} />Log an expense</p>
          <input className={input} placeholder="Materials, dump fee, permit…" value={expense.description} onChange={(e) => setExpense({ ...expense, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <input className={input} inputMode="decimal" placeholder="Cost" value={expense.amount} onChange={(e) => setExpense({ ...expense, amount: e.target.value })} />
            <input className={input} inputMode="decimal" placeholder="Markup %" value={expense.markupPercent} onChange={(e) => setExpense({ ...expense, markupPercent: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
            <input type="checkbox" checked={expense.billable} onChange={(e) => setExpense({ ...expense, billable: e.target.checked })} />Bill this to the client
          </label>
          <button type="button" disabled={busy || !expense.amount} className={btnGhost} onClick={saveExpense}>Add expense</button>
        </div>
      </div>

      {data && (data.time.length > 0 || data.expenses.length > 0) && (
        <ul className="mt-5 divide-y divide-[var(--border)] border-t border-[var(--border)] text-sm">
          {data.time.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-3 py-2">
              <span className="text-[var(--text)]">{formatHours(entry.minutes)} · {entry.description || 'Labor'}<span className="ml-2 text-[var(--text-muted)]">{new Date(entry.workDate).toLocaleDateString()}{entry.invoiceId ? ' · billed' : ''}</span></span>
              <span className="flex items-center gap-2 tabular">{money(currency, entry.amount)}
                {!entry.invoiceId && <button type="button" aria-label="Delete time entry" onClick={() => remove('time', entry.id)} className="text-[var(--text-muted)] hover:text-[var(--danger)]"><Trash2 size={14} /></button>}
              </span>
            </li>
          ))}
          {data.expenses.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2">
              <span className="text-[var(--text)]">{item.description}<span className="ml-2 text-[var(--text-muted)]">cost {money(currency, item.amount)}{item.markupPercent ? ` +${item.markupPercent}%` : ''}{item.billable ? '' : ' · not billed'}{item.invoiceId ? ' · billed' : ''}</span></span>
              <span className="flex items-center gap-2 tabular">{item.billable ? money(currency, item.billedAmount) : '—'}
                {!item.invoiceId && <button type="button" aria-label="Delete expense" onClick={() => remove('expense', item.id)} className="text-[var(--text-muted)] hover:text-[var(--danger)]"><Trash2 size={14} /></button>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
