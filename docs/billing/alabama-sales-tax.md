# Alabama sales tax: how billing is itemized

Studio Artemis LLC is registered in Jacksonville, Alabama. This page records how the app codes billed lines for Stripe Tax, and why. It is an engineering record, not tax advice: have the owner's tax advisor confirm the tax codes and the ADOR registration before collecting live tax.

## The rule we build to

Under Alabama law (including _Ex parte Russell County Community Hospital, LLC_), transferred or downloaded computer software, canned or custom, is taxable tangible personal property. Remotely accessed services (hosted apps, SaaS, APIs) and separately stated labor are not. The app follows two rules:

1. Every line is a service. A build is never one lump-sum "software" charge; it is design, engineering, integration and deployment, each stated separately.
2. The app never bills a software handover. Source code, app binaries or a template zip handed over for a client to self-host are invoiced outside the app, with tax where it applies.

Nobody picks a tax treatment: there is no category or tax option on any form.

## Stripe tax codes

Each code was checked against Stripe's Tax Codes API on 2026-11-30, and lives in [`lib/stripe/tax-codes.ts`](../../lib/stripe/tax-codes.ts).

| What | Stripe tax code | Stripe name |
| --- | --- | --- |
| Every line an admin bills: payment links, portal payment requests, custom monthly plans | `txcd_20030000` | General - Services |
| Catalog plans Care Essential, Care Pro and the pay-monthly website | `txcd_10701100` | Website Hosting |
| Catalog plan AI Assistant | `txcd_10105002` | AIaaS - Cloud Based - Business Use |

The account's preset code is `txcd_10000000` (General - Electronically Supplied Services). Stripe advises against it for US sales, and it is what Stripe applies to anything left uncoded, which is why every line sets a code. Change the preset in the dashboard too (see the checklist below).

## Service lines

| Service | How it is billed |
| --- | --- |
| Custom websites and web apps (hosted) | Itemized payment link or payment request, one line per SOW phase, plus hosting. |
| AI phone and chat assistants | Catalog plan `ai_assistant`, or a custom monthly plan. Remote access only. |
| Hosting and care plans | Catalog plans `care_essential` and `care_pro`, or a custom monthly plan. Optional, and never tied to a license. |
| Ready-to-brand templates (The Daily Grind) | Deployed and hosted by us: SOW phases plus hosting. A downloadable zip is sold outside the app. |
| Commissioned mobile apps (Soccerville, Team Hangout) | SOW phases: `Discovery & UI/UX Design`, `Custom Engineering & Programming`, `API Integration`, `Deployment & Training`. A binary or source handover is invoiced outside the app. |
| Consumer and white-label apps | Sold through the App Store and Google Play, never through this app's Stripe, so the marketplace facilitator collects the tax. |

## Guards in the code

- **Itemized lines.** The payment link dialog bills up to 8 lines and the portal payment request up to 20 services, each its own Checkout line. "Use SOW phases" fills in the four standard phase descriptions, after any lines already entered.
- **No handovers on billed lines.** A line whose description mentions source code, a zip, a binary, a license or a download is rejected, and so is one billed as "software".
- **Tax on top.** Every inline and catalog price is `tax_behavior: exclusive`, and automatic tax (behind `STRIPE_AUTOMATIC_TAX`) applies to every Checkout. A paid payment request records what Stripe charged, so the portal shows the subtotal, any tax and the total paid.

## Owner checklist before collecting tax

- [ ] Confirm the tax codes above with a tax advisor.
- [ ] Register with ADOR for state sales tax (and local, through ONE SPOT) if the studio will sell taxable deliverables outside the app.
- [ ] In Stripe (Settings > Tax), add the Alabama registration. The live account has none today, so Stripe Tax calculates $0 everywhere.
- [ ] Change the preset product tax code from `txcd_10000000` to a specific code, so a line created outside this app is not taxed as a generic digital good.
- [ ] Run `npm run stripe:seed` (and `-- --live`) to create or re-code the catalog products with their tax codes.
- [ ] Set `STRIPE_AUTOMATIC_TAX=true` on Vercel.

## Known gaps

- **Care Pro bundles hosting and labor in one $99 price.** Both are services. Splitting it needs the owner to set how the $99 divides; Checkout already supports several prices per plan (`checkoutLookupKeysFor`).
- **The pay-monthly website bundles build and hosting in one $79 price,** and the Terms hand the client ownership after the 12th payment. If a client then takes the files to self-host, invoice that handover outside the app.
- **Deposits.** A 50% deposit should be itemized as half of each SOW phase, not one "Project deposit" line. The dialog no longer suggests a lump-sum deposit description.
- **One-off payment links produce receipts, not invoices.** Turning on Checkout invoice creation would give clients itemized invoice PDFs, but the `invoice.paid` webhook would then record each payment twice; it needs a guard first.
- **Subscriptions started before this change** keep their old prices and products until the client changes plan. The re-coded product applies to them; the old price keeps its unspecified tax behavior.
