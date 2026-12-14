'use client';

import Link from 'next/link';
import { useEffect, useState, use } from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink, FileText, Send } from 'lucide-react';
import { CURRENCY_SYMBOLS } from '@/lib/constants';
import { ReminderSetupNote } from '@/components/reminders/SetupNote';
import { btnGhost, btnPrimary, EmptyState, LinkButton, Page, PageHeader, Panel, SkeletonRows, Stat, StatusPill } from '@/components/ui/kit';
import { formatReminderOffsets } from '@/lib/reminders';
import type { Invoice, InvoiceStatus } from '@/lib/types';

export default function InvoiceDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/invoices/${params.id}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Invoice unavailable');
        setInvoice(data.invoice);
      })
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : 'Invoice unavailable');
      });
  }, [params.id]);

  async function patchInvoice(body: Record<string, unknown>) {
    const response = await fetch(`/api/invoices/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) setError(typeof data.error === 'string' ? data.error : 'Update failed');
    else setInvoice(data.invoice);
  }

  async function setStatus(status: InvoiceStatus) {
    await patchInvoice({ status });
  }

  if (error) return <Page narrow><Panel><EmptyState icon={FileText} title="Invoice unavailable" body={error} action={<LinkButton href="/invoices">Back to invoices</LinkButton>} /></Panel></Page>;
  if (!invoice) return <Page narrow><Panel flush><SkeletonRows rows={5} /></Panel></Page>;
  const symbol = CURRENCY_SYMBOLS[invoice.currency] || `${invoice.currency} `;
  const fmt = (n: number) => `${symbol}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <Page narrow>
      <Link href="/invoices" className="mb-4 inline-flex items-center gap-1 text-sm text-[var(--text-muted)] hover:text-[var(--text)]"><ArrowLeft size={15} />All invoices</Link>
      <PageHeader eyebrow="Invoice" title={<span className="flex flex-wrap items-center gap-3">{invoice.invoiceNumber}<StatusPill status={invoice.status} /></span>}
        subtitle={`${invoice.clientName} · due ${new Date(invoice.dueDate).toLocaleDateString()}`}
        actions={<>
          {invoice.status === 'draft' && <button type="button" className={btnGhost} onClick={() => setStatus('sent')}><Send size={16} />Mark sent</button>}
          {invoice.status !== 'paid' && <button type="button" className={btnPrimary} onClick={() => setStatus('paid')}><CheckCircle2 size={16} />Mark paid</button>}
        </>} />
      <div className="grid gap-5 md:grid-cols-[1fr_260px]">
        <Panel title="Line items" flush>
          <ul className="divide-y divide-[var(--border)]">
            {invoice.items.map((item, index) => (
              <li key={`${item.description}-${index}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="min-w-0"><span className="block truncate font-medium text-[var(--text)]">{item.description}</span><span className="text-xs text-[var(--text-muted)]">{item.quantity} × {fmt(item.unitRate)}</span></span>
                <span className="tabular font-semibold text-[var(--text)]">{fmt(item.quantity * item.unitRate)}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-[var(--border)] bg-[var(--surface-high)] px-5 py-4">
            <span className="text-sm font-medium text-[var(--text-muted)]">Total</span>
            <span className="tabular text-xl font-semibold text-[var(--text)]">{fmt(invoice.total)}</span>
          </div>
        </Panel>
        <div className="space-y-4">
          <Stat label="Amount" value={fmt(invoice.total)} tone={invoice.status === 'paid' ? 'success' : invoice.status === 'overdue' ? 'danger' : 'accent'} sub={invoice.currency} />
          {(invoice.jobId || invoice.estimateId) && (
            <Panel title="Came from">
              {invoice.jobId && <Link href={`/jobs/${invoice.jobId}`} className="block text-sm font-semibold text-[var(--accent)]">{invoice.jobTitle || 'Job'}</Link>}
              {invoice.estimateId && <Link href={`/estimates/${invoice.estimateId}`} className="mt-2 block text-sm font-semibold text-[var(--accent)]">{invoice.estimateNumber || 'Estimate'}</Link>}
            </Panel>
          )}
          <Panel title="Get paid">
            <p className="mb-3 text-sm text-[var(--text-muted)]">Share the secure pay page with your client.</p>
            <Link href={`/pay/${invoice.payToken}`} className={btnGhost + ' w-full justify-center'}><ExternalLink size={16} />Pay online</Link>
          </Panel>
          <Panel title="Overdue reminders">
            <ReminderSetupNote />
            <label className="mt-3 flex items-center gap-2 text-sm text-[var(--text)]">
              <input
                type="checkbox"
                checked={invoice.remindersEnabled === true}
                onChange={(event) => void patchInvoice({ remindersEnabled: event.target.checked })}
              />
              Email this client when the invoice is past due
            </label>
            <label className="mt-3 block text-sm text-[var(--text)]">
              Days past due
              <input
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                defaultValue={(invoice.reminderOffsets || '3,7,14').replace(/,/g, ', ')}
                key={invoice.reminderOffsets || '3,7,14'}
                aria-label="Reminder days past due"
                onBlur={(event) => {
                  const reminderOffsets = formatReminderOffsets(event.target.value);
                  if (reminderOffsets !== (invoice.reminderOffsets || '3,7,14')) void patchInvoice({ reminderOffsets });
                }}
              />
            </label>
            <p className="mt-2 text-xs text-[var(--text-muted)]">Off until you turn it on. Default is 3, 7, and 14 days past due. Each day is emailed once.</p>
            {invoice.reminderLogs && invoice.reminderLogs.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-[var(--text-muted)]">
                {invoice.reminderLogs.map((log) => (
                  <li key={`${log.kind}-${log.sentAt}`}>Sent {log.kind.replace('overdue+', '')} days past due on {new Date(log.sentAt).toLocaleDateString()} to {log.sentTo}</li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </Page>
  );
}
