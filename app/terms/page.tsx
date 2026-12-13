import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { LEGAL_UPDATED, supportEmail } from '@/lib/legal';
import { APPLE_STANDARD_EULA_URL } from '@/lib/native/iap';
import { SITE_URL } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Terms of Use | Invoice Jot',
  description: 'Terms for using Invoice Jot on the web and on iPhone.',
  alternates: { canonical: `${SITE_URL}/terms` },
};

export default function TermsPage() {
  const email = supportEmail();
  return (
    <SiteShell>
      <main className="wrap" style={{ maxWidth: 760, padding: '48px 24px 72px' }}>
        <div className="eyebrow">Legal</div>
        <h1 style={{ fontSize: 40, margin: '8px 0 6px' }}>Terms of Use</h1>
        <p className="fine">Last updated {LEGAL_UPDATED}.</p>
        <p>Invoice Jot helps contractors write estimates and invoices and collect payment from their own clients. Estimates are drafts you review before sending; nothing in the app is legal or tax advice.</p>
        <h2 style={{ fontSize: 24, marginTop: 32 }}>Subscriptions</h2>
        <ul>
          <li><b>Web:</b> Solo ($19/mo) and Pro ($29/mo) are billed monthly by Stripe and renew until you cancel. Change plan, update your card or cancel any time from Settings &gt; Manage billing, or the link in your Stripe receipt. After you cancel, your plan stays active until the end of the period you already paid for. Payments are not prorated or refunded for a period that has already started, but if you were charged in error or something went wrong, email us and we will make it right.</li>
          <li><b>iPhone app:</b> Invoice Jot Pro is an auto-renewing App Store subscription billed to your Apple ID. It renews unless cancelled at least 24 hours before the end of the period; manage it in iOS Settings &gt; Apple ID &gt; Subscriptions. Apple&apos;s <a href={APPLE_STANDARD_EULA_URL}>Licensed Application End User License Agreement</a> also applies to the app.</li>
        </ul>
        <h2 style={{ fontSize: 24, marginTop: 32 }}>Your clients&apos; payments</h2>
        <p>Payments your clients make on your invoices go to you through your own payment provider. Invoice Jot takes no cut and is not a party to those transactions.</p>
        <h2 id="sheets" style={{ fontSize: 24, marginTop: 32 }}>Google Sheets add-on</h2>
        <p>The Sheets add-on is free. It makes an invoice file in your own Google Drive from rows you select. You are responsible for the amounts, for reviewing the file before you send it, and for having a basis to use your clients&apos; names and emails that are already in the sheet. Google&apos;s terms also apply to Sheets and Drive.</p>
        <p>A pay link is optional. When you turn it on, Invoice Jot creates an invoice on your account and marks it sent so the pay page works. Your web plan and prices do not change because you used the add-on. The waitlist on the Sheets page is a request for the install link, not a purchase.</p>
        <p>We can change or discontinue the add-on. Files already in your Drive stay yours.</p>
        <h2 style={{ fontSize: 24, marginTop: 32 }}>Text messages</h2>
        <p>Invoice and payment texts are optional. You may send them only to customers who agreed to receive them. Message frequency varies (about 1 to 4 messages per invoice). <b>Message and data rates may apply. Reply STOP to opt out. Reply HELP for help.</b> Carriers are not liable for delayed or undelivered messages. Consent is not a condition of paying an invoice. US texts require your sending number to be registered (A2P 10DLC for a local number, or toll-free verification for a toll-free number) before carriers will deliver them.</p>
        <h2 style={{ fontSize: 24, marginTop: 32 }}>Your account</h2>
        <p>Keep your password private. You can delete your account at any time in Settings. See the <Link href="/privacy">Privacy Policy</Link> for how data is handled.</p>
        <p>Contact: <a href={`mailto:${email}`}>{email}</a>, or the <Link href="/support">support page</Link>.</p>
      </main>
    </SiteShell>
  );
}
