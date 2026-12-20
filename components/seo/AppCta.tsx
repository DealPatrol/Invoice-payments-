import Link from 'next/link';
import { appStoreId, appStoreUrl } from '@/lib/seo/site';

/**
 * Closing call to action on public pages. The one primary action is a free web account (no card);
 * the App Store button only shows once the iPhone app is live, otherwise the free generator is offered.
 */
export function AppCta({
  heading = 'Make the invoice. Get paid by tap.',
  hideGenerator = false,
}: {
  heading?: string;
  hideGenerator?: boolean;
}) {
  const appLive = appStoreId() !== null;
  return (
    <section className="closing">
      <h2>{heading}</h2>
      <p className="lead" style={{ margin: '0 auto 22px' }}>
        Free Invoice Jot account: unlimited estimates and invoices, saved clients, and your own Stripe, Square or PayPal link on every invoice so clients pay with one tap. No card needed.
      </p>
      <div className="cta-row" style={{ justifyContent: 'center' }}>
        <Link className="btn" href="/login?signup=1">
          Start free, no card
        </Link>
        {appLive ? (
          <a className="btn ghost web-only" href={appStoreUrl()}>
            Download on the App Store
          </a>
        ) : hideGenerator ? null : (
          <Link className="btn ghost" href="/free-invoice-generator">
            Make one invoice, no account
          </Link>
        )}
      </div>
    </section>
  );
}
