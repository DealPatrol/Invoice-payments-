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
- Opt-in overdue reminders (off on each invoice until you turn them on; default 3, 7, and 14 days past due) via Resend when `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are set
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

Never commit real credentials. Prefer a restricted Stripe key with only the permissions this
integration needs. Stripe Tax is not enabled automatically; configure registrations in Stripe
before enabling tax collection for recurring plans.

## Deploy

```bash
npm run build
```

Configured for Vercel via `vercel.json` (`framework: nextjs`).
