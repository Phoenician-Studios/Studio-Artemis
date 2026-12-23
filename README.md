# Studio Artemis

Website, project intake, client portal, client work items and Stripe billing for Studio Artemis LLC. Next.js (App Router), Firebase (Auth + Firestore), Stripe, deployed on Vercel at [studioartemis.io](https://studioartemis.io).

Architecture and decisions: [the feature plan](docs/features/studio-artemis-app-feature-plan.md). Coding conventions: [CLAUDE.md](CLAUDE.md). Designs: [docs/design](docs/design).

## Local setup

Requires Node 24+ and Java 21+ (the Firestore emulator runs on the JVM).

```bash
npm install
cp .env.example .env.local
npx playwright install chromium   # once, for the e2e suite
```

Run the emulators and the app in two terminals:

```bash
npm run emulators
```

```bash
npm run dev
```

Open http://localhost:3000. To point the server at the emulators, uncomment the two `*_EMULATOR_HOST` lines in `.env.local`. With no Firebase variables set, the browser SDK uses the emulator-only `demo-studio-artemis` project, so no credentials are needed. Create an admin locally with:

```bash
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9399 FIRESTORE_EMULATOR_HOST=127.0.0.1:8380 npm run set-admin -- you@example.com
```

Billing pages render without Stripe keys; Checkout buttons show an error until `STRIPE_SECRET_KEY` is set. To try Checkout locally, put test keys in `.env.local` and forward webhooks with `stripe listen --forward-to localhost:3000/api/stripe/webhook` (it prints the `STRIPE_WEBHOOK_SECRET` to use).

## Environment variables

Every variable is documented in [`.env.example`](.env.example) and validated by [`lib/env.ts`](lib/env.ts). Only `NEXT_PUBLIC_*` values reach the browser; never put a secret in one.

| Variable                                                               | Needed for                                                                             |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                                                 | Canonical URLs, sitemap, Stripe return URLs (`https://studioartemis.io` in production) |
| `NEXT_PUBLIC_BOOKING_URL`                                              | "Book a call" after a project request (hidden while unset)                             |
| `LAUNCHDARKLY_SDK_KEY`                                                 | Feature flags: `show-pricing` publishes prices, `sign-agreements` opens online signing |
| `SHOW_PRICING`                                                         | Local and tests only: `true` shows the prices while the LaunchDarkly key is unset      |
| `SIGN_AGREEMENTS`                                                      | Local and tests only: `true` opens signing while the LaunchDarkly key is unset         |
| `RESEND_API_KEY`                                                       | New message alerts and signed copies by email (nothing is sent while unset)            |
| `EMAIL_FROM`                                                           | The sender of those emails, on a domain verified in Resend                             |
| `NEXT_PUBLIC_FIREBASE_*`                                               | Browser sign-in against the real Firebase project                                      |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Admin SDK on the server (sessions, Firestore)                                          |
| `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`               | Local development against the emulators                                                |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`              | Checkout, Customer Portal, payment links                                               |
| `STRIPE_WEBHOOK_SECRET`                                                | Verifying `/api/stripe/webhook`; payments and plans only update through it             |
| `STRIPE_AUTOMATIC_TAX`                                                 | `true` adds sales tax with Stripe Tax on every Checkout (off by default)               |
| `STRIPE_API_URL`                                                       | Test only: Playwright's Stripe stand-in. Leave unset                                   |
| `ANTHROPIC_API_KEY`, `RECEPTIONIST_MODEL`                              | The AI receptionist demos ("coming soon" while the key is unset)                       |
| `ANTHROPIC_API_URL`                                                    | Test only: Playwright's Anthropic stand-in. Leave unset                                |
| `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`                             | The phone demo: verifying Twilio's webhooks and the number shown to callers            |

## Firebase

Locally everything runs on the emulators (auth 9399, Firestore 8380, UI http://127.0.0.1:4310); the ports avoid the Firebase defaults so they can run beside other projects. Production is the `studio-artemis-app` project (the `prod` alias in `.firebaserc`).

Data access lives in `lib/repositories/` (Admin SDK, server only). Clients never write to Firestore; [`firestore.rules`](firestore.rules) lets owners read their own documents and admins (custom claim `admin`) read everything. Deploy rules and indexes with:

```bash
npx firebase deploy --only firestore --project prod
```

## Stripe

Prices are found by lookup key, never by id, so the same code works on any account that has been seeded. Every product and inline price carries a fixed Stripe tax code (admin-billed lines are all services); see [docs/billing/alabama-sales-tax.md](docs/billing/alabama-sales-tax.md) for the mapping and [docs/billing/sow-template.md](docs/billing/sow-template.md) for the matching SOW layout. [`scripts/stripe-seed.ts`](scripts/stripe-seed.ts) creates the products and prices from [`lib/stripe/catalog.ts`](lib/stripe/catalog.ts) and is safe to re-run. It seeds the services on sale and leaves the prices of retired plans alone, so their clients keep paying what they signed up for. A new price applies to new subscriptions only. Run it before sending a client one of the services from the admin, whose Checkout uses these products:

```bash
npm run stripe:seed             # test account (refuses live keys)
```

```bash
npm run stripe:seed -- --live   # live account (refuses test keys)
npm run stripe:sync-plans       # store custom monthly plans Stripe holds (one-off backfill)
```

The webhook handles `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `invoice.paid`, `invoice.payment_failed` and `customer.subscription.created|updated|deleted`, idempotently by event id. The app uses Stripe API version `2026-10-28.endive`.

## Scripts and tests

| Script                         | What it does                                                           |
| ------------------------------ | ---------------------------------------------------------------------- |
| `npm run dev`                  | Next.js dev server                                                     |
| `npm run build` / `npm start`  | Production build and server                                            |
| `npm run lint`                 | ESLint, then Prettier check (`npm run format` to fix)                  |
| `npm run typecheck`            | Generates route types, then `tsc --noEmit`                             |
| `npm test`                     | Vitest unit and component tests                                        |
| `npm run test:rules`           | Firestore rules, repository, action and webhook tests on the emulators |
| `npm run test:e2e`             | Playwright smoke suite on the emulators, desktop and mobile            |
| `npm run emulators`            | Firebase Auth and Firestore emulators                                  |
| `npm run set-admin -- <email>` | Grants the `admin` claim (emulators or the real project)               |
| `npm run stripe:seed`          | Creates the Stripe catalog (see above)                                 |

The e2e suite in [`tests/e2e`](tests/e2e) starts the emulators, a Stripe stand-in ([`tests/support/fake-stripe-server.mjs`](tests/support/fake-stripe-server.mjs)) and the app (a dev server locally, a production build on CI), so it needs no accounts or network. It covers the homepage, legal pages, a wizard submission stored in Firestore, sign-up to the portal, plan Checkout, the admin payment link, SEO routes, and axe accessibility checks (serious and critical WCAG A/AA violations fail the run) on public, auth, portal and admin pages. Set `E2E_PORT=3100` when port 3000 is busy, since Playwright reuses whatever server is already there locally.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, typecheck, unit tests and build, the emulator tests, and the e2e suite on every PR and on `main`.

## Go live checklist

Production currently runs on Stripe test keys and shows a "Test mode" banner on billing. Work through these in order.

**Firebase**

- [x] The `Deploy Firestore` workflow deploys rules and indexes on every push to `main` that changes them, authenticating through workload identity federation (no secret). See the [work items deploy notes](docs/features/client-work-items-plan.md#deploy). `npx firebase deploy --only firestore --project prod` deploys by hand.
- [ ] In Firebase Auth, enable the Email/Password and Google providers, and add `studioartemis.io` (plus any Vercel preview hosts you sign in on) to Authorized domains.
- [ ] Confirm Vercel has `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` and the `NEXT_PUBLIC_FIREBASE_*` values for Production. Sessions can't be created without the service account.
- [ ] Make yourself admin: put the three server Firebase values in `.env.local`, sign up on the live site once, run `npm run set-admin -- you@example.com`, then sign in again.

**Stripe**

- [ ] Configure the Customer Portal in the Stripe dashboard (Settings > Billing > Customer portal): which plan changes and payment method updates clients may make. Turn cancellations off there: clients cancel on `/portal/services`, which warns them what stops (their website going offline, ads that keep running) and Stripe's page does not. Keep payment method updates on: the billing page's Update payment method button opens that form directly.
- [ ] To charge sales tax: work through the checklist in [docs/billing/alabama-sales-tax.md](docs/billing/alabama-sales-tax.md) (ADOR registration, the Alabama registration and a specific preset tax code in Stripe), then set `STRIPE_AUTOMATIC_TAX=true` on Vercel. Admin-set amounts are always before tax; until this is on, no tax is added.
- [ ] Turn on Stripe's invoice emails (Settings > Billing > Subscriptions and emails, "Send finalized invoices to customers"). Clients who turn auto pay off get each month's invoice by email, due in 15 days; it also lets clients without an account get their monthly invoices. Every one-time payment now issues a paid invoice too, which Stripe bills as Invoicing usage.
- [ ] Add a webhook endpoint at `https://studioartemis.io/api/stripe/webhook` on API version `2026-10-28.endive`, subscribed to the eight events listed under Stripe above. Set its signing secret as `STRIPE_WEBHOOK_SECRET` on Vercel (Production). Without it, payments and plans never update.
- [ ] Test the full loop on test keys first: subscribe to a plan from `/portal/billing` with card `4242 4242 4242 4242`, then check the plan appears in the portal and the payment in `/admin`.
- [ ] Switch to live: put the live secret key in `.env.local` and run `npm run stripe:seed -- --live`. Then set the live `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` on Vercel, create a second webhook endpoint in live mode (same URL and events) and replace `STRIPE_WEBHOOK_SECRET` with its secret. Repeat the Customer Portal setup in live mode. Redeploy; the Test mode banner disappears.

**AI receptionist demo**

- [ ] Set `ANTHROPIC_API_KEY` on Vercel (Production). The browser, chat and phone demos show "coming soon" until it is set.
- [ ] Buy a voice-capable number in the Twilio Console (Phone Numbers > Buy a number).
- [ ] Set `TWILIO_AUTH_TOKEN` (Console > Account info) and `TWILIO_PHONE_NUMBER` (the number in E.164 form, like `+15550102030`) on Vercel (Production), then redeploy. The phone card on the demo hub shows the number once both are set.
- [ ] On the number's Voice configuration, set "A call comes in" to Webhook, `https://studioartemis.io/api/receptionist/twilio/voice`, HTTP POST, and "Call status changes" to `https://studioartemis.io/api/receptionist/twilio/status`, HTTP POST. Use exactly these URLs: requests are verified against `NEXT_PUBLIC_SITE_URL`, so a `www.` or preview host fails with 403.
- [ ] Grant yourself the phone demo from `/admin/demo-access`, call the number, key in the code from the hub and talk to the receptionist. Afterwards the call shows in `/admin/calls` with a summary, and the hub's minutes left go down.
- [ ] Mention call and chat transcripts in the Privacy Policy.

**Vercel and site**

- [ ] Set `NEXT_PUBLIC_SITE_URL=https://studioartemis.io` for Production (already set; check it if the domain changes).
- [ ] Set `NEXT_PUBLIC_BOOKING_URL` to your scheduler link (Cal.com, Calendly) to show "Book a call" after a project request.
- [ ] After deploying, check `https://studioartemis.io/robots.txt`, `/sitemap.xml` and a link preview of the homepage, and submit the sitemap in Google Search Console.
