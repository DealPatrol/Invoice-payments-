'use client';

import { useEffect, useMemo, useState } from 'react';
import { BOOK_CATEGORIES, bookCategory, isBookCategoryId, type BookCategoryId } from '@/lib/books/categories';
import { parseBankCsv } from '@/lib/books/parse-csv';
import { suggestCategory } from '@/lib/books/categorize';
import { profitAndLoss, summaryCsv, transactionsCsv } from '@/lib/books/report';
import { SAMPLE_BANK_CSV } from '@/lib/books/sample';

const STORAGE_KEY = 'invoicejot.books.v1';

interface Row {
  id: string;
  date: string;
  description: string;
  rawAmount: number;
  categoryId: BookCategoryId;
  approved: boolean;
  touched: boolean;
}

interface Saved {
  flip: boolean;
  source: 'rules' | 'anthropic';
  rows: Row[];
}

function money(value: number): string {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function signedAmount(raw: number, flip: boolean): number {
  const amount = flip ? -raw : raw;
  return Math.round(amount * 100) / 100;
}

function download(name: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function BooksApp() {
  const [rows, setRows] = useState<Row[]>([]);
  const [flip, setFlip] = useState(false);
  const [source, setSource] = useState<'rules' | 'anthropic'>('rules');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- one-time restore after hydration; localStorage is not available during SSR */
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<Saved>;
        if (Array.isArray(saved.rows)) {
          setRows(saved.rows.flatMap((row) => (
            row && isBookCategoryId(row.categoryId) && Number.isFinite(Number(row.rawAmount))
              ? [{ ...row, rawAmount: Number(row.rawAmount) }]
              : []
          )));
        }
        if (typeof saved.flip === 'boolean') setFlip(saved.flip);
        if (saved.source === 'anthropic' || saved.source === 'rules') setSource(saved.source);
      }
    } catch {
      /* ignore a broken local draft */
    }
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ flip, source, rows } satisfies Saved));
    } catch {
      /* storage full or private mode */
    }
  }, [rows, flip, source, ready]);

  const view = useMemo(() => rows.map((row) => ({ ...row, amount: signedAmount(row.rawAmount, flip) })), [rows, flip]);
  const report = useMemo(() => profitAndLoss(view), [view]);
  const approvedCount = view.filter((row) => row.approved).length;

  const applyAi = async (next: Row[], nextFlip: boolean) => {
    setSource('rules');
    try {
      const probe = await fetch('/api/books/categorize');
      const info = await probe.json().catch(() => ({}));
      if (!info.ai) return;
      const payload = {
        transactions: next.map((row) => ({
          id: row.id,
          description: row.description,
          amount: signedAmount(row.rawAmount, nextFlip),
        })),
      };
      const res = await fetch('/api/books/categorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (data.source !== 'anthropic' || !Array.isArray(data.categories)) return;
      const byId = new Map<string, BookCategoryId>(
        data.categories.flatMap((item: { id?: string; categoryId?: string }) => (
          item.id && isBookCategoryId(item.categoryId) ? [[item.id, item.categoryId] as const] : []
        )),
      );
      if (!byId.size) return;
      setRows((current) => current.map((row) => {
        if (row.touched) return row;
        const categoryId = byId.get(row.id);
        return categoryId ? { ...row, categoryId } : row;
      }));
      setSource('anthropic');
    } catch {
      setSource('rules');
    }
  };

  const ingest = async (text: string) => {
    setError('');
    const parsed = parseBankCsv(text);
    if (!parsed.length) {
      setError('No transactions found. Use a CSV with date, description, and amount — or separate debit and credit columns.');
      return;
    }
    const next = parsed.map((row) => ({
      id: row.id,
      date: row.date,
      description: row.description,
      rawAmount: row.amount,
      categoryId: suggestCategory(row.description, signedAmount(row.amount, flip)),
      approved: false,
      touched: false,
    }));
    setRows(next);
    setBusy(true);
    await applyAi(next, flip);
    setBusy(false);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    await ingest(text);
  };

  const changeCategory = (id: string, categoryId: BookCategoryId) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, categoryId, touched: true, approved: true } : row)));
  };

  const approve = (id: string) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, approved: true } : row)));
  };

  const toggleFlip = () => {
    const nextFlip = !flip;
    setFlip(nextFlip);
    setRows((current) => current.map((row) => (row.touched ? row : {
      ...row,
      categoryId: suggestCategory(row.description, signedAmount(row.rawAmount, nextFlip)),
      approved: false,
    })));
    setSource('rules');
  };

  return (
    <div className="books">
      <div className="cta-row">
        <label className="btn">
          Upload bank CSV
          <input className="hp" type="file" accept=".csv,text/csv" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <button className="btn ghost" type="button" onClick={() => { void ingest(SAMPLE_BANK_CSV); }}>Try a sample</button>
        {rows.length > 0 && (
          <button className="btn ghost" type="button" onClick={() => { setRows([]); setSource('rules'); setError(''); }}>Clear this browser</button>
        )}
      </div>
      <p className="fine">CSV only — no bank login. Common exports: date, description, and amount, or separate debit and credit columns. Stored in this browser only.</p>
      <label className="fine" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="checkbox" checked={flip} onChange={toggleFlip} />
        Credit card export (charges are positive). Flips the sign before categorizing.
      </label>
      {error && <p className="answer" role="alert">{error}</p>}
      {rows.length > 0 && (
        <p className="fine" role="status">
          {busy && 'Checking for a configured model… '}
          {source === 'anthropic'
            ? 'Categories suggested by the AI model already configured for Invoice Jot. Descriptions were sent only to suggest a category; rules filled any gap. Amounts stay in this browser.'
            : 'Categories suggested by on-device merchant rules. No descriptions were uploaded.'}
          {' '}{approvedCount} of {rows.length} approved.
        </p>
      )}

      {rows.length > 0 && (
        <>
          <div className="card" style={{ marginTop: 18 }}>
            <h2 style={{ fontSize: 28, marginTop: 0 }}>Profit and loss</h2>
            <div className="line"><span>Income</span><b>{money(report.income)}</b></div>
            {report.expenses.map((line) => (
              <div className="line" key={line.id}><span>{line.label} <span className="muted">{line.scheduleC}</span></span><span>{money(line.total)}</span></div>
            ))}
            <div className="line"><span>Total expenses</span><b>{money(report.expenseTotal)}</b></div>
            <div className="line"><span>Net</span><b>{money(report.net)}</b></div>
            <p className="fine">Transfers and personal / uncategorized rows stay off this statement ({money(report.excluded)} signed). Not a tax return.</p>
          </div>

          <div className="cta-row" style={{ marginTop: 18 }}>
            <button className="btn" type="button" onClick={() => setRows((current) => current.map((row) => ({ ...row, approved: true })))}>Approve all</button>
            <button className="btn ghost" type="button" onClick={() => download('schedule-c-transactions.csv', transactionsCsv(view))}>Export transactions</button>
            <button className="btn ghost" type="button" onClick={() => download('schedule-c-summary.csv', summaryCsv(view))}>Export category summary</button>
          </div>

          <div className="books-table-wrap" style={{ marginTop: 12 }}>
            <table className="sheet">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Schedule C category</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {view.map((row) => (
                  <tr key={row.id}>
                    <td>{row.date}</td>
                    <td style={{ whiteSpace: 'normal', minWidth: 180 }}>{row.description}</td>
                    <td>{money(row.amount)}</td>
                    <td>
                      <select className="books-cat" aria-label={`Category for ${row.description}`} value={row.categoryId} onChange={(e) => changeCategory(row.id, e.target.value as BookCategoryId)}>
                        {BOOK_CATEGORIES.map((category) => (
                          <option key={category.id} value={category.id}>{category.label}</option>
                        ))}
                      </select>
                      <div className="fine">{bookCategory(row.categoryId).scheduleC}</div>
                    </td>
                    <td>
                      {row.approved
                        ? <span className="badge b-book">Approved</span>
                        : <button className="btn small" type="button" onClick={() => approve(row.id)}>Approve</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
