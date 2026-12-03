# Invoice Jot for Google Sheets — listing copy and how to publish

This repository is Invoice Jot, the app at `https://invoice-payments-two.vercel.app`. Older notes in the repo still say InvoiceOS or Invoice Laboratory. The add-on uses the live name, Invoice Jot.

The add-on source is in `/sheets-addon` (Apps Script, with clasp). Nothing in this change publishes the listing, submits OAuth verification, or changes plan prices or Stripe settings. Cole does those steps below, by hand, when he is ready.

Public pages reviewers will open:

- Listing homepage: `https://invoice-payments-two.vercel.app/sheets`
- Privacy policy: `https://invoice-payments-two.vercel.app/privacy#sheets`
- Terms of use: `https://invoice-payments-two.vercel.app/terms#sheets`

Until a domain Cole owns is attached, use those URLs. Google will not let you verify `vercel.app` as an authorized domain. Before you submit OAuth verification, point a domain you control (the notes in `docs/LEADER_PLAYBOOK.md` name invoicejot.com) at this app and use that host for the homepage, privacy policy, and terms. The paths stay `/sheets`, `/privacy#sheets`, and `/terms#sheets`.

The **Install free** button on `/sheets` is a placeholder. It scrolls to the waitlist. After the listing is approved, set this on Vercel and redeploy:

```bash
NEXT_PUBLIC_SHEETS_MARKETPLACE_URL="https://workspace.google.com/marketplace/app/…"
```

Leave it unset until then. Do not paste a guessed Marketplace URL.

Waitlist addresses are stored in Postgres (`SheetsWaitlist`) when `DEMO_MODE` is not `true` and the migration has been applied. Until then, the form falls back to a mailto using `NEXT_PUBLIC_SUPPORT_EMAIL` if that is set. Apply the migration before you announce the page:

```bash
npx prisma migrate deploy
```

That migration only adds `SheetsLink` and `SheetsWaitlist`. It does not change plans, prices, or Stripe.

## Paste-ready listing

Application name (50 characters or fewer, and do not put “Google” in the name):

```text
Invoice Jot
```

Short description (200 characters or fewer):

```text
Turn selected spreadsheet rows into a clean invoice Doc or PDF in your Drive. Add an Invoice Jot pay link only if you want one. Free.
```

Detailed description:

```text
Invoice Jot turns the rows you already have in a spreadsheet into an invoice.

Select one row or several. Rows for the same client and the same due date become one invoice. Other clients become their own invoices. You get a Google Doc, a PDF, or both, saved in an Invoice Jot folder in your Drive.

The sheet can use ordinary headers: Client, Email, Description, Qty, Rate, Due date, and Notes. An Amount column works when you do not have quantity and rate. Two layouts ship with the add-on: Classic ledger and Compact receipt. Your business name, address, tax percent, and your own payment link (Stripe, Square, PayPal, or anything else you already use) are saved in your Google account for this add-on only.

A pay link back to Invoice Jot is optional. Create a link key in Invoice Jot Settings, paste it into the add-on, and check the box when you want one. The invoice file is still created if you never do that.

What the add-on can see
• The spreadsheet you have open, when you run Invoice Jot.
• The Doc, PDF, and folder the add-on creates.

What it does not do
• It does not open the rest of your Drive.
• It does not read Gmail.
• It does not call a paid API to make the file.
• It does not send spreadsheet rows to Invoice Jot unless you ask for a pay link.

Invoice Jot is built for people who already keep job lines in a sheet and want a clean invoice without retyping them. Prices on the Invoice Jot website are separate. This add-on is free.

Privacy: https://invoice-payments-two.vercel.app/privacy#sheets
Terms: https://invoice-payments-two.vercel.app/terms#sheets
```

If review flags the words “Google Doc” or “Drive” as trademarks, change those lines to “a document” and “your Drive folder” and resubmit. Keep the application name as Invoice Jot.

| Field | Value |
| --- | --- |
| Category | Accounting & finance |
| Pricing | Free |
| Region | All regions, unless you want to start with the United States only |
| Language | English |
| Homepage | `https://invoice-payments-two.vercel.app/sheets` (or your own domain + `/sheets`) |
| Support email | The address you actually read. Also set `NEXT_PUBLIC_SUPPORT_EMAIL` on Vercel. |
| Privacy | `https://invoice-payments-two.vercel.app/privacy#sheets` |
| Terms | `https://invoice-payments-two.vercel.app/terms#sheets` |

Graphic assets you still have to make from a real run of the add-on (this repo cannot screenshot the Sheets UI):

- App icon, 128×128 PNG. The site icon at `/icons/icon-512.png` can be scaled. Use the same icon on the OAuth consent screen.
- At least three screenshots, 1280×800 PNG: the sheet with rows selected and the sidebar open; the finished Doc; the PDF or the pay link on the invoice.
- Optional small banner if the console asks for one. Follow the pixel size the console shows that day. Do not upload a mock that shows data you do not have.

## YouTube demo (about 90 seconds)

Record it unlisted. Google’s reviewer and the OAuth review both ask for a video that shows the real consent screen and the scopes you requested. Use the sample rows from the sidebar (“Insert sample rows”), not a real customer.

Title: `Invoice Jot — invoice from spreadsheet rows`

| Time | On screen | Say |
| --- | --- | --- |
| 0:00 | A sheet with the header row and two sample clients. | “These rows are already the invoice. Client, email, lines, rate, due date.” |
| 0:12 | Open the Invoice Jot menu, then the sidebar. If this is the first run, stop on the consent screen long enough to read it. | “Invoice Jot asks to see this spreadsheet, and to create the files it makes. It does not ask for the rest of Drive or for Gmail.” |
| 0:35 | Click Read selected rows. The sidebar lists both invoices and the totals. | “Same client and same due date stay on one invoice.” |
| 0:48 | Choose Classic ledger, Doc and PDF, leave the pay-link box off, click Create invoice. | “The file is made in my Drive. No extra account and no paid API.” |
| 1:05 | Open the Doc from the sidebar link. Show Bill to, the lines, and the total. Flash the Invoice Jot folder in Drive. | “That is the invoice. The PDF is next to it.” |
| 1:18 | Optional second take: Settings in Invoice Jot on the web, create a link key, blur or cover the key after pasting, check Add an Invoice Jot pay link, show the pay URL on the new Doc. | “The pay link is optional. I turn it on, and the client gets a page to pay. The prices on Invoice Jot do not change.” |
| 1:30 | End card with three lines: the `/sheets` URL, the privacy URL, the terms URL. | “Install is free once the listing is live. Privacy and terms are on the site.” |

Do not show a live card number, a real client, or the raw link key. Paste the unlisted URL into both the Marketplace listing and the OAuth verification form.

## Publish it (do this yourself)

### 1. Cloud project

1. In Google Cloud Console, create a project named Invoice Jot. Use a normal project you own, not the hidden project Apps Script creates for you.
2. Enable billing on that project. Google requires billing before the Marketplace SDK will publish. The add-on still does not call a paid API, and this does not change Invoice Jot’s Stripe prices.
3. Enable **Google Workspace Marketplace SDK** and **Google Drive API**. You do not need the Gmail API. You do not need to turn on any extra OAuth scopes.
4. Open **Google Auth platform** (the console may still say OAuth consent screen).
   - App name: `Invoice Jot`. It must match the listing name.
   - User support email and developer contact: an inbox you read.
   - Audience: **External**.
   - Authorized domain: a domain you verified in Search Console. `vercel.app` will be rejected. Add your own domain first.
   - Homepage, privacy policy, and terms: the three URLs above, on that domain once it points at the app.
   - App logo: the 128×128 icon.
5. Under **Data Access**, add only these scopes. The same four strings must appear in the consent screen, in the Marketplace SDK, and in `sheets-addon/appsscript.json`.

```text
https://www.googleapis.com/auth/spreadsheets.currentonly
https://www.googleapis.com/auth/drive.file
https://www.googleapis.com/auth/script.container.ui
https://www.googleapis.com/auth/script.external_request
```

Add yourself under **Audience → Test users** while the app is in Testing. Only those accounts can install it before verification. The cap is 100 test users.

### 2. Push the script with clasp

From `/sheets-addon` on your machine (clasp is not a dependency of the web app):

```bash
npm install -g @google/clasp
clasp login
clasp create --type sheets --title "Invoice Jot" --rootDir .
clasp push
```

`clasp create` writes the real `scriptId` into `.clasp.json`. Commit that id afterward if you want the project pinned. It is not a secret.

Then in the Apps Script editor:

1. Project Settings → change the Google Cloud project to the standard project from step 1. A Marketplace listing cannot use the default Apps Script cloud project.
2. Project Settings → Scopes. Confirm the list is exactly the four scopes above. If a broader scope appears (`drive`, `spreadsheets` without `.currentonly`, `documents`, `gmail`, `userinfo.email`), do not submit. Something in the script is calling a wide service. The code stays on `SpreadsheetApp` for the open file and on the Drive REST API for files it creates, which is what `drive.file` allows. It does not call `DriveApp` or `DocumentApp`.
3. Deploy → Test deployments → install it on a spreadsheet you own. Use that install for the YouTube video. Create a versioned deployment (Deploy → New deployment → add-on) and copy the deployment ID for the Marketplace SDK.

### 3. Marketplace SDK

In the Cloud project, open the Google Workspace Marketplace SDK → App configuration.

- Check that the app is an add-on for Sheets, and paste the deployment ID.
- Scopes: the same four, no others.
- Developer name, support email, homepage, privacy, and terms: the values in the table above.
- Store listing: paste the name, short description, and detailed description from this file. Category Accounting & finance. Pricing Free.
- Upload the icon, screenshots, and the unlisted YouTube URL.
- Save the listing as a **draft**. Publishing publicly is blocked until OAuth verification finishes if any scope is marked sensitive. That is expected. Leave it as a draft until you have watched the video and checked the consent screen yourself.

Do not click the public publish button as part of setting this up. A private install for your own domain is fine for a dress rehearsal.

### 4. OAuth verification notes

Verification is separate from Marketplace review, and Marketplace review will not approve the public listing until verification is done.

- `drive.file` is the per-file scope. It is the narrow Drive scope. It is not the restricted full-Drive scope (`https://www.googleapis.com/auth/drive`). Do not “upgrade” to full Drive to make templates easier. A template the add-on did not create cannot be opened with `drive.file`, so the add-on generates the Doc itself.
- `spreadsheets.currentonly` works only with the Apps Script spreadsheet service, on the file the user has open. The code uses that. It does not call the Sheets REST API, and it does not open other spreadsheets.
- `script.container.ui` is the sidebar and the menu. `script.external_request` is `UrlFetchApp`, used for Drive and, only after the user opts in, for `POST /api/sheets/pay-link` on Invoice Jot.
- None of these four is the restricted Gmail or full-Drive scope, so this listing should not need a paid third-party security assessment (CASA). If the verification center marks `spreadsheets.currentonly` or `drive.file` as sensitive, submit the normal sensitive-scope review: privacy policy, scope justification, and the demo video. You do not need to buy an assessment unless the console says the scope is restricted. If it says restricted, a scope was added that this project does not use. Remove it.
- Scope justification you can paste: “The user selects invoice rows in the open spreadsheet. The add-on reads those rows to build one invoice, then creates a Doc and or PDF in the user’s Drive. It does not read other spreadsheets or other Drive files. Spreadsheet contents are sent to the developer’s server only when the user opts in to an Invoice Jot pay link.”
- In the video, the consent screen must show the same name and the same scopes as the listing. A mismatch is the usual rejection.
- While status is Testing, the consent screen may say the app is unverified. Test users can still continue. Do not send customers through that screen.

### 5. After it is approved

1. Put the real Marketplace URL in `NEXT_PUBLIC_SHEETS_MARKETPLACE_URL` and redeploy. **Install free** becomes the listing link. Until that variable is set, the button stays a waitlist placeholder on purpose.
2. Send the waitlist (`SheetsWaitlist` in Postgres) the install link. That is the whole point of collecting the address.
3. Link keys (`SheetsLink`) store only a SHA-256 hash. The raw key is shown once in Settings. Revoke it there if it leaks. A key can create an invoice and a pay link on that account. It cannot change Stripe, read a card, or open Drive.

## What the add-on does, in one pass

1. Menu name is **Invoice Jot** (and the same items under the add-on menu once it is installed). The side panel card has the same actions.
2. The sidebar reads the selection, groups it, and shows a total using the tax percent in settings.
3. Create writes a Doc through the Drive upload API (HTML converted to a Doc) and, if asked, exports a PDF into the same folder. PDF-only moves the working Doc to trash after the PDF exists.
4. Settings live in **UserProperties**, not document properties, so a colleague who can edit the sheet does not see the link key.
5. Pay link calls `POST /api/sheets/pay-link` with `Authorization: Bearer <key>` and only the invoice fields. The invoice is stored with the existing invoice code and marked sent. Plan prices are not read or written.
