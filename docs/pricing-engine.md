# Quote Pricing Engine

Source: https://github.com/DealPatrol/quote-pricing-engine (standalone: https://quote-pricing-engine.vercel.app)
Method: Angus The Tech Bro reel https://www.facebook.com/reel/2321003512030375

Invoice Jot already holds estimates and their outcomes. This turns past quotes into win rates by price band and a recommended price for the next estimate.

- Page: `/pricing-engine` (app/pricing-engine/page.tsx) embeds the static app at `public/tools/pricing-engine/`.
- The core logic is `public/tools/pricing-engine/lib/*.mjs` (no dependencies). Import it server-side to wire in live data later.
- To update: rebuild in the source repo (`node scripts/build.mjs`), then copy `public/` here.
