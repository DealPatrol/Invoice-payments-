'use client';

import Link from 'next/link';
import { DemoBanner } from '@/components/DemoBanner';
import { PayScoreBadge } from '@/components/PayScoreBadge';
import { COLORS, CURRENCY_SYMBOLS } from '@/lib/constants';
import { useDashboardStats, useInvoices } from '@/lib/hooks';
import { FieldWorkStrip } from '@/components/field/FieldWorkStrip';
import { TrendingUp, AlertCircle, CheckCircle, Clock, Zap } from 'lucide-react';

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  sub,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ size?: number | string; style?: React.CSSProperties }>;
  color: string;
  sub?: string;
}) {
  return (
    <div
      className="animate-in rounded-[var(--radius-lg)] border p-5 shadow-[var(--shadow-sm)] transition hover:shadow-[var(--shadow-md)]"
      style={{ background: COLORS.surface, borderColor: COLORS.border }}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: COLORS.textMuted }}>
            {label}
          </p>
          <p className="tabular mt-2 text-[1.9rem] font-bold leading-none tracking-tight" style={{ color: COLORS.text }}>
            {value}
          </p>
          {sub && (
            <p className="text-xs mt-1" style={{ color }}>
              {sub}
            </p>
          )}
        </div>
        <div className="rounded-[10px] p-2.5" style={{ background: `color-mix(in srgb, ${color} 12%, transparent)`, color }}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { stats, mode, loading: statsLoading } = useDashboardStats();
  const { invoices, loading: invLoading } = useInvoices({ limit: 5 } as never);

  const recent = invoices.slice(0, 5);

  return (
    <div style={{ background: COLORS.background, minHeight: '100vh' }}>
      <div className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-10">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1
                className="text-2xl font-bold tracking-tight sm:text-[1.75rem] mb-2"
                style={{ color: COLORS.text }}
              >
                Dashboard
              </h1>
              <p className="text-sm" style={{ color: COLORS.textMuted }}>
                Snap a job, send the estimate, turn it into an invoice.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/invoices/create"
                className="px-4 py-2.5 rounded-lg font-semibold text-sm border"
                style={{ borderColor: 'var(--border)', color: COLORS.text }}
              >
                + Invoice
              </Link>
              <Link
                href="/estimates/new"
                className="px-5 py-2.5 rounded-lg font-bold text-sm"
                style={{ background: COLORS.accent, color: 'var(--on-accent)', boxShadow: 'var(--shadow-sm)' }}
              >
                + Photo estimate
              </Link>
            </div>
          </div>

          <DemoBanner mode={mode} />
          <FieldWorkStrip />

          {!invLoading && recent.length === 0 && (
            <div
              className="animate-in mb-8 rounded-[var(--radius-lg)] border p-6 shadow-[var(--shadow-sm)]"
              style={{ background: COLORS.surface, borderColor: COLORS.accent }}
            >
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: COLORS.accent }}>
                Start here
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight" style={{ color: COLORS.text }}>
                Send your first invoice and get paid
              </h2>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm" style={{ color: COLORS.textMuted }}>
                <li>Add the client and the work: one line per service or part.</li>
                <li>Save it. Every invoice gets its own Pay link.</li>
                <li>Text or email the link. Your client opens it on their phone and pays.</li>
              </ol>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/invoices/create"
                  className="rounded-lg px-5 py-2.5 text-sm font-bold"
                  style={{ background: COLORS.accent, color: 'var(--on-accent)', boxShadow: 'var(--shadow-sm)' }}
                >
                  Create my first invoice
                </Link>
                <Link
                  href="/estimates/new"
                  className="rounded-lg border px-4 py-2.5 text-sm font-semibold"
                  style={{ borderColor: 'var(--border)', color: COLORS.text }}
                >
                  Start from job photos instead
                </Link>
              </div>
            </div>
          )}

          {statsLoading ? (
            <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-[108px]" />)}</div>
          ) : stats ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
                <StatCard
                  label="Total Billed"
                  value={`$${Math.round(stats.totalRevenue).toLocaleString()}`}
                  icon={TrendingUp}
                  color={COLORS.accent}
                />
                <StatCard
                  label="Collected"
                  value={`$${Math.round(stats.collected).toLocaleString()}`}
                  icon={CheckCircle}
                  color={COLORS.success}
                />
                <StatCard
                  label="Outstanding"
                  value={String(stats.outstandingCount)}
                  icon={Clock}
                  color={COLORS.warning}
                  sub="invoices awaiting payment"
                />
                <StatCard
                  label="Overdue"
                  value={String(stats.overdueCount)}
                  icon={AlertCircle}
                  color={COLORS.danger}
                />
                <StatCard
                  label="Avg Pay Score"
                  value={String(stats.avgPayScore)}
                  icon={Zap}
                  color={COLORS.accent}
                  sub="Likelihood of on-time payment"
                />
              </div>

              <div
                className="rounded-[var(--radius-lg)] border shadow-[var(--shadow-xs)] p-4 mb-8 flex items-center justify-between"
                style={{ background: COLORS.surface, borderColor: COLORS.border }}
              >
                <span style={{ color: COLORS.textMuted }} className="text-sm">
                  Collection rate
                </span>
                <span className="text-2xl font-black" style={{ color: COLORS.success }}>
                  {stats.collectionRate}%
                </span>
              </div>
            </>
          ) : null}

          <div
            className="rounded-[var(--radius-lg)] border shadow-[var(--shadow-sm)] overflow-hidden"
            style={{ background: COLORS.surface, borderColor: COLORS.border }}
          >
            <div
              className="px-6 py-4 border-b flex justify-between items-center"
              style={{ borderColor: COLORS.border }}
            >
              <h2 className="font-bold" style={{ color: COLORS.text }}>
                Recent Invoices
              </h2>
              <Link href="/invoices" style={{ color: COLORS.accent, fontSize: 13 }}>
                View all →
              </Link>
            </div>
            {invLoading && (
              <p className="p-8 text-sm" style={{ color: COLORS.textMuted }}>
                Loading…
              </p>
            )}
            {!invLoading && recent.length === 0 && (
              <p className="p-8 text-sm" style={{ color: COLORS.textMuted }}>
                No invoices yet.{' '}
                <Link href="/invoices/create" style={{ color: COLORS.accent }}>
                  Create your first →
                </Link>
              </p>
            )}
            {recent.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center gap-4 px-6 py-4 border-b hover:bg-[var(--surface-sunken)]"
                style={{ borderColor: COLORS.border }}
              >
                <span className="font-mono text-sm font-bold" style={{ color: COLORS.accent }}>
                  {inv.invoiceNumber}
                </span>
                <span className="flex-1 text-sm" style={{ color: COLORS.text }}>
                  {inv.clientName}
                </span>
                <span className="font-mono text-sm font-bold" style={{ color: COLORS.text }}>
                  {CURRENCY_SYMBOLS[inv.currency] || '$'}
                  {inv.total.toLocaleString()}
                </span>
                {inv.payScore != null && <PayScoreBadge score={inv.payScore} />}
                <Link
                  href={`/pay/${inv.payToken}`}
                  className="text-xs font-bold"
                  style={{ color: COLORS.accent }}
                >
                  Pay link
                </Link>
              </div>
            ))}
          </div>
        </div>
    </div>
  );
}
