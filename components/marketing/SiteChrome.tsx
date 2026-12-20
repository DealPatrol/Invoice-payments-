import Link from 'next/link';
import { FREE_TOOLS } from '@/lib/seo/site';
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
          <Link className="keep" href="/free-invoice-generator">Free invoice</Link>
          <Link href="/#tools">Free tools</Link>
          <Link className="web-only" href="/pricing">Pricing</Link>
          <Link className="signin" href="/login">Sign in</Link>
          <Link className="btn small keep" href="/login?signup=1">Start free</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <p><b>Invoice Jot</b>: make the invoice on site, and let clients pay with one tap.</p>
            <p><Link className="btn small" href="/login?signup=1">Start free, no card</Link></p>
          </div>
          <nav aria-label="Free tools">
            <b>Free tools</b>
            {FREE_TOOLS.map((t) => (
              <Link key={t.path} href={t.path}>{t.name}</Link>
            ))}
            <Link href="/sheets">Google Sheets add-on</Link>
          </nav>
          <nav aria-label="Invoice Jot">
            <b>Invoice Jot</b>
            <span className="web-only"><Link href="/pricing">Pricing</Link></span>
            <Link href="/compare">Compare</Link>
            <Link href="/quickbooks-alternative-for-self-employed">QuickBooks alternative</Link>
            <Link href="/glossary">Glossary</Link>
            <Link href="/support">Support</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
        © {new Date().getFullYear()} Invoice Jot · Estimates are drafts you review before sending; nothing here is legal or tax advice.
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
