import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { SheetsWaitlist } from '@/components/marketing/SheetsWaitlist';
import { sheetsMarketplaceUrl } from '@/lib/sheets-public';

export const metadata: Metadata = {
  title: 'Invoice Jot for Sheets | Free add-on',
  description: 'Turn selected spreadsheet rows into a clean invoice Doc or PDF in your Drive. Optional pay link. Free, with no paid APIs.',
  alternates: { canonical: '/sheets' },
};

const COLUMNS = ['Client', 'Email', 'Description', 'Qty', 'Rate', 'Due date', 'Notes'];

export default function SheetsPage() {
  const installUrl = sheetsMarketplaceUrl();
  return (
    <SiteShell>
      <main className="wrap">
        <div className="hero">
          <div>
            <div className="eyebrow">Free Google Sheets add-on</div>
            <h1>Rows in. Invoice out.</h1>
            <p className="lead">Select the client, the line items, and the due date. Invoice Jot makes a clean invoice in your Drive, as a Doc, a PDF, or both.</p>
            <div className="cta-row">
              {installUrl
                ? <a className="btn" href={installUrl} rel="noopener">Install free</a>
                : <a className="btn" href="#waitlist">Install free</a>}
              <a className="btn ghost" href="#how">See how it works</a>
            </div>
            <p className="fine">
              {installUrl
                ? 'Free on the Marketplace. No card. The invoice file stays in your Drive.'
                : 'The Marketplace listing is not live yet. Install free takes you to the list, and we email the install link the day Google approves it.'}
            </p>
          </div>
          <SheetsWaitlist />
        </div>

        <section id="how">
          <div className="eyebrow">How it works</div>
          <h2>Three steps, from the sheet you already have.</h2>
          <div className="grid3">
            <div className="step"><div className="num">1</div><h3>Select the rows</h3><p>One row or a whole client. Same client and same due date become one invoice. Different clients become separate invoices.</p></div>
            <div className="step"><div className="num">2</div><h3>Pick Doc or PDF</h3><p>Classic ledger or compact receipt. The file lands in an Invoice Jot folder the add-on creates in your Drive.</p></div>
            <div className="step"><div className="num">3</div><h3>Pay link, if you want it</h3><p>Paste a link key from Invoice Jot Settings. Check the box, and the invoice includes a page your client can pay.</p></div>
          </div>
        </section>

        <section>
          <div className="eyebrow">The sheet</div>
          <h2>Use the column names you already mean.</h2>
          <div className="card" style={{ overflowX: 'auto' }}>
            <table className="sheet">
              <thead>
                <tr>{COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr>
              </thead>
              <tbody>
                <tr>
                  <td>Northside Cafe</td>
                  <td>owner@example.com</td>
                  <td>Monthly bookkeeping</td>
                  <td>1</td>
                  <td>180</td>
                  <td>2026-12-17</td>
                  <td>Net 14</td>
                </tr>
                <tr>
                  <td>Northside Cafe</td>
                  <td>owner@example.com</td>
                  <td>Sales tax filing</td>
                  <td>1</td>
                  <td>75</td>
                  <td>2026-12-17</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="fine">An Amount column works when you do not have Qty and Rate. Your business name, tax percent, and your own Stripe, Square, or PayPal link are saved in the add-on settings on your Google account.</p>
        </section>

        <section>
          <div className="eyebrow">What it can touch</div>
          <h2>The open sheet, and the files it creates.</h2>
          <div className="grid2">
            <div className="feature"><h3>This spreadsheet only</h3><p>Invoice Jot reads the rows you select in the sheet you have open. It does not browse your other spreadsheets.</p></div>
            <div className="feature"><h3>Files it creates</h3><p>The Doc, the PDF, and the Invoice Jot folder. It does not open the rest of your Drive.</p></div>
            <div className="feature"><h3>No mailbox, no paid API</h3><p>It does not read Gmail. Making the file does not call a paid service. The add-on is free to run.</p></div>
            <div className="feature"><h3>Pay links are opt-in</h3><p>Client, lines, and total are sent to Invoice Jot only when you check the pay-link box and you have saved a link key.</p></div>
          </div>
        </section>

        <section id="faq">
          <div className="eyebrow">FAQ</div>
          <h2>Before you install.</h2>
          <details>
            <summary>Does it cost anything?</summary>
            <p>The add-on is free. Invoice Jot plans on the web are separate and unchanged. The add-on does not take a cut of a payment your client makes.</p>
          </details>
          <details>
            <summary>Where do the invoices go?</summary>
            <p>Into a folder named Invoice Jot in your Drive. You can open the Doc or the PDF from the sidebar. PDF-only throws the working Doc in the trash after the PDF is saved.</p>
          </details>
          <details>
            <summary>Do I need an Invoice Jot account?</summary>
            <p>Not for the Doc or PDF. You need an account only for the optional pay link. Create a link key in Settings, paste it into the add-on, and check the box when you want one.</p>
          </details>
          <details>
            <summary>What does Google require on this page?</summary>
            <p>
              A public privacy policy and terms. They are here:{' '}
              <Link href="/privacy#sheets">Privacy Policy</Link>
              {' '}and{' '}
              <Link href="/terms#sheets">Terms of Use</Link>.
              The install button stays a placeholder until the Marketplace listing is approved.
            </p>
          </details>
        </section>

        <section className="closing">
          <div className="eyebrow">Invoice Jot</div>
          <h2>The quote you already typed, as an invoice.</h2>
          <div className="cta-row" style={{ justifyContent: 'center' }}>
            {installUrl
              ? <a className="btn" href={installUrl} rel="noopener">Install free</a>
              : <a className="btn" href="#waitlist">Install free</a>}
            <Link className="btn ghost" href="/privacy#sheets">Privacy</Link>
            <Link className="btn ghost" href="/terms#sheets">Terms</Link>
          </div>
        </section>
      </main>
    </SiteShell>
  );
}
