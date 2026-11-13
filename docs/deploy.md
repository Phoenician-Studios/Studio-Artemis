# Deploy (Cloudflare Workers)

The site runs on Cloudflare Workers, built with the [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare), the same way Cenk Reklam deploys. It replaced Vercel.

## What runs where

| Part | Where | How |
| --- | --- | --- |
| `/_next/static/*`, `public/`, prerendered routes (`/robots.txt`, `/sitemap.xml`, icons, share image, `/start-project`) | Worker **static assets** | Served from the edge without running the Worker. |
| Pages, server actions, `/api/auth/session`, `/api/stripe/webhook`, `proxy.ts` | The **Worker** (`.open-next/worker.js`) | Next.js server on workerd with `nodejs_compat`. |
| Images (`next/image`) | Cloudflare Images binding (`IMAGES`) | Resized on request. |

The build-time cache is served read-only from static assets (`open-next.config.ts`), so the Worker needs no R2, KV or D1 bindings.

### Why Workers and not Pages

Cloudflare recommends Workers for Next.js; Pages gets no new features and OpenNext only targets Workers. Static assets on Workers are free and unlimited, as on Pages.

### What changed to run on Workers

Workers are not Node.js. These changes keep the app working there, and the `e2e-worker` CI job runs the whole Playwright suite on a Worker build to keep it that way:

- **Firebase on the server goes over REST** (`lib/firebase/firestore-rest.ts`, `auth-rest.ts`, `google-access-token.ts`). firebase-admin's Firestore client builds code with `new Function`, which Workers forbid. The REST clients cover what the repositories and session auth use, with the same checks as the Admin SDK (session cookie signature, issuer, audience, expiry and revocation). ESLint blocks `firebase-admin` imports outside the e2e helpers.
- **Cache Components is off.** On Workers, OpenNext serves Partial Prerendering shells without streaming in their dynamic parts (the session-aware header, portal and admin content), and a full Cache Components render never finishes on workerd. Pages that read the session cookie now render per request.
- **Stripe webhooks verify with `constructEventAsync`.** The Stripe SDK uses WebCrypto on Workers, which is async only.
- **The client IP comes from `cf-connecting-ip`.** On Cloudflare the first `x-forwarded-for` entry is whatever the visitor sent.
- **Nothing reads project files at runtime.** `app/opengraph-image.tsx` loads its font when the image renders at build time, not at module load.

## What deploys when

`.github/workflows/ci.yml`:

| Event | Jobs |
| --- | --- |
| Push to `main` | `verify`, `emulator-tests`, `e2e`, `e2e-worker` in parallel → `deploy` (`opennextjs-cloudflare deploy`, production) |
| Pull request from this repo | the same checks → `deploy` (`opennextjs-cloudflare upload --preview-alias pr-<n>`, non-blocking) |
| Pull request from a fork, or setup missing | `deploy` prints *Deploy skipped* and passes |

The deployed URL is printed in the run summary. PR previews share the production Worker's secrets, so they use the production Firebase project and Stripe keys.

## One-time setup (owner)

1. **Cloudflare plan.** Workers Paid ($5/month) is recommended. The Worker fits the free plan's 3 MB limit (about 2.7 MB compressed), but the free plan allows only 10 ms of CPU per request, and server-rendering a page often needs more.
2. **workers.dev subdomain.** Dashboard → *Workers & Pages* → accept the suggested `<something>.workers.dev` subdomain.
3. **API token.** *My Profile* → *API Tokens* → *Create Token* → template **Edit Cloudflare Workers**. Leave *Client IP Address Filtering* empty (GitHub runners have no fixed IP). Add *Zone → Workers Routes → Edit* once the domain is on Cloudflare.
4. **GitHub secrets** (repo → *Settings* → *Secrets and variables* → *Actions* → *Secrets*):
   - `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (*Workers & Pages* → right-hand column).
   - `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (the service account, as on Vercel).
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.
5. **GitHub variables** (same page, *Variables* tab). These are public and inlined into the bundle at build time:
   - `NEXT_PUBLIC_SITE_URL` (`https://studioartemis.io`), `NEXT_PUBLIC_BOOKING_URL`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.
   - `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`.
   - `FIREBASE_PROJECT_ID` (`studio-artemis-app`), uploaded to the Worker as a secret.

   Copy the values from Vercel (*Project* → *Settings* → *Environment Variables*, Production). The deploy skips until `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_FIREBASE_PROJECT_ID` are set, so a build can never ship pointing at the emulator-only demo project.
6. **Merge to `main`.** The `deploy` job creates the Worker `studio-artemis` and uploads the server secrets. A secret left unset in GitHub keeps whatever value the Worker already has (set or change one by hand with `npx wrangler secret put <NAME>`).
7. **Check the workers.dev URL.** Add its host to Firebase Auth → *Settings* → *Authorized domains* to sign in there, then try sign-up, the portal, and a Stripe test webhook (Stripe dashboard → webhook → *Send test event*, pointed at the workers.dev URL).

## Moving studioartemis.io off Vercel

1. **Add the domain to Cloudflare.** *Domains* → *Onboard a domain* → `studioartemis.io` → Free plan. Review the imported DNS records, then switch the nameservers at the registrar to the two Cloudflare shows. Wait until the zone is **Active**. (If the domain is registered at Vercel, transfer it out or point its nameservers at Cloudflare.)
2. **Attach it to the Worker.** *Workers & Pages* → `studio-artemis` → *Settings* → *Domains & Routes* → *Add* → *Custom domain* → `studioartemis.io` (and `www.studioartemis.io`, or a redirect rule from `www`). Delete any leftover `A`/`CNAME` records pointing at Vercel first.
3. **Nothing else changes:** the Stripe webhook URL, Firebase authorized domain and `NEXT_PUBLIC_SITE_URL` stay `https://studioartemis.io`.
4. **Check** `/robots.txt`, `/sitemap.xml`, sign-in, and a Stripe test webhook on the live domain.
5. **Remove the domain from the Vercel project, then downgrade or delete the Vercel project** to stop the Pro plan.

## Local preview of the Worker

```bash
npm run emulators            # terminal 1
npm run preview -- --var FIRESTORE_EMULATOR_HOST:127.0.0.1:8380 --var FIREBASE_AUTH_EMULATOR_HOST:127.0.0.1:9399
npm run build:worker && npm run test:e2e:worker   # the e2e suite on the Worker
```

The Worker reads its server settings from wrangler vars (`--var`, or a `.dev.vars` file), not from `.env.local`. The two e2e tests that need the Stripe stand-in are tagged `@stripe-stand-in` and only run against the dev server: production builds ignore `STRIPE_API_URL` on purpose.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Cannot use the access token from location` (code 9109) | The API token has IP filtering. Remove it. |
| `Authentication error` (code 10000) | The token lacks a permission; recreate it from *Edit Cloudflare Workers*. |
| `You need to register a workers.dev subdomain` | Setup step 2. |
| Preview step: `This Worker does not exist` | Expected until the first production deploy; non-blocking. |
| Sign-in fails with "Firebase server credentials are missing" in the Worker logs | `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` or `FIREBASE_PRIVATE_KEY` is not set on the Worker. |
| Stripe webhooks return 400 | `STRIPE_WEBHOOK_SECRET` on the Worker doesn't match the endpoint's signing secret. |

Worker logs: *Workers & Pages* → `studio-artemis` → *Observability*, or `npx wrangler tail`.

## Rules for later work

- No `firebase-admin` in app code; extend the REST clients in `lib/firebase/` instead (ESLint enforces this).
- Don't turn Cache Components back on without running `npm run test:e2e:worker`; it breaks on Workers today.
- Nothing may read the filesystem (`fs`, `process.cwd()`) at request time or at module load of anything a page imports.
- Webhook signature checks and other crypto must be async (WebCrypto).
- Runtime revalidation (ISR, `revalidateTag`, `revalidatePath`) needs an R2 incremental cache and a tag cache in `open-next.config.ts` first.
