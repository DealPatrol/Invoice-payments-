import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { JsonLd } from '@/components/seo/JsonLd';
import { AppCta } from '@/components/seo/AppCta';
import { SITE_URL, faqJsonLd, softwareAppJsonLd } from '@/lib/seo/site';
import { FALLBACK_PRICE_VALUES, FALLBACK_PRICES, PRO_MONTHLY_ID, PRO_WEEKLY_ID, PRO_YEARLY_ID } from '../../mobile/src/lib/config';
import { FREE_INVOICE_SENDS } from '../../mobile/src/lib/gate';
import { monthlyPlanNote, perMonthLabel, weeklyPerMonthLabel, yearlyPlanNote } from '../../mobile/src/lib/pricing';

export const metadata: Metadata = {
  title: 'Invoice Jot Pricing: Free to Start, Pro $4.99/week, $9.99/month or $59.99/year',
  description: `Invoice Jot is free for drafts, estimates, receipts and your first ${FREE_INVOICE_SENDS} sent invoices. Pro removes the limit: $4.99/week, $9.99/month or $59.99/year, billed by Apple, no trial, cancel any time.`,
  alternates: { canonical: `${SITE_URL}/plans` },
};

const weekly = FALLBACK_PRICE_VALUES[PRO_WEEKLY_ID];
const monthly = FALLBACK_PRICE_VALUES[PRO_MONTHLY_ID];
const yearly = FALLBACK_PRICE_VALUES[PRO_YEARLY_ID];
const usd = (n: number) => `$${n.toFixed(2)}`;

const FAQS = [
  { q: 'Is Invoice Jot free?', a: `Yes, to start. Drafts, estimates, receipts and clients are unlimited and free, you can send or export your first ${FREE_INVOICE_SENDS} invoices, and every invoice you have already sent stays free to view and export. Sending new invoices after that needs Invoice Jot Pro.` },
  { q: 'How much is Invoice Jot Pro?', a: `${FALLBACK_PRICES[PRO_WEEKLY_ID]} a week, ${FALLBACK_PRICES[PRO_MONTHLY_ID]} a month or ${FALLBACK_PRICES[PRO_YEARLY_ID]} a year in the US. Prices are set by Apple per country, so the App Store shows your local price before you confirm.` },
  { q: 'Is there a free trial?', a: 'No. There is no trial and no hidden step: nothing is charged until you confirm the purchase with Apple (Face ID or passcode). The free plan is the way to try Invoice Jot.' },
  { q: 'Where do I buy Pro and how do I cancel?', a: 'Pro is bought only inside the iPhone app and billed by Apple. There is no web checkout for Pro. Cancel in Settings › Apple Account › Subscriptions; you keep Pro until the paid period ends and your invoices stay yours.' },
  { q: 'I already paid. How do I get Pro on a new phone?', a: 'Open the Pro screen in the app and tap Restore Purchases. It looks up your active subscription on the same Apple Account.' },
  { q: 'Does accepting card payments cost extra?', a: 'Card payments are optional and work on the free plan and on Pro. Stripe charges its standard card processing fee, plus a 1% Invoice Jot fee per card payment. There is no monthly fee for it. You can also put your own payment link (Square, PayPal, Venmo) on every invoice at no extra cost.' },
];

const FREE_VS_PRO: [string, string, string][] = [
  ['Drafts, estimates, receipts, clients', 'Unlimited', 'Unlimited'],
  ['Send or export new invoices', `First ${FREE_INVOICE_SENDS}`, 'Unlimited'],
  ['Past invoices (view, re-share, export)', 'Always free', 'Always free'],
  ['“Made with Invoice Jot” footer on PDFs', 'Small footer', 'Removed'],
  ['PDF styles', 'Modern, Classic, Bold (with your logo and color)', '+ Formal, Minimal, Banded, Ledger, Compact'],
  ['Optional Stripe card payments (Stripe fee + 1%)', 'Yes', 'Yes'],
  ['Account, login, ads', 'None', 'None'],
];

// Published US App Store prices, read from each app's own listing on 2 Dec 2026. Plans and features differ; prices change.
const OTHERS: { app: string; plan: string; price: string; href: string }[] = [
  { app: 'Invoice Fly', plan: 'Pro, unlimited invoices, weekly', price: '$8.99/week · $98.99/year', href: 'https://invoicefly.com/pricing/' },
  { app: 'Invoice Maker (GetPaid)', plan: 'Plus, no limits, weekly', price: '$9.99/week · $99.99/year', href: 'https://apps.apple.com/us/app/invoice-maker-estimate-app/id1314873764' },
  { app: 'Joist', plan: 'Pro, unlimited documents', price: '$16.99/month · $169.99/year', href: 'https://apps.apple.com/us/app/joist-estimate-invoice-maker/id592163563' },
  { app: 'Invoice Simple', plan: 'Premium, unlimited invoices', price: '$21.99/month', href: 'https://apps.apple.com/us/app/invoice-simple-invoice-maker/id694831622' },
];

export default function PlansPage() {
  return (
    <SiteShell>
      <JsonLd data={softwareAppJsonLd()} />
      <JsonLd data={faqJsonLd(FAQS)} />
      <main className="wrap page">
        <div className="eyebrow">Pricing</div>
        <h1>Free to start. Pro when you outgrow it.</h1>
        <p className="answer">
          <b>Short answer:</b> Invoice Jot is free for drafts, estimates and receipts, and your first {FREE_INVOICE_SENDS} invoices are free to send. Pro removes that limit for {FALLBACK_PRICES[PRO_YEARLY_ID]} a year ({perMonthLabel(FALLBACK_PRICES[PRO_YEARLY_ID], yearly)}/month, billed once), {FALLBACK_PRICES[PRO_MONTHLY_ID]} a month or {FALLBACK_PRICES[PRO_WEEKLY_ID]} a week. No trial, no account, cancel any time in your iPhone settings.
        </p>

        <div className="grid4" style={{ margin: '28px 0' }}>
          <div className="card price" data-plan="free">
            <b>Free</b>
            <div className="amt">$0</div>
            <ul>
              <li>Unlimited drafts, estimates, clients &amp; receipts</li>
              <li>Send your first {FREE_INVOICE_SENDS} invoices</li>
              <li>Past invoices always free to view &amp; export</li>
            </ul>
          </div>
          <div className="card price feat" data-plan="yearly">
            <b>Pro yearly · best value</b>
            <div className="amt">
              {FALLBACK_PRICES[PRO_YEARLY_ID]}
              <small>/year</small>
            </div>
            <ul>
              <li>Unlimited invoices, no footer, all 8 PDF styles</li>
              <li>{yearlyPlanNote(FALLBACK_PRICES[PRO_YEARLY_ID], { yearly, monthly, weekly })}</li>
            </ul>
          </div>
          <div className="card price" data-plan="monthly">
            <b>Pro monthly</b>
            <div className="amt">
              {FALLBACK_PRICES[PRO_MONTHLY_ID]}
              <small>/month</small>
            </div>
            <ul>
              <li>Everything in Pro</li>
              <li>{monthlyPlanNote({ monthly, weekly })}</li>
            </ul>
          </div>
          <div className="card price" data-plan="weekly">
            <b>Pro weekly</b>
            <div className="amt">
              {FALLBACK_PRICES[PRO_WEEKLY_ID]}
              <small>/week</small>
            </div>
            <ul>
              <li>Everything in Pro, for a short busy stretch</li>
              <li>Billed every week · about {weeklyPerMonthLabel(FALLBACK_PRICES[PRO_WEEKLY_ID], weekly)}/month if kept all year</li>
            </ul>
          </div>
        </div>
        <p className="fine">
          US prices in USD, billed by Apple through the iPhone app; Apple shows your local price and any tax before you confirm. Subscriptions renew automatically until you cancel at least 24 hours before the period ends.
        </p>

        <section>
          <h2>What you pay over a full year</h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="cmp">
              <thead>
                <tr>
                  <th scope="col">Plan</th>
                  <th scope="col">Charged</th>
                  <th scope="col">If kept for a year</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Yearly</th>
                  <td>{usd(yearly)} once</td>
                  <td>{usd(yearly)}</td>
                </tr>
                <tr>
                  <th scope="row">Monthly</th>
                  <td>{usd(monthly)} × 12</td>
                  <td>{usd(monthly * 12)}</td>
                </tr>
                <tr>
                  <th scope="row">Weekly</th>
                  <td>{usd(weekly)} × 52</td>
                  <td>{usd(weekly * 52)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="fine">Weekly is meant for a short busy stretch; if you need Pro for more than a couple of months, monthly or yearly costs less. You can change plans in Settings › Apple Account › Subscriptions.</p>
        </section>

        <section>
          <h2>Free vs Pro</h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="cmp">
              <thead>
                <tr>
                  <th scope="col"></th>
                  <th scope="col">Free</th>
                  <th scope="col">Pro</th>
                </tr>
              </thead>
              <tbody>
                {FREE_VS_PRO.map((r) => (
                  <tr key={r[0]}>
                    <th scope="row">{r[0]}</th>
                    <td>{r[1]}</td>
                    <td>{r[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fine">
            The app tells you before you tap Send how many free invoice sends are left, so the limit is never a surprise in front of a client. Billing: no free trial, Restore Purchases is always on the Pro screen, and the Apple terms are linked there.
          </p>
        </section>

        <section>
          <h2>How other invoice apps charge</h2>
          <p>For context, the published US prices of the unlimited tier of four popular iPhone invoice apps. Their plans and features differ from ours (several include things Invoice Jot does not), so compare what you need, not only the price.</p>
          <div style={{ overflowX: 'auto' }}>
            <table className="cmp">
              <thead>
                <tr>
                  <th scope="col">App</th>
                  <th scope="col">Plan</th>
                  <th scope="col">Published price</th>
                </tr>
              </thead>
              <tbody>
                {OTHERS.map((o) => (
                  <tr key={o.app}>
                    <th scope="row">
                      <a href={o.href} rel="noopener nofollow">
                        {o.app}
                      </a>
                    </th>
                    <td>{o.plan}</td>
                    <td>{o.price}</td>
                  </tr>
                ))}
                <tr>
                  <th scope="row">Invoice Jot</th>
                  <td>Pro, unlimited invoices</td>
                  <td>
                    {FALLBACK_PRICES[PRO_WEEKLY_ID]}/week · {FALLBACK_PRICES[PRO_MONTHLY_ID]}/month · {FALLBACK_PRICES[PRO_YEARLY_ID]}/year
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="fine">Prices read from each provider’s own page on December 2, 2026. They change often; check the provider before you decide. See also the <Link href="/compare">full comparison</Link>.</p>
        </section>

        <section>
          <h2>Getting paid by card</h2>
          <p>
            Optional, free plan included: clients can pay an invoice by card or Apple Pay through a secure Stripe page, and the money goes to your own Stripe account. Stripe charges its standard processing fee, plus a 1% Invoice Jot fee per card payment. There is no monthly fee. Prefer your own link? Put your Square, PayPal or Venmo link on every invoice instead.
          </p>
        </section>

        <section>
          <h2>Pricing FAQ</h2>
          {FAQS.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </section>
        <AppCta heading="Try it free: send your first invoice in a minute" />
      </main>
    </SiteShell>
  );
}
