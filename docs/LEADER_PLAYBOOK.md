# Leader playbook: Invoice Laboratory / Invoice Jot vs Jobber (Nov 29, 2026)

## Leader moves
- Jobber: 100,000+ customers (May 2026), ~$150M revenue in 2023 (Sacra estimate). https://sacra.com/c/jobber/
- 14-day free trial of the Grow plan, **no credit card**, nothing deleted when it expires. https://www.getjobber.com/faq/
- Price anchors from $29/mo (annual) up to $399; heavy limited-time discounts (up to 50% off). https://www.getjobber.com/pricing/
- Proof on the homepage: "100K+ businesses", "44% revenue growth on average in first year". https://www.getjobber.com/

## What Invoice Laboratory already matches
Free plan (3 photo estimates/mo), 14-day Pro trial, founding price $19/mo for the first 25 shops, live Stripe links.

## Gaps
1. Trial needs a card ("Card required, no charge until day 15"). Jobber's doesn't.
2. Name split: invoicejot.com shows "Invoice Laboratory" while the iOS app (PR #28) is "Invoice Jot".
3. No proof section yet (no customers), no traffic channel.

## Proposed for Cole's approval
- Make the Pro trial no-card (Stripe Payment Link `payment_method_collection: if_required` + `trial_period_days: 14`).
- Pick one name for the domain and the app.
