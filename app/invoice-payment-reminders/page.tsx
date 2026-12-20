import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { MoreFreeTools } from '@/components/seo/ToolFunnel';
import { SITE_URL, faqJsonLd, socialMeta } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Invoice payment reminders | Invoice Jot',
  description: 'Turn on overdue payment reminders per invoice. Invoice Jot emails at 3, 7, and 14 days past due, with a Pay online link when the invoice has one. Off until you opt in.',
  alternates: { canonical: `${SITE_URL}/invoice-payment-reminders` },
  ...socialMeta('Invoice payment reminders | Invoice Jot', 'Turn on overdue payment reminders per invoice. Invoice Jot emails at 3, 7, and 14 days past due, with a Pay online link when the invoice has one. Off until you opt in.', '/invoice-payment-reminders'),
};

const FAQS = [
  { q: 'Do payment reminders send automatically?', a: 'Only after you turn them on for that invoice. New invoices start with reminders off. Nothing is emailed for an invoice you leave off.' },
  { q: 'When do the emails go out?', a: 'The default schedule is 3, 7, and 14 days past the due date. You can change those days on the invoice. Each day is sent once.' },
  { q: 'Does the reminder include a way to pay?', a: 'Yes. When the invoice has a payment link, the email and the invoice include a Pay online link to it.' },
  { q: 'What if email is not set up?', a: 'Reminders stay inactive until RESEND_API_KEY and RESEND_FROM_EMAIL are set. You can still turn the switch on; no email goes out until then.' },
];

export default function InvoicePaymentRemindersPage() {
  return (
    <SiteShell>
      <JsonLd data={faqJsonLd(FAQS)} />
      <main className="wrap page">
        <div className="eyebrow">Overdue invoices</div>
        <h1>Invoice payment reminders</h1>
        <p className="lead">Turn reminders on for the invoices you want followed up. Invoice Jot emails the client 3, 7, and 14 days after the due date, and you can edit that schedule. Each reminder is sent once.</p>
        <p className="fine">Reminders are off on every invoice until you opt in. They do not add a charge.</p>
        <div className="cta-row">
          <Link className="btn" href="/login?signup=1">Start free and turn reminders on</Link>
          <Link className="btn ghost" href="/free-invoice-generator">Make one invoice, no account</Link>
        </div>
        <section>
          <h2>How it works</h2>
          <div className="grid3">
            <div className="feature"><h3>One switch per invoice</h3><p>Open the invoice and turn overdue reminders on. Leave it off and that client is not emailed.</p></div>
            <div className="feature"><h3>3, 7, and 14 days</h3><p>That is the starting schedule, counted from the due date. Change the days if you want a different follow-up.</p></div>
            <div className="feature"><h3>Pay online</h3><p>When the invoice has a payment link, the reminder and the invoice both include a Pay online link.</p></div>
          </div>
        </section>
        <section>
          <h2>You stay in control</h2>
          <p>Reminders go out once a day from Invoice Jot&apos;s email service. If email is not active on your account, the invoice says so and nothing is sent or logged as sent.</p>
          <p><Link className="btn" href="/login?signup=1">Start free, no card</Link></p>
        </section>
        <section>
          <h2>Questions</h2>
          {FAQS.map((item) => (
            <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>
          ))}
        </section>
        <MoreFreeTools current="/invoice-payment-reminders" />
      </main>
    </SiteShell>
  );
}
