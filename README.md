# Invoice Jot

Invoice Jot is invoicing for people who also run the job: site photos become estimates, approved estimates become invoices, and clients pay on the existing pay portal. Smart Pay Score™, Stripe Checkout, QR pay links, and multi-currency stay in place.

## Stack (low cost)

| Service | Role | Cost at ~100 users |
|---------|------|-------------------|
| **Vercel** | Hosting | Free–$20/mo |
| **Supabase** | Postgres DB | Free tier |
| **Stripe** | Payments | 2.9% + 30¢ (pass-through) |
| **Frankfurter** | FX rates | Free, no API key |
| **Resend** | Email reminders | Optional, free tier |

## Features

- Dashboard with collection rate & **Smart Pay Score™**
- **Jobs** for a site, a client, and the estimates and invoices on that work
- **Estimates** with labor, materials, and other lines, build phases, and statuses draft → sent → approved → declined or converted
- **Photo-to-estimate**: upload site photos plus notes. With `ANTHROPIC_API_KEY` (and `DEMO_MODE` off) a vision model drafts the estimate. Otherwise Invoice Jot returns a structured demo draft so the screen still works
- Optional finished-job preview when `REPLICATE_API_TOKEN` is set; otherwise an original schematic
- Customer approval link at `/estimate/[token]`
- Approved estimates convert into a normal Invoice Jot invoice and use the existing pay portal
- **Change orders** that amend an approved estimate or create a follow-on invoice
- Invoices CRUD with line items, tax, recurring & late-fee rules
- **Client pay portal** (`/pay/[token]`) with QR code
- **Stripe Checkout** one-click collection
- Automated due/overdue reminders with Resend and optional late fees
- **Text-to-pay** and overdue SMS nudges (off until `SMS_ENABLED=true`)
- Revenue, collection-rate, and receivables-aging reports
- E-invoice network integrations clearly labeled as roadmap
- Stripe subscriptions and customer portal for $12 / $29 / $59 plans
- Transparent pricing: **$12 / $29 / $59** — zero per-invoice platform fees

## Local dev

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

The example enables explicit **demo mode** (`DEMO_MODE=true`) for keyless previews. Set
`DEMO_MODE=false` in production; production data uses only Prisma over Supabase Postgres.

## Production setup

1. Create a Supabase project and copy its pooled Postgres URL to `DATABASE_URL`
2. Set `DEMO_MODE=false` and run `npx prisma migrate deploy`
3. Add every variable listed in `.env.local.example`
4. Create separate Stripe Products/recurring Prices for Starter, Growth, and Scale
5. Configure Stripe webhook → `/api/webhooks/stripe` for checkout, subscription, and payment-failure events
6. Verify a Resend sending domain and set `RESEND_FROM_EMAIL`
7. Text-to-pay stays off until you set `SMS_ENABLED=true` and the Twilio variables below, and finish 10DLC or toll-free registration

Never commit real credentials. Prefer a restricted Stripe key with only the permissions this
integration needs. Stripe Tax is not enabled automatically; configure registrations in Stripe
before enabling tax collection for recurring plans.

## Text-to-pay

SMS is off unless `SMS_ENABLED=true`. With the flag unset, and with no Twilio variables, the app builds and behaves as before: the pay link still works, and no text is sent.

| Variable | Purpose |
|----------|---------|
| `SMS_ENABLED` | `true` or `1` turns texting on. Default is off. |
| `TWILIO_ACCOUNT_SID` | Twilio account that sends the texts. |
| `TWILIO_AUTH_TOKEN` | Signs outbound API calls and validates inbound webhook signatures. |
| `TWILIO_FROM_NUMBER` | E.164 sender, for example `+12565550100`. |
| `TWILIO_MESSAGING_SERVICE_SID` | Alternative to the from number (`MG...`). Used when both are set. |

Set the from number **or** the messaging service SID. On that sender, set “A message comes in” to `POST https://<your-host>/api/twilio/sms`. The route checks `X-Twilio-Signature` and rejects anything that does not match.

An owner texts an invoice’s pay link from the invoice page after confirming the customer agreed to texts. Overdue invoices that already have consent get one automatic nudge on day 1, 7, 14, and 30 after the due date. `GET /api/cron/sms-reminders` (hourly at minute 15, same `CRON_SECRET` as the email reminder job) does that send. Nothing goes out from 8:00pm to 8:00am in the customer’s timezone. If the customer has no timezone, the shop’s timezone is used, then `America/Chicago`.

Inbound `STOP` (and STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT) opts that number out for every shop immediately. Opted-out numbers are never texted. `START`, `UNSTOP`, or `YES` lifts the opt-out on a number that had already consented. `HELP` or `INFO` replies with support contact and opt-out instructions. Reply text is returned as TwiML unless `TWILIO_MESSAGING_SERVICE_SID` is set, in which case Twilio Advanced Opt-Out should answer STOP and HELP.

US local numbers cannot deliver until A2P 10DLC brand and campaign registration is approved. US toll-free numbers cannot deliver to the US or Canada until toll-free verification is approved. This repo does not buy numbers or submit that registration.

## Deploy

```bash
npm run build
```

Configured for Vercel via `vercel.json` (`framework: nextjs`).
