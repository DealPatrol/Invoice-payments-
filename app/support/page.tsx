import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { FOUNDING_PROMO_CODE, LAB_PLANS } from '@/lib/config';
import { TRIAL_DAYS } from '@/lib/lab-plan';
import { supportEmail } from '@/lib/legal';
import { SITE_URL } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Support | Invoice Jot',
  description: 'FAQ, how Invoice Jot billing and the free Pro trial work, and how to email support.',
  alternates: { canonical: `${SITE_URL}/support` },
};

export default function SupportPage() {
  const email = supportEmail();
  const free = LAB_PLANS.find((plan) => plan.id === 'free');
  const solo = LAB_PLANS.find((plan) => plan.id === 'solo');
  const pro = LAB_PLANS.find((plan) => plan.id === 'pro');
  const faqs = supportFaqs(email, free?.aiEstimatesPerMonth ?? 0);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };

  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="wrap" style={{ maxWidth: 760, padding: '48px 24px 72px' }}>
        <div className="eyebrow">Help</div>
        <h1 style={{ fontSize: 40, margin: '8px 0 6px' }}>Support</h1>
        <p className="muted">
          Questions about your account, a plan, or a document you sent. Email{' '}
          <a href={`mailto:${email}`}>{email}</a>.
        </p>

        <h2 style={{ fontSize: 24, marginTop: 32 }}>How billing and the trial work</h2>
        <p>
          Creating an account starts {TRIAL_DAYS} days of Pro. No card is collected at sign-up, and this app does not start a Stripe subscription then.
          The {TRIAL_DAYS} days are counted from the account&apos;s creation time. While they last, and you do not already have a paid Solo or Pro subscription, the account is treated as Pro.
        </p>
        <p>The prices and included features in the app are:</p>
        <ul>
          {LAB_PLANS.map((plan) => (
            <li key={plan.id}>
              <b>{plan.name}</b> (${plan.price}{plan.price > 0 ? '/mo' : ''}): {plan.features.join('; ')}.
              {plan.note ? ` ${plan.note}` : ''}
            </li>
          ))}
        </ul>
        <p>
          Checkout for Solo and Pro is on the <Link href="/pricing">pricing page</Link>, which opens a Stripe Payment Link.
          This app does not set a trial on that link and does not schedule a charge for day 15.
          When Stripe reports the checkout as complete, the account is set to that plan with subscription status active.
          If you check out before you have an account, the plan is held for that email and attached when you sign up with the same address.
          Later Stripe subscription updates are copied onto the account, including trialing, past due, and canceled.
        </p>
        <p>
          A status of active, trialing, or past due keeps Solo or Pro, and it takes precedence over the sign-up trial.
          A failed invoice payment is stored as past due, so the paid plan stays until Stripe ends the subscription.
          Canceled, expired, and inactive do not keep a paid plan. After the {TRIAL_DAYS} days, an account without one of those paid statuses is Free.
          You are not locked out: manual estimates and invoices stay available, and estimates you already made stay on the account.
          Photo estimates reset at the start of each calendar month (UTC). {free?.name} includes {free?.aiEstimatesPerMonth} a month, {solo?.name} {solo?.aiEstimatesPerMonth}, and {pro?.name} has no monthly cap in the app (the plan describes that as fair use).
        </p>
        <p>
          The pricing page also links to Pro checkout with the promo code {FOUNDING_PROMO_CODE} filled in.
          That page describes the founding offer as Pro at $19/mo for the first 12 months, for the first 25 shops.
          Stripe applies the code. The Solo and Pro prices above do not change.
        </p>
        <p>
          On the web, <b>Settings → Manage billing</b> opens Stripe&apos;s customer portal once this account has a Stripe customer, which happens after a web checkout.
          Until then there is no portal to open, and the trial simply ends. Canceling in the portal, or deleting the account, stops the web subscription.
          Deleting the account also deletes the business records in Invoice Jot. It does not cancel an App Store subscription.
        </p>
        <p>
          On iPhone, Pro is billed by Apple. The StoreKit configuration in this app lists a monthly subscription at $29.99 and a yearly subscription at $299.99, each with a two-week free introductory offer.
          The paywall shows the price and period Apple returns for that Apple ID, including the introductory offer when Apple says it applies.
          A verified active App Store subscription sets the account to Pro. When it expires, that Pro access ends unless a Stripe subscription is still active on the account.
          Cancel the App Store subscription in iOS Settings → Apple ID → Subscriptions.
        </p>
        <p>
          Money a client pays on your invoice goes to the payment link you added (Stripe, Square, PayPal, or another provider). Invoice Jot does not take a cut of those payments.
          The Google Sheets add-on is free and does not change your plan or these prices.
        </p>

        <h2 style={{ fontSize: 24, marginTop: 32 }}>FAQ</h2>
        {faqs.map((item) => (
          <details key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}

        <h2 style={{ fontSize: 24, marginTop: 32 }}>Contact</h2>
        <p>
          Email <a href={`mailto:${email}`}>{email}</a>. For how data is stored and deleted, see the <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of Use</Link>.
        </p>
      </main>
    </SiteShell>
  );
}

function supportFaqs(email: string, freePhotoEstimates: number): Array<{ q: string; a: string }> {
  return [
    {
      q: 'Does Invoice Jot decide my prices?',
      a: 'No. A photo estimate drafts the lines, quantities, and labor hours. Prices come from your price book and your settings. If an item is not in the book, the line is marked "needs your price" instead of guessed. You review the draft before you send it. Nothing in the app is legal or tax advice.',
    },
    {
      q: 'Do I need a card to start?',
      a: `No. A new account gets ${TRIAL_DAYS} days of Pro from the time it is created. Sign-up does not collect a card.`,
    },
    {
      q: 'What happens when the trial ends?',
      a: `If you have not completed Solo or Pro checkout, the account becomes Free when the ${TRIAL_DAYS} days are over. Manual estimates and invoices stay unlimited. Photo estimates drop to ${freePhotoEstimates} per calendar month (UTC). You can still open the estimates and invoices you already made.`,
    },
    {
      q: 'How do I keep Pro or switch to Solo?',
      a: 'Open the pricing page and complete the Stripe checkout for that plan, using the same email as your account. The app records the plan when Stripe reports that the checkout completed. It does not bill you on a timer of its own.',
    },
    {
      q: 'How do I cancel?',
      a: 'On the web, Settings → Manage billing opens the Stripe customer portal when this account has one. You can cancel there. Deleting the account cancels the web subscription and deletes your Invoice Jot data. An App Store subscription is canceled in iOS Settings → Apple ID → Subscriptions, and deleting the account does not cancel it.',
    },
    {
      q: 'What if a payment fails?',
      a: 'A failed subscription invoice is stored as past due. Past due still counts as the paid plan. The paid plan ends when Stripe reports the subscription canceled or deleted, or when an App Store subscription expires and there is no active Stripe subscription on the account.',
    },
    {
      q: 'How do my clients pay me?',
      a: 'Add your own payment link in settings. It shows on the invoice, and the payment goes to you. Invoice Jot does not take a percentage of it.',
    },
    {
      q: 'Is the Google Sheets add-on a paid plan?',
      a: 'No. The add-on is free. It does not change your web plan or the prices on the pricing page. A pay link inside the add-on is optional.',
    },
    {
      q: 'How do I reach a person?',
      a: `Email ${email}. Include the email on your account if the question is about billing.`,
    },
  ];
}
