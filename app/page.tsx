import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { PricingCards } from '@/components/marketing/PricingCards';
import { JsonLd } from '@/components/seo/JsonLd';
import { MoreFreeTools } from '@/components/seo/ToolFunnel';
import { LAB_PLANS, foundingPilotLink } from '@/lib/config';
import { SITE_NAME, SITE_URL, faqJsonLd } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Invoice Jot | Invoice from the job, get paid with one tap',
  description:
    'Invoicing for contractors and service pros. Make an itemized invoice on your phone, add your own Stripe, Square or PayPal link, and let clients pay with one tap. Free to start, no card.',
  alternates: { canonical: `${SITE_URL}/` },
  openGraph: {
    title: 'Invoice Jot | Invoice from the job, get paid with one tap',
    description: 'Make the invoice on site. Your client taps Pay. Free to start, no card.',
    url: `${SITE_URL}/`,
    type: 'website',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Invoice Jot' }],
  },
};

const FAQS = [
  { q: 'How do I get paid?', a: 'Add your own payment link (Stripe, Square, PayPal and so on) in settings. It shows as a Pay button on your invoices, and the money goes to you, not to us. Built-in card payouts are on the roadmap.' },
  { q: 'Does the app decide my prices?', a: 'No. The draft works out the lines, quantities and labor hours. Prices come from your price book and your settings. If an item isn’t in your book, the line is marked “needs your price” instead of guessed.' },
  { q: 'How accurate is it?', a: 'As accurate as your price book, plus a draft you always review before sending. We’ll only publish accuracy numbers once we’ve measured them on real jobs.' },
  { q: 'Which trades does it work for?', a: 'Service-call and small-job work: HVAC, plumbing, electrical, handyman, landscaping, fencing, painting and small roofing repairs.' },
  { q: 'Is there an iPhone app?', a: 'Invoice Jot runs in your phone’s browser today and can be added to your home screen. A native iOS app is next.' },
  { q: 'What happens after the Pro trial?', a: 'No card is needed to start. If you add a card during the trial, it is charged on day 15 unless you cancel. If you don’t, Pro ends on day 15 and you drop to Free. You can cancel anytime. You’re never locked out of your own estimates and invoices.' },
  { q: 'Can I cancel?', a: 'Yes, anytime. Your plan stays active until the end of the period you paid for.' },
];

const APP_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  description: 'Invoices and estimates for contractors and service pros, with your own payment link on every invoice.',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Any (web browser)',
  offers: LAB_PLANS.map((p) => ({ '@type': 'Offer', name: p.name, price: String(p.price), priceCurrency: 'USD' })),
  publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
};

const LAYOUTS = [
  ['01-classic-ledger', 'Classic Ledger'],
  ['02-modern-minimal', 'Modern Minimal'],
  ['03-bold-trade-header', 'Bold Trade Header'],
  ['04-photo-forward-estimate', 'Photo-Forward Estimate'],
  ['05-good-better-best', 'Good · Better · Best'],
  ['06-compact-receipt', 'Compact Receipt'],
  ['07-itemized-materials-labor', 'Materials + Labor'],
  ['08-change-order', 'Change Order'],
] as const;

export default function HomePage() {
  return (
    <SiteShell>
      <JsonLd data={APP_JSON_LD} />
      <JsonLd data={faqJsonLd(FAQS)} />
      <main className="wrap">
        <div className="hero">
          <div>
            <div className="eyebrow">Invoicing for HVAC, plumbing, electrical, handyman &amp; landscaping pros</div>
            <h1>Invoice from the driveway. Get paid with <em>one tap</em>.</h1>
            <p className="lead">Make an itemized invoice on your phone before you leave the job. Your client taps Pay on your own Stripe, Square or PayPal link, and the money goes straight to you.</p>
            <div className="cta-row">
              <Link className="btn" href="/login?signup=1">Start free, no card</Link>
            </div>
            <p className="fine">Just need one invoice? <Link href="/free-invoice-generator">Make it here with no account</Link>. Free plan: unlimited invoices and estimates. Try Pro free for 14 days. <Link href="/pricing">See plans</Link>.</p>
          </div>
          <div className="card" aria-label="Example estimate">
            <div className="est-head"><b>Estimate EST-0142</b><span className="muted">Condenser fan motor</span></div>
            <div className="line"><span>Diagnostic / service call <span className="badge b-book">YOUR BOOK</span></span><span>1 visit</span></div>
            <div className="line"><span>Condenser fan motor, 1/4 HP <span className="badge b-book">YOUR BOOK</span></span><span>1 ea</span></div>
            <div className="line"><span>Run capacitor 5 µF <span className="badge b-book">YOUR BOOK</span></span><span>1 ea</span></div>
            <div className="line"><span>Labor <span className="badge b-def">YOUR RATE</span></span><span>1.5 hr</span></div>
            <div className="line"><span>Fan blade (if bent) <span className="badge b-need">NEEDS YOUR PRICE</span></span><span>1 ea</span></div>
            <p className="fine" style={{ marginTop: 14 }}>Sample layout only, not a real customer. Invoice Jot fills in the lines and quantities; prices come from your price book and settings. Anything it can&apos;t match is flagged for you, never guessed.</p>
          </div>
        </div>

        <section>
          <div className="eyebrow">The problem</div>
          <h2>Paperwork eats your evenings. Late payers eat your cash.</h2>
          <div className="grid2 problem">
            <ul className="plain">
              <li>You write the quote at the kitchen table after a 10-hour day, and the client has already called someone else.</li>
              <li>Generic invoice apps make you type every line, every time.</li>
              <li>Clients say the check is in the mail, and you spend weeks chasing it by text.</li>
            </ul>
            <ul className="plain">
              <li>&quot;Market price&quot; guesses can come in under what the work really costs in your town, and you eat the difference.</li>
              <li>Clients change their minds. You need change orders, not a fresh start.</li>
            </ul>
          </div>
        </section>

        <section id="how">
          <div className="eyebrow">How it works</div>
          <h2>Three steps, one visit.</h2>
          <div className="grid3">
            <div className="step"><div className="num">1</div><h3>Snap &amp; say, or just type</h3><p>Type the lines, or take a few photos and describe the job: &quot;Fan motor&apos;s seized, cap&apos;s swollen.&quot; Invoice Jot drafts the lines from your price book.</p></div>
            <div className="step"><div className="num">2</div><h3>Review the draft</h3><p>You get grouped line items with quantities and labor hours, priced from your book. Anything it can&apos;t price is flagged for you.</p></div>
            <div className="step"><div className="num">3</div><h3>Send, approve, get paid</h3><p>Text the link. Your client approves on their phone, one tap turns it into the invoice, and the Pay button sends the money to you.</p></div>
          </div>
        </section>

        <section id="features">
          <div className="eyebrow">Features</div>
          <h2>Everything a one-truck shop needs. Nothing it doesn&apos;t.</h2>
          <div className="grid3">
            <div className="feature"><h3>Your price book, front and center</h3><p>Add your parts and services once with your prices. Estimates pull from it, and lines it can&apos;t match show &quot;needs your price&quot;.</p></div>
            <div className="feature"><h3>Five-number setup</h3><p>Labor rate, trip fee, markup, minimum job and tax rate. That&apos;s the whole onboarding.</p></div>
            <div className="feature"><h3>Good / Better / Best</h3><p>Offer three options in one estimate. The client picks, and the total follows their choice.</p></div>
            <div className="feature"><h3>Never lose a draft</h3><p>Invoice Studio saves as you type on your device, then syncs to your account when you&apos;re signed in.</p></div>
            <div className="feature"><h3>Change orders</h3><p>Client added a second bath fan? Make a change order on the approved estimate, then fold it in or invoice the difference.</p></div>
            <div className="feature"><h3>Get paid your way</h3><p>Put your own Stripe, Square or PayPal payment link on every invoice so the Pay button sends money straight to you.</p></div>
            <div className="feature"><h3>Jobs &amp; photos</h3><p>Keep each job&apos;s site, photos, estimates and invoices together in one place.</p></div>
            <div className="feature"><h3>Overdue tracking</h3><p>See what&apos;s unpaid and what&apos;s waiting on approval at a glance. <Link href="/invoice-payment-reminders">Turn on payment reminders</Link> for an invoice and Invoice Jot emails at 3, 7, and 14 days past due.</p></div>
            <div className="feature"><h3>8 invoice layouts</h3><p>Classic Ledger, Modern Minimal, Bold Trade Header, Compact Receipt, Itemized, Editorial, Mono and Modern, all in your own accent color.</p></div>
          </div>
        </section>

        <section id="layouts">
          <div className="eyebrow">Invoice &amp; estimate layouts</div>
          <h2>Paperwork that looks like you charge what you&apos;re worth.</h2>
          <div className="layouts">
            {LAYOUTS.map(([file, name]) => (
              <figure key={file}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/layouts/${file}.webp`} alt={`${name} layout with sample data`} loading="lazy" width={480} height={621} />
                <figcaption>{name}</figcaption>
              </figure>
            ))}
          </div>
          <p className="fine">Design previews with sample data. Photos, Good/Better/Best options and change orders appear on the page your client approves; invoices print in any of the 8 layouts.</p>
        </section>

        <section id="pricing">
          <div className="eyebrow">Pricing</div>
          <h2>Fair, flat, and cheaper than the big names.</h2>
          <PricingCards />
          <p className="fine" style={{ marginTop: 18 }}>Invoice Jot takes no cut of your payments. Your payment provider&apos;s standard processing fees apply.</p>
        </section>

        <section id="faq">
          <div className="eyebrow">FAQ</div>
          <h2>Straight answers.</h2>
          {FAQS.map((f) => (
            <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
          ))}
        </section>

        <section className="closing" id="pilot">
          <div className="eyebrow">Built in Hanceville, Alabama for the trades</div>
          <h2>Send the invoice before you leave the driveway.</h2>
          <p className="muted">Start free with no card. Founding pilot for the first 25 shops: Pro at $19/mo for your first 12 months.</p>
          <div className="cta-row" style={{ justifyContent: 'center' }}>
            <Link className="btn" href="/login?signup=1">Start free, no card</Link>
            <a className="btn ghost" href={foundingPilotLink()} rel="noopener">Join the founding pilot</a>
          </div>
        </section>

        <MoreFreeTools current="/" />
      </main>
    </SiteShell>
  );
}
