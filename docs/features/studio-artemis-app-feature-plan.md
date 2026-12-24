# Studio Artemis web app

Marketing site, project intake, client accounts, and Stripe billing for Studio Artemis LLC, built in Next.js with Firebase and Stripe.

## Status

| Field | Value |
|-------|-------|
| Status | shipped (live, taking real payments) |
| Owner session | Overnight orchestrator session, one session per GitHub issue |
| Last updated | 2026-12-24 |
| Related PR / branch | #11 to #19, plus the SEO, accessibility and e2e PR for #10 |

## Goals (v1)

- **Marketing site** that matches the designs in [`docs/design/`](../design/): homepage, Privacy, Terms.
- **Contact form** at `/contact`, and behind the button in the corner of every public page, that stores requests in Firestore (anonymous or signed in) with the price calculator's picks attached. It replaced the 3-step Start a project wizard; `/start-project` redirects to it. The studio gets an email for each message.
- **Guest to client:** sending needs no account. "Message sent" offers one, and once the client verifies the email they wrote from, their guest requests move to it (`account-linking-service.ts`). If they signed up with another address, an admin links the request from its page.
- **Agreements:** a price sent with a message drafts an agreement on the request (`lib/agreements/`): scope, one-time price, monthly fees and hosting. The client signs in the portal by typing their name; the exact wording, time and account are stored and emailed to both sides. "From" prices, and prices over 30 days old, wait for an admin to confirm them. Signing creates the first payment request (all of it up to $1,000, otherwise half), and the project can't be paid for before it. All of this sits behind the `sign-agreements` LaunchDarkly flag, off until an attorney approves the wording in `agreement-document.ts`.
- **Client accounts** with Firebase Auth (email/password + Google) and a `/portal` showing the client's requests, payments, and plan.
- **Payments** with Stripe: one-time Checkout for project deposits (50% per Terms, or paid in full up to $1,000) and invoices, plus monthly subscriptions (Website hosting $9, Care Pro $79, AI phone receptionist $99, Google Ads management $199). Prices live in `lib/content/price-list.ts` and reach Stripe through `lib/stripe/catalog.ts`. Care Essential ($29) and the pay-monthly website ($79 for 12 months) are retired: no longer sold, still recognised for clients who have them.
- **Monthly services:** on `/portal/services` a client sees what they pay each month and can cancel each service, after a warning about what stops. A service runs to the end of the month already paid for, and the client can undo the cancellation until then. Ending Care Pro offers to keep the website online on hosting alone; ending ads management asks whether to pause the ads. Admins see what is ending, and what they must do that day, on `/admin/clients`.
- **Admin view** for the owner to see requests and send a client a payment link.
- **Custom monthly plans:** from a request, the admin sets a per-client monthly amount (before tax) and plan name and sends a subscription Checkout link. Clients see the plan in `/portal/billing`, download invoice PDFs, and update their card through the Customer Portal's payment method flow. The admin can change a running plan's amount from the request page; the new price applies from the next renewal, without proration.
- **Payment requests:** the admin asks a client with an account for a one-time payment, itemised by service (description and amount each, plus an optional note), from the client's admin page or an account holder's project request. The client sees it in `/portal/payments` (a list plus one page per payment), with a count on the Payments nav item and a "Studio Artemis requested $X for …" banner with a Pay button on the overview, billing and payments pages until it is paid. Checkout is created only when the client clicks Pay, so a request never expires.
- **Plan requests:** monthly plans for a client with an account use the same pending-request pattern. The admin sets a plan name and monthly amount (before tax) from the client's page or an account holder's project request; it is stored as a `subscriptionRequests` doc and the client sees a "Studio Artemis set up X for you at $Y a month, before tax" banner with Start subscription on the overview and billing pages, plus a count on the Billing nav item. Checkout starts only when they click, carrying `subscriptionRequestId` in subscription metadata; the subscription webhook marks the request paid, after which the plan shows under Your plans. The admin sees each request's status and can withdraw a pending one. Guests still get a 24-hour Checkout link.
- **Admin-added projects:** from a client's admin page (`/admin/clients/[uid]`), Add project in the Project requests section records a project on the client's account: services, budget, timeline, what it covers, company (prefilled from their latest request), optional website, and a status that starts at Won. Name and email come from the account. It is stored as a `projectRequests` doc with the client's `uid`, so it shows in the admin lists and on the client's Projects tab like a request they sent. No rate limit or honeypot applies, and nothing is emailed. Any project (added by an admin or sent from the wizard) can be edited or deleted from its admin page (`/admin/requests/[id]`, Edit project and Delete project in the Request section). Edit reuses the Add project form, filled in with the stored answers; name, email, account and received date stay as they were. Delete asks first, then returns to `/admin`. A project with payments, a monthly plan, or a payment or plan request that isn't canceled can't be deleted: the button is off with the reason beneath it, and `deleteProject` in `lib/services/admin-project-service.ts` throws `ProjectHasBillingError` (rule in `lib/project-requests/deletion.ts`). Clients still can't edit or delete their requests.
- **Admin settings:** `/admin/settings` lists the admins and lets an admin make another account an admin by email. It sets the `admin` claim through `grantAdmin` in `lib/services/auth-service.ts` (the same path as `npm run set-admin`) and ends that account's sessions, so admin access starts at their next sign-in. The email must belong to an existing account, and granting an existing admin is refused so they aren't signed out for nothing. `npm run set-admin` stays for the first admin.
- **Client work items:** clients keep a change list (feature requests, bug reports, content changes) on the Changes & bugs tab of `/portal/requests` (`?tab=changes`; the Projects tab lists project requests), added one at a time or imported from a CSV or Excel sheet and downloaded as CSV; the studio tracks status from the Changes & bugs tab of `/admin` (`?tab=changes`, beside the Projects tab of project requests) and each client's admin page. See [`client-work-items-plan.md`](client-work-items-plan.md).
- **Out of scope for v1:** CMS for case studies, marketing email, analytics dashboards, production deploy (needs real keys).
- **AI receptionist demo (wave F):** no longer out of scope. A live demo of the AI receptionist playing Studio Artemis, planned in [`ai-receptionist-demo-plan.md`](ai-receptionist-demo-plan.md).

## Todos

Each todo is one GitHub issue and one PR. Waves run in order; issues inside a wave run in parallel.

| Wave | Issue | Depends on |
|------|-------|-----------|
| A | Scaffold: Next.js, tooling, shadcn/ui, CI, brand theme, site header/footer | none |
| B | Homepage | Scaffold |
| B | Privacy and Terms pages | Scaffold |
| B | Firebase foundation: SDKs, emulators, rules + rules tests, repositories | Scaffold |
| C | Authentication and protected `/portal` shell | Firebase |
| C | Start a project wizard + Firestore persistence | Firebase |
| D | Stripe billing: Checkout, webhook, Customer Portal | Auth |
| D2 | Client portal dashboard | Stripe, wizard |
| D2 | Admin view | Stripe, wizard |
| E | SEO, accessibility, and end-to-end smoke suite | all |
| F1 | AI receptionist core + public browser voice demo + `/admin/calls` | E |
| F2 | Full-demo access requests and grants (`/admin/demo-access`, `/portal/demos`, `/demo/[token]`) | F1 |
| F3 | Gated text chat demo | F2 |
| F4 | Gated Twilio phone demo | F2 |

## Current state

All ten issues are built. The marketing site, intake wizard, auth and portal, Stripe billing and admin view run on Vercel at studioartemis.io against the `studio-artemis-app` Firebase project and take real payments on live Stripe keys. Every public page has metadata, a canonical URL and a branded share image; `sitemap.xml` and `robots.txt` are generated. CI runs lint, typecheck, unit, emulator and Playwright e2e (with axe) on every PR. Items nobody has confirmed yet stay unticked in the go-live checklist in the [README](../../README.md#go-live-checklist).

Designs live in [`docs/design/`](../design/) (`*.dc.html` artboards; open in a browser to read the markup, styles are inline). Brand tokens in [`docs/design/Brand.dc.html`](../design/Brand.dc.html).

## Design

### Architecture

```
app/                      routes, layouts, thin server actions and route handlers
components/ui/            shadcn/ui primitives (generated, themed)
components/<domain>/      reusable composed components (marketing, contact, portal, admin, auth)
lib/env.ts                typed, validated env (zod), server/client split
lib/validation/           zod schemas shared by client and server
lib/services/             business logic (pure where possible, unit tested)
lib/repositories/         Firestore data access, one module per collection
lib/firebase/             client + admin SDK wrappers
lib/stripe/               Stripe SDK wrapper, price catalog, webhook event mapping
tests/                    rules tests, e2e (Playwright); unit tests live next to code as *.test.ts(x)
```

Dependency direction: `app` -> `components` / `lib/services` -> `lib/repositories` -> `lib/firebase` | `lib/stripe`. Components never import repositories or SDKs directly.

### Data model (Firestore)

| Collection | Fields | Writer |
|---|---|---|
| `users/{uid}` | email, displayName, role (`client`/`admin`, mirrored from custom claim), stripeCustomerId, createdAt | server |
| `projectRequests/{id}` | uid \| null, name, email, phone?, company?, website?, problem, services[], budget?, timeline?, estimate?, agreement? (scope, prices, signature), status (`new`/`contacted`/`quoted`/`won`/`lost`), stripeCustomerId? (guest requests an admin billed), createdAt | server action (wizard, admin add, edit and delete project), admin |
| `payments/{id}` | uid \| null (null for a guest's request), projectRequestId?, paymentRequestId?, checkoutSessionId \| null, invoiceId \| null, paymentIntentId, amount, currency, description, status, createdAt | admin (pending link only), then Stripe webhook |
| `paymentRequests/{id}` | uid, projectRequestId?, items[{description, amount}], amount (sum of items), currency, note?, status (`open`/`processing`/`paid`/`canceled`), createdAt, checkoutSessionId?, paidAt?, canceledAt? | admin (create, cancel), then Stripe webhook |
| `subscriptionRequests/{id}` | uid, projectRequestId?, plan? (a monthly service on sale; missing for a custom plan), planName, monthlyAmount (cents, before tax), currency, status (`open`/`processing`/`paid`/`canceled`), createdAt, subscriptionId?, failedSubscriptionIds?, paidAt?, canceledAt? | admin (create, withdraw), then Stripe webhook |
| `subscriptions/{id}` | uid \| null (null for a guest's custom plan), projectRequestId?, stripeSubscriptionId, plan (`website_hosting`/`care_pro`/`ai_assistant`/`ads_management`/`custom`, or the retired `care_essential`/`website_monthly`), name? (custom plans), status, currentPeriodEnd, monthlyAmount?, autoPay? (false when invoices are emailed instead of charged; missing means true), cancelAt? (when Stripe ends the plan: the client canceled, or a fixed term runs out), canceledByClient?, adsAfterEnd? (`pause`/`run`), hostingFrom? and hostingAmount? (Care Pro that renews as hosting only) | Stripe webhook |
| `workItems/{id}` | uid, order (int >= 1), priority (`quick_win`/`next`/`later`), kind (`feature`/`bug`/`content`/`other`), status (`to_do`/`in_progress`/`blocked`/`in_review`/`done`/`wont_do`), where, change, doneWhen?, source (`portal`/`admin`/`import`), importId?, createdBy, createdAt, updatedAt (see [`client-work-items-plan.md`](client-work-items-plan.md)) | server action (client create and import; admin create, import, update, delete) |
| `receptionistCalls/{id}` | channel, grantId?, transcript[{role, text, at}], turnCount, lead?, summary?, status (`active`/`ended`), startedAt, endedAt? | server (receptionist service) |

Rules: deny by default; a signed-in user reads their own `users`, `projectRequests`, `payments`, `paymentRequests`, `subscriptionRequests`, `subscriptions`, `workItems` docs; admins read all, including `receptionistCalls`; no client-side writes (all writes go through the Admin SDK). Wave F adds `demoAccessRequests` and `demoGrants` (see the receptionist plan).

### Auth

Firebase client SDK signs in, then posts the ID token to `/api/auth/session` which sets an httpOnly session cookie via Admin SDK. Middleware guards `/portal/*` and `/admin/*` (admin also checks the `admin` claim server-side).

### Payments

Price catalog in `lib/stripe/catalog.ts` (lookup keys, not hardcoded price IDs). Checkout sessions created in server actions; `/api/stripe/webhook` verifies the signature and handles `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated|deleted` idempotently (event id stored). Customer Portal for plan management and payment method updates. Payment links and portal payment requests are itemized: one Checkout line per SOW phase or service, each coded as a service (General - Services) (see [`docs/billing/alabama-sales-tax.md`](../billing/alabama-sales-tax.md)). Custom monthly plans use an inline recurring service price (`tax_behavior: exclusive`, Stripe Tax behind `STRIPE_AUTOMATIC_TAX` on every Checkout) and carry `plan: custom`, `planName` and `projectRequestId` in subscription metadata. Invoices are read live from Stripe on the billing page (not stored), with links to Stripe's PDF and hosted pay page. One-time Checkouts (payment requests and payment links) turn on `invoice_creation`, so every payment gets a paid invoice PDF the client can keep for taxes, not just plan charges. Those invoices carry `source: checkout` in their metadata and the webhook ignores their `invoice.*` events, since the Checkout Session already records the payment.

Returning from Checkout: embedded Checkout for payment and plan requests returns with `session_id={CHECKOUT_SESSION_ID}`. The billing page and the request's page ask Stripe whether that session is complete and on the client's customer; if so, the request's Start subscription or Pay button is hidden (a Checkout the request lists as failed doesn't count) and `RefreshWhileSettling` refreshes the page every 2 seconds, for up to 30, until the webhook settles the request. This only changes what is shown: request state still comes from webhooks.

Receipts: every paid or refunded payment's page (`/portal/payments/[id]`, including a paid payment request's) has a Download receipt link to `/portal/payments/[id]/receipt`. That route checks the payment belongs to the signed-in client, then looks up Stripe's hosted receipt live (Checkout payments through their PaymentIntent, plan charges through their invoice's payment) and redirects there; Stripe's page offers the PDF. Nothing is stored, so payments made before receipts were offered have one too. If Stripe has no receipt yet, the client comes back to the payment page with a notice.

Auto pay: plans charge the saved payment method each month by default. When starting a plan request, the client sees "Pay automatically each month", ticked; unticking it stores `autoPay: off` in the subscription metadata (Checkout can't start a plan on manual payment, so the first month is always paid there). Once the subscription is `active` or `trialing`, the webhook switches it to `collection_method: send_invoice` with invoices due in 15 days (per the Terms). Each running plan on `/portal/billing` has the same checkbox; `setAutoPay` updates `collection_method` and the metadata together, so a later webhook never undoes the client's choice. The stored plan carries `autoPay` from Stripe's collection method.

Canceling: each running service on `/portal/services` has Cancel service. Its dialog warns what stops on the period end date; copy is in `lib/content/service-cancellation.ts`. `cancelPlan` in `lib/services/billing-service.ts` sets `cancel_at: min_period_end` with no proration, so the client keeps what they paid for and isn't charged again. Keeping the website online when Care Pro ends swaps the subscription's price to website hosting instead, from the next renewal. Metadata on the subscription records that the client did it, when it ends, what to do with their ads, and any later end or price to put back. Until the period ends the client can undo it, except on a fixed term or an end the studio scheduled. Both read the live subscription first, and a request that no longer matches it or was confirmed on a page showing an older end date, is refused with a message to refresh. The webhook stores the result, and admins see it on the client's page and, until two weeks after the end, under Services ending on `/admin/clients`.

Payment requests live in Firestore with no Stripe object until the client clicks Pay on `/portal/payments/[id]` (or a banner). Then an embedded Checkout Session is created with one line per service and `paymentRequestId` in its metadata; an open session for the same request is reused (attempts are keyed by count, so concurrent clicks share one), and a completed one blocks a second charge while its webhook is in flight, unless its bank debit already failed. Failed sessions are recorded on the request so late events from them are ignored and the client can pay again. The webhook settles the request in a transaction and only moves it forward (`open` -> `processing` for bank debits -> `paid`; a failed debit reopens it; a payment that lands after a cancel is still recorded). The admin can cancel an `open` request.

Plan requests follow the same rules with an embedded subscription Checkout (inline monthly price, Stripe Tax when on). `customer.subscription.*` events carrying `subscriptionRequestId` settle the request in a transaction: `incomplete` -> `processing` (still startable, so an unfinished Checkout resumes; a completed one blocks a second), any started status -> `paid`, `incomplete_expired` records the subscription as failed and reopens a processing request, so the client can try again.

### Local dev and CI

Firebase Emulator Suite (auth, firestore) for dev and tests. Stripe calls are behind `lib/stripe` and mocked in unit tests; webhook tests use signed fixture payloads built with `stripe.webhooks.generateTestHeaderString`. `.env.example` documents every variable.

## Critical decisions

- Firebase over Supabase (owner's preference, Google integration).
- No real credentials overnight: everything runs on emulators and Stripe fixtures. The owner adds a real Firebase project and Stripe test keys later.
- Payment and subscription state comes only from Stripe webhooks, never from redirect query params.
- Store only what's needed: no card data, no analytics events, no message history. Exception: receptionist demo calls keep their transcript so the owner can follow up on leads (wave F).

## Files to touch

Created per issue; see each issue's "Files" section.

## Acceptance criteria

- [x] CI (lint, typecheck, unit, rules tests, build) green on `main`.
- [x] Homepage, Privacy, Terms, Start a project match the designs at 1440px and 375px.
- [x] Wizard submission creates a `projectRequests` doc (emulator).
- [x] Sign-up and sign-in reach `/portal`; signed-out users are redirected.
- [x] Checkout session created for a deposit and for each plan; webhook fixtures write `payments`/`subscriptions`.
- [x] Admin can list requests and generate a payment link.
- [x] Playwright smoke suite passes.

## Handoff

> Updated by `/handoff`. `/feature-context` reads this first.

### Done so far

- Waves A to E shipped as PRs #11 to #19 and the #10 PR: scaffold, homepage, Privacy and Terms, Firebase foundation, auth and portal shell, intake wizard, Stripe billing, client portal, admin view, then SEO, accessibility and the e2e smoke suite.
- `npm run stripe:seed` has seeded the Stripe sandbox and the live account, and production runs on live keys; Firestore rules are deployed to `studio-artemis-app`.
- Axe reports zero serious or critical WCAG A/AA violations on public, auth, portal and admin pages.

### Remaining work

- Wave F, the AI receptionist demo: see [`ai-receptionist-demo-plan.md`](ai-receptionist-demo-plan.md).

- The owner's [go-live checklist](../../README.md#go-live-checklist): Firestore rules and indexes deploy, Auth providers and domains, admin claim, Customer Portal config, webhook endpoint and `STRIPE_WEBHOOK_SECRET`, booking URL. The switch to live Stripe keys is done.
- Nice to have: query limits on the portal overview (it loads all records, then slices). Payment requests replace admin payment links for clients with an account; links stay for guests.
- Deploy the updated `firestore.rules` and `firestore.indexes.json` (payment and plan requests, and the `workItems` rules and composite indexes for client work items) before using them in production. The `Deploy Firestore` workflow does this on every push to `main` that changes them; see the [work items handoff](client-work-items-plan.md#deploy).

### Blockers / risks

- Payments and plans only update through the Stripe webhook, so a wrong or missing `STRIPE_WEBHOOK_SECRET` on Vercel would take money without recording it here.
- Admin payment links (guests only now) are Checkout Sessions, which expire after 24 hours. Payment requests don't expire.
- Canceling a payment request doesn't expire a Checkout the client already has open; if they finish it, the payment is still recorded and the request shows paid.

### Pointers for the next agent

- Start at: the [README](../../README.md), then `CLAUDE.md`.
- Do not: read SDKs from components, hardcode Stripe price IDs, trust Checkout redirect params, or commit secrets.
- Verify with: `npm run lint && npm run typecheck && npm test && npm run test:rules && npm run test:e2e && npm run build`, plus browser screenshots against `docs/design/`.
