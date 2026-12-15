import Link from 'next/link';
import './marketing.css';

export function SiteHeader() {
  return (
    <header className="top">
      <div className="wrap">
        <Link className="logo" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" width={28} height={28} />
          Invoice <span>Jot</span>
        </Link>
        <nav className="links" aria-label="Site">
          <Link href="/#how">How it works</Link>
          <Link href="/#features">Features</Link>
          <Link href="/books">Books</Link>
          <Link href="/bank-statement-converter">Convert</Link>
          <Link className="keep" href="/free-invoice-generator">Invoice</Link>
          <Link className="web-only" href="/pricing">Pricing</Link>
          <Link href="/#faq">FAQ</Link>
          <Link className="keep" href="/sheets">Sheets</Link>
          <Link className="signin" href="/login">Sign in</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <div className="wrap">
        © {new Date().getFullYear()} Invoice Jot · Estimates are drafts you review before sending; nothing here is legal or tax advice. ·{' '}
        <span className="web-only"><Link href="/pricing">Pricing</Link> · </span><Link href="/books">Books</Link> · <Link href="/bank-statement-converter">Statement converter</Link> · <Link href="/invoice-payment-reminders">Payment reminders</Link> · <Link href="/schedule-c-categories">Schedule C lookup</Link> · <Link href="/quickbooks-alternative-for-self-employed">QuickBooks alternative</Link> · <Link href="/free-invoice-generator">Free invoice</Link> · <Link href="/sheets">Sheets</Link> · <Link href="/support">Support</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> · <Link href="/login">Sign in</Link>
      </div>
    </footer>
  );
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="il-site">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}
