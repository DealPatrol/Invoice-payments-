import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/marketing/SiteChrome';
import { LEGAL_UPDATED, supportEmail } from '@/lib/legal';
import { SITE_URL } from '@/lib/seo/site';

export const metadata: Metadata = {
  title: 'Privacy Policy | Invoice Jot',
  description: 'What Invoice Jot collects, why, who processes it, and how to delete it.',
  alternates: { canonical: `${SITE_URL}/privacy` },
};

export default function PrivacyPage() {
  const email = supportEmail();
  return (
    <SiteShell>
      <main className="wrap" style={{ maxWidth: 760, padding: '48px 24px 72px' }}>
        <div className="eyebrow">Legal</div>
        <h1 style={{ fontSize: 40, margin: '8px 0 6px' }}>Privacy Policy</h1>
        <p className="fine">Last updated {LEGAL_UPDATED}. Applies to invoicejot.com (also served at invoice-payments-two.vercel.app), the Invoice Jot iPhone app, and the Invoice Jot Google Sheets add-on.</p>

        <h2 style={{ fontSize: 24, marginTop: 32 }}>What we collect</h2>
        <ul>
          <li><b>Your account:</b> name, email address and a hashed password.</li>
          <li><b>Your business records:</b> business profile and logo, clients&apos; names, emails, phone numbers and addresses, estimates, invoices, jobs, change orders, price book, and payment records you enter or receive.</li>
          <li><b>Job-site photos</b> you choose to upload for photo estimates.</li>
          <li><b>Subscription status:</b> your plan, and Stripe or App Store transaction identifiers. We never see or store full card numbers.</li>
        </ul>
        <p>We use this data only to run Invoice Jot for you. We do not sell it, show ads, or track you across other apps and websites.</p>

        <h2 style={{ fontSize: 24, marginTop: 32 }}>Service providers</h2>
        <ul>
          <li>Vercel (hosting) and Supabase (Postgres database) store and serve the app and your records.</li>
          <li>Stripe processes web subscriptions and, if you turn it on, your clients&apos; online invoice payments.</li>
          <li>Apple processes App Store subscriptions bought in the iPhone app.</li>
          <li>Resend or AgentMail deliver invoice and reminder emails you choose to send.</li>
          <li>Twilio delivers invoice and payment texts only when texting is turned on and the customer has agreed. Mobile numbers and opt-out status are not sold or shared with third parties for their marketing.</li>
          <li>Anthropic analyzes job-site photos you submit to draft a photo estimate; photos are sent only when you request an estimate. If enabled, Replicate renders an optional finished-job preview image.</li>
        </ul>

        <h2 style={{ fontSize: 24, marginTop: 32 }}>On your iPhone</h2>
        <p>The iPhone app keeps a copy of your recent clients and invoices, and any offline drafts, on the device so they work without a connection.
          Face ID or passcode checks are performed by iOS; Invoice Jot never receives biometric data. Reminder notifications are scheduled locally and never include amounts.</p>

        <h2 id="sheets" style={{ fontSize: 24, marginTop: 32 }}>Google Sheets add-on</h2>
        <p>The add-on runs in your Google account. It reads the rows you select in the spreadsheet you have open, and it creates the invoice Doc, PDF, and Invoice Jot folder you ask for. Settings you type (business name, tax percent, payment link, and an optional link key) are stored with Google as add-on user properties. Other people who can open the spreadsheet cannot read those settings.</p>
        <p>Invoice Jot&apos;s servers do not receive the spreadsheet. They receive an invoice (client, email, line items, amounts, tax, due date) only if you paste a link key from Settings and check the pay-link box. That key can create invoices on your account. It cannot see a card number or change your plan. You can revoke it in Settings.</p>
        <p>If you join the waitlist on <Link href="/sheets">the Sheets page</Link>, we store that email address so we can send the Marketplace install link. We do not sell it or use it for ads. Ask us to delete it with the contact below.</p>
        <p>Invoice Jot&apos;s use of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements. We use that data to make the invoice you requested, not for advertising, and not to sell.</p>

        <h2 style={{ fontSize: 24, marginTop: 32 }}>Text messages</h2>
        <p>If you text a pay link, we store the mobile number, the fact that you confirmed the customer agreed, and the time. Customers can reply STOP to opt out or HELP for help. We keep the opt-out even if you delete your account, so that number is not texted again. Message frequency varies, about 1 to 4 texts per invoice. Message and data rates may apply. Consent is not required to pay an invoice.</p>

        <h2 style={{ fontSize: 24, marginTop: 32 }}>Your clients</h2>
        <p>Clients who open an invoice, estimate or portal link you send see only the documents you shared with them. You are responsible for having a basis to store your clients&apos; contact details.</p>

        <h2 style={{ fontSize: 24, marginTop: 32 }}>Retention and deletion</h2>
        <p>Your data is kept while your account is open. You can delete your account and all of its data at any time in <b>Settings &gt; Delete account</b> (web or iPhone app).
          Deletion is immediate and cancels any web subscription; App Store subscriptions must be cancelled in iOS Settings &gt; Apple ID &gt; Subscriptions.</p>

        <h2 style={{ fontSize: 24, marginTop: 32 }}>Contact</h2>
        <p>Questions or requests: <a href={`mailto:${email}`}>{email}</a>, or the <Link href="/support">support page</Link>.</p>
        <p className="fine"><Link href="/terms">Terms of Use</Link></p>
      </main>
    </SiteShell>
  );
}
