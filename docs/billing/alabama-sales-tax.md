# Alabama sales tax: how billing is itemized

Studio Artemis LLC is registered in Jacksonville, Alabama. This page records how the app codes every billed line for Stripe Tax, and why. It is an engineering record, not tax advice: have the owner's tax advisor confirm the classifications and the ADOR registration before collecting live tax.

## The rule we build to

Under Alabama law (including _Ex parte Russell County Community Hospital, LLC_), transferred or downloaded computer software, canned or custom, is taxable tangible personal property. Remotely accessed services (hosted apps, SaaS, APIs) and separately stated labor are not. Two things follow for billing:

1. Every line says what it is. A build is never one lump-sum "software" charge; it is design, engineering, integration and deployment, each stated separately.
2. A transfer of files or code (source code, app binaries, a template zip) is always its own line, coded as software and taxed.

## Categories and Stripe tax codes

Every Checkout line and catalog product carries a category. Categories are defined in [`lib/validation/line-item-category.ts`](../../lib/validation/line-item-category.ts), labels and SOW phases in [`lib/content/line-item-categories.ts`](../../lib/content/line-item-categories.ts), and tax codes in [`lib/stripe/tax-codes.ts`](../../lib/stripe/tax-codes.ts). Each code was checked against Stripe's Tax Codes API on 2026-11-30.

| Category | Treatment | Stripe tax code | Stripe name |
| --- | --- | --- | --- |
| `design` | Exempt service | `txcd_10701200` | Website Design |
| `programming` | Exempt service | `txcd_20060017` | Technical Support Services (labor only) |
| `deployment_training` | Exempt service | `txcd_20060017` | Technical Support Services (labor only) |
| `hosting` | Exempt service | `txcd_10701100` | Website Hosting |
| `saas_ai_assistant` | Exempt service | `txcd_10105002` | AIaaS - Cloud Based - Business Use |
| `maintenance` | Exempt service | `txcd_37071011` | Software Maintenance Agreement - Optional, Custom, Services Only |
| `downloadable_template` | Taxable deliverable | `txcd_10202003` | Downloadable Software - business use (prewritten) |
| `software_transfer` | Taxable deliverable | `txcd_10203001` | Downloadable Software - custom - business use |

Notes on the choices:

- Stripe has no code for custom programming labor. `txcd_20060017` is its labor-only code for configuring, modifying and testing software, which is the closest fit. Ask the advisor to confirm it or name another.
- `maintenance` uses the "services only" maintenance code on purpose: care plans include no downloadable updates, so they must never bill for one (rule 3).
- The account's preset code is `txcd_10000000` (General - Electronically Supplied Services). Stripe advises against it for US sales, and it is what Stripe applies to anything left uncoded, which is why every line now sets a code. Change the preset in the dashboard too (see the checklist below).

Each line also carries `tax_category` and `tax_treatment` metadata, and each payment Checkout carries `tax_categories` and `has_taxable_deliverable`, so the dashboard, Sigma and exports can filter by them.

## Service lines

| Service | How it is billed |
| --- | --- |
| Custom websites and web apps (hosted) | Itemized payment link using the SOW phases, plus `hosting` for our hosting. No transfer line unless the client self-hosts. |
| AI phone and chat assistants | Catalog plan `ai_assistant`, or a custom monthly plan with category `saas_ai_assistant`. Remote access only. |
| Hosting and care plans | Catalog plans `care_essential` and `care_pro`, or a custom monthly plan with `hosting` or `maintenance`. Optional, and never tied to a license. |
| Ready-to-brand templates (The Daily Grind) | Deployed and hosted by us: SOW phases plus `hosting`. Sold as a downloadable zip: one `downloadable_template` line, taxed. |
| Commissioned mobile apps (Soccerville, Team Hangout) | SOW phases: `Discovery & UI/UX Design`, `Custom Engineering & Programming`, `API Integration`, `Deployment & Training`. A binary or source handover is a separate `software_transfer` line. |
| Consumer and white-label apps | Sold through the App Store and Google Play, never through this app's Stripe, so the marketplace facilitator collects the tax. |

## Guards in the code

- **Itemized links and requests.** Both one-time billing paths itemize by category: the payment link dialog (up to 8 lines, with "Use SOW phases" for the four standard phases) and the payment request a client pays from their portal (up to 20 services). Each line becomes its own coded Checkout line.
- **No handovers inside service lines.** A service line whose description mentions source code, a zip, a binary, a license or a download is rejected; so is one billed as "software". The admin is told to add a separate transfer line.
- **No taxable sale without tax.** A link or payment request with a taxable line is refused while `STRIPE_AUTOMATIC_TAX` is off, so a transfer is never sold with $0 tax. Payment requests are checked when the admin sends them, so the client never meets a Checkout that won't start; Checkout checks again in case Stripe Tax was turned off in between.
- **No recurring transfers.** Monthly plans can only bill `hosting`, `saas_ai_assistant`, `maintenance` or `programming`.
- **Tax on top.** Every inline and catalog price is `tax_behavior: exclusive`, and automatic tax applies to every Checkout: catalog plans, custom plans, payment links and payment requests.
- **Managed-service note.** Hosting and AI assistant lines show "Provided as a managed service we host and run for you. No software is transferred." on Checkout and the receipt.

## Owner checklist before collecting tax

- [ ] Confirm the classifications above with a tax advisor.
- [ ] Register with ADOR for state sales tax (and local, through ONE SPOT) if the studio will sell taxable deliverables.
- [ ] In Stripe (Settings > Tax), add the Alabama registration. The live account has none today, so Stripe Tax calculates $0 everywhere.
- [ ] Change the preset product tax code from `txcd_10000000` to a specific code, so a line created outside this app is not taxed as a generic digital good.
- [ ] Run `npm run stripe:seed` (and `-- --live`) to create or re-code the catalog products with their tax codes.
- [ ] Set `STRIPE_AUTOMATIC_TAX=true` on Vercel.

## Known gaps

- **Care Pro bundles hosting and labor in one $99 price.** Both are exempt in Alabama, but other states can tax hosting and labor differently. Splitting it needs the owner to set how the $99 divides; Checkout already supports several prices per plan (`checkoutLookupKeysFor`).
- **The pay-monthly website bundles build and hosting in one $79 price,** and the Terms hand the client ownership after the 12th payment. If a client then takes the files to self-host, bill that handover as a `software_transfer` line at that point.
- **Deposits.** A 50% deposit should be itemized as half of each SOW phase, not one "Project deposit" line. The dialog no longer suggests a lump-sum deposit description.
- **One-off payments produce receipts, not invoices.** Turning on Checkout invoice creation would give clients itemized invoice PDFs, but the `invoice.paid` webhook would then record each payment twice; it needs a guard first.
- **Subscriptions started before this change** keep their old prices and products until the client changes plan. The re-coded product applies to them; the old price keeps its unspecified tax behavior.
- **Payment requests sent before categories existed** have uncategorized items. They still pay, under the account's preset tax code; cancel and resend any that are still open.
- **No template store exists.** If The Daily Grind is ever sold as a download from the site, it must use the `downloadable_template` category.
