'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { guestSignupHref } from '@/lib/guest-invoice';
import { PRICING } from '@/lib/seo/site';
import { STATEMENT_CONVERSION_STORAGE_KEY, statementGate } from '@/lib/statements/access';
import { toCsv, toIif, toQbo, toXeroCsv, toXlsx, withSigns } from '@/lib/statements/export';
import type { StatementAccountKind, StatementTransaction } from '@/lib/statements/types';
import { sampleStatementPdf } from '@/lib/statements/sample-pdf';

interface ParseOk {
  ok: true;
  transactions: StatementTransaction[];
  accountKind: StatementAccountKind;
  source: 'text' | 'llm';
}

interface ParseErr {
  ok: false;
  message?: string;
}

const PRICE_LINE = `Invoice Jot Pro is ${PRICING.weekly}, ${PRICING.monthly}, or ${PRICING.yearly}. Those are the existing app plans, shown here for reference. This page does not take payment.`;

function money(value: number): string {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function workbookBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function StatementConverter() {
  const [used, setUsed] = useState<number | null>(null);
  const [ai, setAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<StatementTransaction[] | null>(null);
  const [kind, setKind] = useState<StatementAccountKind>('checking');
  const [source, setSource] = useState<'text' | 'llm'>('text');
  const [flip, setFlip] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- localStorage is not available during SSR */
    const stored = Number(localStorage.getItem(STATEMENT_CONVERSION_STORAGE_KEY) || '0');
    setUsed(Number.isFinite(stored) && stored > 0 ? stored : 0);
    /* eslint-enable react-hooks/set-state-in-effect */
    fetch('/api/statements/parse')
      .then((res) => res.json())
      .then((data: { ai?: boolean }) => setAi(Boolean(data.ai)))
      .catch(() => setAi(false));
  }, []);

  if (used == null) return <p className="fine">Loading the converter.</p>;

  const gate = statementGate(used);
  const conversionsUsed = used;
  const view = rows ? withSigns(rows, flip) : [];

  async function convert(file: File, sample: boolean) {
    if (!sample && gate === 'offer') return;
    setError('');
    setBusy(true);
    try {
      const body = new FormData();
      body.set('file', file);
      const res = await fetch('/api/statements/parse', { method: 'POST', body });
      const data = await res.json() as ParseOk | ParseErr;
      if (!data.ok) {
        setRows(null);
        setError(data.message || 'Could not read that PDF. It was not saved.');
        return;
      }
      setRows(data.transactions);
      setKind(data.accountKind);
      setSource(data.source);
      setFlip(false);
      if (!sample) {
        const next = conversionsUsed + 1;
        localStorage.setItem(STATEMENT_CONVERSION_STORAGE_KEY, String(next));
        setUsed(next);
      }
    } catch {
      setError('Could not read that PDF. It was not saved.');
    } finally {
      setBusy(false);
    }
  }

  function onFile(file: File | undefined) {
    if (!file || gate === 'offer') return;
    if (file.size > 4 * 1024 * 1024) {
      setError('That PDF is over 4 MB. Download a single monthly statement and try again. The file was not saved.');
      return;
    }
    void convert(file, false);
  }

  return (
    <div className="books">
      {gate === 'open' && (
        <form className="stack" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor="statement-pdf">Statement PDF</label>
          <input
            id="statement-pdf"
            type="file"
            accept="application/pdf,.pdf"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              onFile(file);
            }}
          />
          <p className="fine">The file is read so the rows can be returned to this browser. It is not saved. {ai
            ? 'If the text reader finds no rows, the assistant already configured for Invoice Jot can try. A scanned PDF still needs that key; otherwise you will see a message to download a text statement.'
            : 'A scanned or photographed PDF has no text to read. Download the statement from your bank so the words can be highlighted.'}</p>
          <button
            className="btn ghost"
            type="button"
            disabled={busy}
            onClick={() => {
              const bytes = sampleStatementPdf();
              const copy = new Uint8Array(bytes.byteLength);
              copy.set(bytes);
              const file = new File([copy], 'sample-statement.pdf', { type: 'application/pdf' });
              void convert(file, true);
            }}
          >
            {busy ? 'Reading the PDF…' : 'Try a sample text statement'}
          </button>
        </form>
      )}

      {error && <p role="alert" className="guest-note">{error}</p>}

      {view.length > 0 && (
        <div>
          <p className="fine">{view.length} transaction{view.length === 1 ? '' : 's'} · {kind === 'credit' ? 'Credit card' : 'Bank account'} · {source === 'text' ? 'Read from the PDF text' : 'Read with the assistant already configured for Invoice Jot'}. Download before you leave. A refresh clears this table.</p>
          <label className="fine">
            <input type="checkbox" checked={flip} onChange={(event) => setFlip(event.target.checked)} /> Flip signs
          </label>
          <div className="cta-row">
            <button className="btn small" type="button" onClick={() => downloadBlob('statement.csv', new Blob([toCsv(view)], { type: 'text/csv;charset=utf-8' }))}>CSV</button>
            <button className="btn small" type="button" onClick={() => downloadBlob('statement.xlsx', workbookBlob(toXlsx(view)))}>Excel</button>
            <button className="btn small" type="button" onClick={() => downloadBlob('statement.qbo', new Blob([toQbo(view, kind)], { type: 'application/vnd.intu.qbo' }))}>QuickBooks QBO</button>
            <button className="btn small" type="button" onClick={() => downloadBlob('statement.iif', new Blob([toIif(view, kind)], { type: 'application/qbooks' }))}>QuickBooks IIF</button>
            <button className="btn small" type="button" onClick={() => downloadBlob('statement-xero.csv', new Blob([toXeroCsv(view)], { type: 'text/csv;charset=utf-8' }))}>Xero CSV</button>
          </div>
          <div className="books-table-wrap">
            <table className="sheet">
              <caption className="fine">Transactions from this statement</caption>
              <thead>
                <tr><th>Date</th><th>Description</th><th>Amount</th><th>Balance</th></tr>
              </thead>
              <tbody>
                {view.map((row, index) => (
                  <tr key={`${row.date}-${index}`}>
                    <td>{row.date}</td>
                    <td>{row.description}</td>
                    <td>{money(row.amount)}</td>
                    <td>{row.balance == null ? '' : money(row.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {gate === 'offer' && (
        <div className="guest-note">
          <h2>The free conversion has been used</h2>
          <p>Create a free Invoice Jot account, or open Invoice Jot to send invoices and sort a bank CSV in <Link href="/books">Books</Link>. The <Link href="/free-invoice-generator">free invoice generator</Link> still works with no account.</p>
          <p className="fine">{PRICE_LINE}</p>
          <div className="cta-row">
            <a className="btn" href={guestSignupHref('/bank-statement-converter')}>Create a free account</a>
            <Link className="btn ghost" href="/">Open Invoice Jot</Link>
          </div>
        </div>
      )}
    </div>
  );
}
