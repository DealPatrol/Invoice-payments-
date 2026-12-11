'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { buildDocPdf, pdfFileName } from '@/mobile/src/lib/pdf';
import { docTotals } from '@/mobile/src/lib/calc';
import { DEFAULT_BUSINESS, createDoc, emptyDatabase } from '@/mobile/src/lib/db';
import { addDays, todayISO } from '@/mobile/src/lib/util';
import type { Business, Doc, DocKind } from '@/mobile/src/lib/types';
import type { TradeLine } from '@/lib/seo/trades';
import { guestInvoiceBlock, guestSignupHref, type GuestBlock } from '@/lib/guest-invoice';

const KEY = 'invoicejot:web-generator';
const KEPT = 'invoicejot:web-generator:kept';
const FOOTER = 'Made with Invoice Jot · invoicejot.com';

interface Line {
  id: string;
  name: string;
  quantity: string;
  unitPrice: string;
}

interface State {
  kind: DocKind;
  number: string;
  issueDate: string;
  dueDate: string;
  business: Pick<Business, 'name' | 'email' | 'phone' | 'address' | 'paymentLink'>;
  client: { name: string; email: string; address: string };
  lines: Line[];
  taxRate: string;
  notes: string;
}

let n = 0;
const lid = () => `l${Date.now().toString(36)}${n++}`;

function initial(sample: TradeLine[] | null): State {
  const today = todayISO();
  return {
    kind: 'invoice',
    number: 'INV-0001',
    issueDate: today,
    dueDate: addDays(today, 14),
    business: { name: '', email: '', phone: '', address: '', paymentLink: '' },
    client: { name: '', email: '', address: '' },
    lines: (sample?.length ? sample : [{ name: '', qty: 1, unit: '', price: 0 }]).map((l) => ({ id: lid(), name: l.name, quantity: String(l.qty), unitPrice: l.price ? String(l.price) : '' })),
    taxRate: '0',
    notes: 'Thank you for your business!',
  };
}

const num = (v: string) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);

export function FreeInvoiceGenerator({ sample }: { sample: TradeLine[] | null }) {
  const [s, setS] = useState<State>(() => initial(sample));
  const [loaded, setLoaded] = useState(false);
  const [kept, setKept] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [guestAsk, setGuestAsk] = useState<GuestBlock | null>(null);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const printFrame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw && !sample) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore of the saved draft after hydration
        setS({ ...initial(null), ...(JSON.parse(raw) as Partial<State>) });
      }
    } catch {
      /* ignore */
    }
    try {
      setKept(localStorage.getItem(KEPT) === '1');
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, [sample]);

  useEffect(() => {
    let live = true;
    fetch('/api/auth/session')
      .then((res) => (res.ok ? res.json() : null))
      .then((session) => { if (live) setSignedIn(Boolean(session?.user)); })
      .catch(() => { if (live) setSignedIn(false); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  }, [s, loaded]);

  const doc: Doc = useMemo(() => {
    const base = createDoc(emptyDatabase(), s.kind, s.issueDate).doc;
    return {
      ...base,
      number: s.number || base.number,
      issueDate: s.issueDate,
      dueDate: s.dueDate,
      clientSnapshot: { name: s.client.name, email: s.client.email, phone: '', address: s.client.address },
      lines: s.lines.map((l) => ({ id: l.id, name: l.name, description: '', quantity: num(l.quantity), unitPrice: num(l.unitPrice), taxable: true })),
      taxRate: num(s.taxRate),
      notes: s.notes,
    };
  }, [s]);
  const totals = docTotals(doc);
  const business: Business = { ...DEFAULT_BUSINESS, ...s.business };

  const markKept = () => {
    try { localStorage.setItem(KEPT, '1'); } catch { /* ignore */ }
    setKept(true);
  };

  const makePdf = () => buildDocPdf({ doc, business, footer: FOOTER, pro: false });

  const download = () => {
    makePdf().save(pdfFileName(doc));
    markKept();
  };

  const printPdf = () => {
    const pdf = makePdf();
    const url = URL.createObjectURL(pdf.output('blob'));
    const frame = printFrame.current;
    if (!frame) {
      pdf.save(pdfFileName(doc));
      markKept();
      return;
    }
    frame.onload = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    };
    frame.src = url;
    markKept();
  };

  const gate = (action: 'save-new' | 'send' | 'cloud') => {
    if (signedIn === null) {
      setNotice('Checking your account…');
      return true;
    }
    const block = guestInvoiceBlock({
      signedIn,
      accountsAvailable: true,
      savedInvoiceCount: kept ? 1 : 0,
      action,
    });
    if (!block) return false;
    setGuestAsk(block);
    return true;
  };

  const startAnother = () => {
    if (gate('save-new')) return;
    setS((prev) => ({ ...initial(null), business: prev.business }));
    try { localStorage.removeItem(KEPT); } catch { /* ignore */ }
    setKept(false);
    setGuestAsk(null);
    setNotice('');
  };

  const saveToAccount = async () => {
    if (gate('cloud')) return;
    const items = s.lines.filter((line) => line.name.trim() && num(line.quantity) > 0);
    if (!s.client.name.trim() || !items.length) {
      setNotice('Add a client name and at least one line before saving. Downloading the PDF does not need an account.');
      return;
    }
    setSaving(true);
    setNotice('');
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: s.client.name.trim(),
          clientEmail: s.client.email.trim(),
          country: 'US',
          currency: 'USD',
          dueDate: s.dueDate,
          notes: s.notes,
          taxRate: num(s.taxRate) / 100,
          items: items.map((line) => ({ description: line.name.trim(), quantity: num(line.quantity), unitRate: num(line.unitPrice) })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(typeof data.error === 'string' ? data.error : 'Could not save to your account. The PDF is still on this device.');
        return;
      }
      setNotice('Saved to your account. Nothing was emailed.');
    } catch {
      setNotice('Could not save to your account. The PDF is still on this device.');
    } finally {
      setSaving(false);
    }
  };

  const setLine = (id: string, patch: Partial<Line>) => setS((x) => ({ ...x, lines: x.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  const money = (v: number) => v.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

  return (
    <div className="gen">
      <div>
        <h2 style={{ fontSize: 22 }}>Your business</h2>
        <label>
          Business name
          <input value={s.business.name} onChange={(e) => setS({ ...s, business: { ...s.business, name: e.target.value } })} autoComplete="organization" />
        </label>
        <div className="row2">
          <label>
            Email
            <input type="email" value={s.business.email} onChange={(e) => setS({ ...s, business: { ...s.business, email: e.target.value } })} />
          </label>
          <label>
            Phone
            <input type="tel" value={s.business.phone} onChange={(e) => setS({ ...s, business: { ...s.business, phone: e.target.value } })} />
          </label>
        </div>
        <label>
          Address
          <textarea rows={2} value={s.business.address} onChange={(e) => setS({ ...s, business: { ...s.business, address: e.target.value } })} />
        </label>
        <label>
          Payment link (optional: your Stripe, Square, PayPal or Venmo link)
          <input type="url" value={s.business.paymentLink} onChange={(e) => setS({ ...s, business: { ...s.business, paymentLink: e.target.value } })} />
        </label>

        <h2 style={{ fontSize: 22 }}>Bill to</h2>
        <div className="row2">
          <label>
            Client name
            <input value={s.client.name} onChange={(e) => setS({ ...s, client: { ...s.client, name: e.target.value } })} />
          </label>
          <label>
            Client email
            <input type="email" value={s.client.email} onChange={(e) => setS({ ...s, client: { ...s.client, email: e.target.value } })} />
          </label>
        </div>
        <label>
          Client address
          <textarea rows={2} value={s.client.address} onChange={(e) => setS({ ...s, client: { ...s.client, address: e.target.value } })} />
        </label>
      </div>

      <div>
        <h2 style={{ fontSize: 22 }}>Details</h2>
        <div className="row2">
          <label>
            Document
            <select value={s.kind} onChange={(e) => setS({ ...s, kind: e.target.value === 'estimate' ? 'estimate' : 'invoice', number: e.target.value === 'estimate' ? 'EST-0001' : 'INV-0001' })}>
              <option value="invoice">Invoice</option>
              <option value="estimate">Estimate</option>
            </select>
          </label>
          <label>
            Number
            <input value={s.number} onChange={(e) => setS({ ...s, number: e.target.value })} />
          </label>
        </div>
        <div className="row2">
          <label>
            Date
            <input type="date" value={s.issueDate} onChange={(e) => setS({ ...s, issueDate: e.target.value })} />
          </label>
          <label>
            {s.kind === 'invoice' ? 'Due date' : 'Valid until'}
            <input type="date" value={s.dueDate} onChange={(e) => setS({ ...s, dueDate: e.target.value })} />
          </label>
        </div>

        <h2 style={{ fontSize: 22 }}>Line items</h2>
        {s.lines.map((l, i) => (
          <div className="row3" key={l.id}>
            <label>
              Item {i + 1}
              <input value={l.name} onChange={(e) => setLine(l.id, { name: e.target.value })} />
            </label>
            <label>
              Qty
              <input inputMode="decimal" aria-label={`Item ${i + 1} quantity`} value={l.quantity} onChange={(e) => setLine(l.id, { quantity: e.target.value })} />
            </label>
            <label>
              Rate
              <input inputMode="decimal" aria-label={`Item ${i + 1} rate`} value={l.unitPrice} onChange={(e) => setLine(l.id, { unitPrice: e.target.value })} />
            </label>
            <button className="x" type="button" aria-label={`Remove item ${i + 1}`} onClick={() => setS({ ...s, lines: s.lines.filter((x) => x.id !== l.id) })}>
              ×
            </button>
          </div>
        ))}
        <button className="btn ghost small" type="button" onClick={() => setS({ ...s, lines: [...s.lines, { id: lid(), name: '', quantity: '1', unitPrice: '' }] })}>
          + Add line
        </button>
        <div className="row2" style={{ marginTop: 12 }}>
          <label>
            Tax rate %
            <input inputMode="decimal" value={s.taxRate} onChange={(e) => setS({ ...s, taxRate: e.target.value })} />
          </label>
        </div>
        <label>
          Notes
          <textarea rows={2} value={s.notes} onChange={(e) => setS({ ...s, notes: e.target.value })} />
        </label>
        <div className="card" aria-live="polite">
          <div className="line">
            <span>Subtotal</span>
            <span>{money(totals.subtotal)}</span>
          </div>
          <div className="line">
            <span>Tax</span>
            <span>{money(totals.tax)}</span>
          </div>
          <div className="line">
            <b>Total</b>
            <b>{money(totals.total)}</b>
          </div>
          <button className="btn" type="button" style={{ width: '100%', marginTop: 14 }} onClick={download}>
            Download PDF
          </button>
          <button className="btn ghost" type="button" style={{ width: '100%', marginTop: 8 }} onClick={printPdf}>
            Print
          </button>
          <button className="btn ghost" type="button" style={{ width: '100%', marginTop: 8 }} onClick={() => { void saveToAccount(); }} disabled={saving}>
            {saving ? 'Saving…' : 'Save to my account'}
          </button>
          <button className="btn ghost" type="button" style={{ width: '100%', marginTop: 8 }} onClick={() => { if (!gate('send')) setNotice('This page does not email anyone. Save the invoice to your account, then send it from Invoices.'); }}>
            Email to client
          </button>
          <button className="btn ghost" type="button" style={{ width: '100%', marginTop: 8 }} onClick={startAnother}>
            New invoice
          </button>
          <p className="fine">No account to download or print. Sign up only to save it to your account, email it, or keep more than one invoice. Nothing on this page sends email.</p>
          {notice && <p className="fine" role="status">{notice}</p>}
          {guestAsk && (
            <div className="guest-note" role="dialog" aria-label="Create a free account">
              <p>
                {guestAsk === 'another' && 'You can download or print this invoice with no account. Create a free account to keep more invoices.'}
                {guestAsk === 'send' && 'You can download or print this invoice with no account. Create a free account to email it. This page will not send email.'}
                {guestAsk === 'cloud' && 'This invoice stays in this browser. Create a free account to save it to Invoice Jot.'}
              </p>
              <div className="cta-row">
                <a className="btn small" href={guestSignupHref('/free-invoice-generator')}>Create a free account</a>
                <button className="btn ghost small" type="button" onClick={() => setGuestAsk(null)}>Not now</button>
              </div>
            </div>
          )}
          <iframe ref={printFrame} title="Print invoice" style={{ position: 'absolute', width: 0, height: 0, border: 0 }} />
        </div>
      </div>
    </div>
  );
}
