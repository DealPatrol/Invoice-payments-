'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DemoBanner } from '@/components/DemoBanner';
import { ReminderSetupNote } from '@/components/reminders/SetupNote';
import { Avatar, EmptyState, Page, PageHeader, Panel, SkeletonRows, StatusPill } from '@/components/ui/kit';
import { useInvoices } from '@/lib/hooks';
import { formatReminderOffsets } from '@/lib/reminders';
import type { Invoice } from '@/lib/types';
import { Bell } from 'lucide-react';

export default function RemindersPage() {
  const { invoices, mode, loading, reload } = useInvoices({ status: 'all' });
  const [error, setError] = useState('');
  const open = invoices.filter((invoice) => invoice.status !== 'paid' && invoice.status !== 'draft');

  async function save(invoice: Invoice, body: { remindersEnabled?: boolean; reminderOffsets?: string }) {
    setError('');
    const response = await fetch(`/api/invoices/${invoice.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) setError(typeof data.error === 'string' ? data.error : 'Could not save reminders');
    else reload();
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Grow"
        title="Overdue reminders"
        subtitle="Each invoice is off until you turn reminders on. The default schedule is 3, 7, and 14 days past due."
      />
      <DemoBanner mode={mode} />
      <div className="mb-5"><ReminderSetupNote /></div>
      {error && <p className="mb-4 text-sm text-[var(--danger)]">{error}</p>}
      <Panel title={<span>Invoices <span className="font-normal text-[var(--text-subtle)]">· {open.length} still open</span></span>} flush>
        {loading ? <SkeletonRows rows={3} /> : open.length === 0 ? (
          <EmptyState icon={Bell} title="No open invoices" body="Reminders are available after you send an invoice. They stay off until you turn them on." />
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {open.map((invoice) => (
              <li key={invoice.id} className="space-y-3 p-4 sm:px-5">
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar name={invoice.clientName} />
                  <span className="min-w-0 flex-1">
                    <Link href={`/invoices/${invoice.id}`} className="block truncate font-semibold text-[var(--text)] hover:underline">{invoice.clientName}</Link>
                    <span className="text-xs text-[var(--text-muted)]">{invoice.invoiceNumber}</span>
                  </span>
                  <StatusPill status={invoice.status} />
                </div>
                <label className="flex items-center gap-2 text-sm text-[var(--text)]">
                  <input
                    type="checkbox"
                    checked={invoice.remindersEnabled === true}
                    onChange={(event) => void save(invoice, { remindersEnabled: event.target.checked })}
                  />
                  Send overdue reminders
                </label>
                <label className="block text-sm text-[var(--text)]">
                  Days past due
                  <input
                    className="mt-1 w-full max-w-xs rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    defaultValue={(invoice.reminderOffsets || '3,7,14').replace(/,/g, ', ')}
                    key={`${invoice.id}-${invoice.reminderOffsets || '3,7,14'}`}
                    aria-label={`Reminder days for ${invoice.invoiceNumber}`}
                    onBlur={(event) => {
                      const reminderOffsets = formatReminderOffsets(event.target.value);
                      if (reminderOffsets !== (invoice.reminderOffsets || '3,7,14')) void save(invoice, { reminderOffsets });
                    }}
                  />
                </label>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </Page>
  );
}
