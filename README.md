# Studio Artemis

Website, project intake, client portal and Stripe billing for Studio Artemis LLC. Next.js (App Router), Firebase (Auth + Firestore), Stripe, deployed on Cloudflare Workers with OpenNext (see [docs/deploy.md](docs/deploy.md)) at [studioartemis.io](https://studioartemis.io).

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
| `NEXT_PUBLIC_FIREBASE_*`                                               | Browser sign-in against the real Firebase project                                      |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Admin SDK on the server (sessions, Firestore)                                          |
| `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`               | Local development against the emulators                                                |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`              | Checkout, Customer Portal, payment links                                               |
| `STRIPE_WEBHOOK_SECRET`                                                | Verifying `/api/stripe/webhook`; payments and plans only update through it             |
| `STRIPE_API_URL`                                                       | Test only: Playwright's Stripe stand-in. Leave unset                                   |

## Firebase

Locally everything runs on the emulators (auth 9399, Firestore 8380, UI http://127.0.0.1:4310); the ports avoid the Firebase defaults so they can run beside other projects. Production is the `studio-artemis-app` project (the `prod` alias in `.firebaserc`).

Data access lives in `lib/repositories/` (Admin SDK, server only). Clients never write to Firestore; [`firestore.rules`](firestore.rules) lets owners read their own documents and admins (custom claim `admin`) read everything. Deploy rules and indexes with:

```bash
npx firebase deploy --only firestore --project prod
```

## Stripe

Prices are found by lookup key, never by id, so the same code works on any account that has been seeded. [`scripts/stripe-seed.ts`](scripts/stripe-seed.ts) creates the products and prices from [`lib/stripe/catalog.ts`](lib/stripe/catalog.ts) and is safe to re-run:

```bash
npm run stripe:seed             # test account (refuses live keys)
```

```bash
npm run stripe:seed -- --live   # live account (refuses test keys)
```

The webhook handles `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `invoice.paid`, `invoice.payment_failed` and `customer.subscription.created|updated|deleted`, idempotently by event id. The app uses Stripe API version `2026-10-28.endive`.

## Scripts and tests

| Script                         | What it does                                                           |
| ------------------------------ | ---------------------------------------------------------------------- |
| `npm run dev`                  | Next.js dev server                                                     |
| `npm run build` / `npm start`  | Production build and server (Node)                                     |
| `npm run build:worker`         | Cloudflare Worker build (OpenNext), `npm run preview` to run it        |
| `npm run lint`                 | ESLint, then Prettier check (`npm run format` to fix)                  |
| `npm run typecheck`            | Generates route types, then `tsc --noEmit`                             |
| `npm test`                     | Vitest unit and component tests                                        |
| `npm run test:rules`           | Firestore rules, repository, action and webhook tests on the emulators |
| `npm run test:e2e`             | Playwright smoke suite on the emulators, desktop and mobile            |
| `npm run test:e2e:worker`      | The same suite against the Worker build (`npm run build:worker` first) |
| `npm run emulators`            | Firebase Auth and Firestore emulators                                  |
| `npm run set-admin -- <email>` | Grants the `admin` claim (emulators or the real project)               |
| `npm run stripe:seed`          | Creates the Stripe catalog (see above)                                 |

The e2e suite in [`tests/e2e`](tests/e2e) starts the emulators, a Stripe stand-in ([`tests/support/fake-stripe-server.mjs`](tests/support/fake-stripe-server.mjs)) and a dev server, so it needs no accounts or network. It covers the homepage, legal pages, a wizard submission stored in Firestore, sign-up to the portal, plan Checkout, the admin payment link, SEO routes, and axe accessibility checks (serious and critical WCAG A/AA violations fail the run) on public, auth, portal and admin pages. Set `E2E_PORT=3100` when port 3000 is busy, since Playwright reuses whatever server is already there locally.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, typecheck, unit tests and build, the emulator tests, and the e2e suite on the dev server and on the Worker build on every PR and on `main`, then deploys to Cloudflare ([docs/deploy.md](docs/deploy.md)).

## Go live checklist

Production currently runs on Stripe test keys and shows a "Test mode" banner on billing. Work through these in order.

**Firebase**

- [ ] Deploy Firestore rules and indexes: `npx firebase deploy --only firestore --project prod` (includes the request status and payment-by-request indexes added with the admin view).
- [ ] In Firebase Auth, enable the Email/Password and Google providers, and add `studioartemis.io` (plus the `workers.dev` host and any preview hosts you sign in on) to Authorized domains.
- [ ] Set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` and the `NEXT_PUBLIC_FIREBASE_*` values in GitHub for the Cloudflare deploy ([docs/deploy.md](docs/deploy.md#one-time-setup-owner)). Sessions can't be created without the service account.
- [ ] Make yourself admin: put the three server Firebase values in `.env.local`, sign up on the live site once, run `npm run set-admin -- you@example.com`, then sign in again.

**Stripe**

- [ ] Configure the Customer Portal in the Stripe dashboard (Settings > Billing > Customer portal): which plan changes, cancellations and payment method updates clients may make.
- [ ] Add a webhook endpoint at `https://studioartemis.io/api/stripe/webhook` on API version `2026-10-28.endive`, subscribed to the eight events listed under Stripe above. Set its signing secret as the `STRIPE_WEBHOOK_SECRET` GitHub secret (uploaded to the Worker on deploy). Without it, payments and plans never update.
- [ ] Test the full loop on test keys first: subscribe to a plan from `/portal/billing` with card `4242 4242 4242 4242`, then check the plan appears in the portal and the payment in `/admin`.
- [ ] Switch to live: put the live secret key in `.env.local` and run `npm run stripe:seed -- --live`. Then set the live `STRIPE_SECRET_KEY` (GitHub secret) and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (GitHub variable), create a second webhook endpoint in live mode (same URL and events) and replace `STRIPE_WEBHOOK_SECRET` with its secret. Repeat the Customer Portal setup in live mode. Redeploy; the Test mode banner disappears.

**Cloudflare and site**

- [ ] Finish the one-time Cloudflare setup and move `studioartemis.io` off Vercel ([docs/deploy.md](docs/deploy.md)), then cancel Vercel Pro.

- [ ] Set the `NEXT_PUBLIC_SITE_URL=https://studioartemis.io` GitHub variable (check it if the domain changes).
- [ ] Set the `NEXT_PUBLIC_BOOKING_URL` GitHub variable to your scheduler link (Cal.com, Calendly) to show "Book a call" after a project request.
- [ ] After deploying, check `https://studioartemis.io/robots.txt`, `/sitemap.xml` and a link preview of the homepage, and submit the sitemap in Google Search Console.
