'use client';

import Link from 'next/link';
import { CreditCard, Building2, Smartphone, UserX, Sheet } from 'lucide-react';
import { BillingSection } from '@/components/settings/BillingSection';
import { SheetsLink } from '@/components/settings/SheetsLink';
import { NativeSettings } from '@/components/native/NativeSettings';
import { DeleteAccount } from '@/components/settings/DeleteAccount';
import { useIsNativeIos } from '@/lib/native/useIsNativeIos';
import { btnGhost, Page, PageHeader } from '@/components/ui/kit';
import type { ComponentType, ReactNode } from 'react';

function Section({ icon: I, title, desc, children }: { icon: ComponentType<{ size?: number }>; title: string; desc: string; children: ReactNode }) {
  return (
    <section className="animate-in grid gap-4 border-b border-[var(--border)] py-6 last:border-0 md:grid-cols-[260px_1fr] md:gap-8">
      <div>
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[var(--text)]"><span className="text-[var(--accent)]"><I size={16} /></span>{title}</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{desc}</p>
      </div>
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-xs)]">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const native = useIsNativeIos();

  return (
    <Page narrow>
      <PageHeader title="Settings" subtitle="Your business profile, billing, and integrations." />
      <div>
        <Section icon={Building2} title="Business profile" desc="Name, logo, brand color, payment link, tax presets, and invoice template.">
          <p className="text-sm text-[var(--text-muted)]">Edit your profile in Invoice Studio. Changes apply to new invoices right away.</p>
          <Link href="/studio?tab=profile" className={`${btnGhost} mt-4`}>Open business profile</Link>
        </Section>
        {native ? (
          <Section icon={Smartphone} title="iPhone app" desc="App lock, reminders and your App Store subscription.">
            <NativeSettings />
          </Section>
        ) : (
          <Section icon={CreditCard} title="Subscription" desc="Your plan, upgrades, card and receipts through Stripe.">
            <div className="web-only"><BillingSection /></div>
          </Section>
        )}
        <Section icon={Sheet} title="Google Sheets" desc="A link key so the Sheets add-on can add a pay link. The Doc and PDF do not need one.">
          <SheetsLink />
        </Section>
        <Section icon={UserX} title="Delete account" desc="Permanently remove your account and everything in it.">
          <DeleteAccount />
        </Section>
      </div>
    </Page>
  );
}
