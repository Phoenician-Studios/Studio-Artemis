# Studio Artemis: agent guide

Read [`docs/features/studio-artemis-app-feature-plan.md`](docs/features/studio-artemis-app-feature-plan.md) first. Designs live in [`docs/design/`](docs/design/).

## Stack

Next.js (App Router, TypeScript strict), Tailwind v4, shadcn/ui, Heroicons (`@heroicons/react`), zod, Firebase (Auth + Firestore, emulators locally), Stripe, Vitest + React Testing Library, Playwright.

## How we work

- **Test first.** Write the failing test, then the code. Every behavior change ships with tests. Unit tests sit next to the code as `*.test.ts(x)`; Firestore rules tests and Playwright specs live in `tests/`.
- **E2E stays lean.** One happy-path Playwright test per feature; edge cases and validation go in unit tests. Specs run in parallel, so each test makes its own accounts and data (`newAccount`, `seedClient`).
- **Reuse components.** UI primitives come from shadcn/ui in `components/ui/` (add with `npx shadcn@latest add <name>`), themed via the CSS variables in `app/globals.css`. Composed components go in `components/<domain>/`. Never copy-paste markup between pages; extract a component.
- **Icons:** Heroicons only (`@heroicons/react/24/outline` or `/24/solid`). The logo is `components/brand/wordmark.tsx` (`logo-mark.tsx` is the A and arrow alone, for tight spots).
- **Separation of concerns.** Routes and server actions are thin: parse input with a zod schema from `lib/validation/`, call a service in `lib/services/`, return. Services hold business logic. Repositories in `lib/repositories/` are the only code that touches Firestore. SDK wrappers live in `lib/firebase/` and `lib/stripe/`. Components never import repositories or SDKs.
- **Env:** read only through `lib/env.ts` (zod-validated). Secrets are server-only; never prefix them with `NEXT_PUBLIC_`.
- **Clean code:** no `any`, named exports, `type` over `interface`, small single-purpose functions, intention-revealing names, guard clauses, errors thrown and handled at boundaries. Comments explain why, not what.
- **Security:** validate every server action input, verify Stripe webhook signatures, payment state only from webhooks, deny-by-default Firestore rules.

## Conventions set by the scaffold

- **Routes and links:** internal paths come from `lib/routes.ts`; company details and nav links from `lib/site-config.ts`. Never hardcode a path or the studio email in a component.
- **Layout:** marketing pages live in the `app/(marketing)/` route group, which wraps them in `SiteHeader` and `SiteFooter`. Wrap section content in `components/layout/container.tsx` (1200px content width, 24px gutters).
- **Theme:** brand tokens are CSS variables in `app/globals.css`, mapped to shadcn names (`bg-card`, `text-muted-foreground`, `border-input`, `bg-primary hover:bg-primary-hover`, `text-subtle-foreground`). Use those utilities, not hex values. Light is the default theme; put `data-theme="dark"` (or `<Section tone="night">`) on a band that stays dark in both. Fonts: `font-heading` (Space Grotesk), `font-sans` (Inter).
- **shadcn/ui:** `npx shadcn@latest add <name>` generates with Lucide icons. Swap them for Heroicons before committing (ESLint blocks `lucide-react`).
- **Exports:** named exports and `const` arrow components everywhere. Exceptions: Next.js route files (`page`, `layout`, ...) and tool configs need default exports, and generated shadcn primitives in `components/ui/` keep their upstream `function` form so `shadcn add` updates stay clean. ESLint enforces both rules and their exceptions.
- **Env:** client values via `clientEnv`; server values via `getServerEnv()`, which throws if called in the browser. Add new variables to the schema in `lib/env.ts` and to `.env.example`.
- **Cache Components is on** (`next.config.ts`). Reading the clock or randomness during render needs `"use cache"`, `<Suspense>`, or `connection()`; see `components/layout/current-copyright-notice.tsx`. Nav tabs are their own pages: Services explains each service in full from `lib/content/services.ts`, and Work and AI assistants use a `MarketingPage` intro.
- **SEO:** public pages export `publicPageMetadata(...)` and auth, portal and admin pages `privatePageMetadata(title)` (noindex) from `lib/seo/page-metadata.ts`. Add new public routes to `app/sitemap.ts` and `lib/analytics/measured-paths.ts` (Google Analytics counts only the pages listed there). Generated images (`app/opengraph-image.tsx`, `app/icon.tsx`, `app/apple-icon.tsx`) take colors from `lib/brand-colors.ts`.
- **Accessibility:** `tests/e2e/accessibility.spec.ts` runs axe on every page; add new pages there. Serious and critical violations fail CI.
- **Bots:** public forms and the receptionist call `isBotRequest()` (`lib/security/is-bot-request.ts`) first. A new page with one of these forms must be listed in `lib/security/bot-protected-routes.ts`, or real visitors are refused. New third-party scripts, frames or APIs go in `lib/security/security-headers.ts`. Rate limits use `createRateLimiter` (Firestore, shared by all servers).
- **Auth:** the httpOnly `session` cookie (Firebase session cookie, set by `/api/auth/session`) is the only session; the client SDK keeps nothing. In server code use `getCurrentUser()` / `requireUser(path)` / `requireAdmin(path)` from `lib/auth/current-user.ts`, and call them in every protected page and server action: `proxy.ts` only checks the cookie exists, and layouts don't re-run on navigation. Grant admin with `npm run set-admin -- <email>` for the first admin; after that, admins grant it from `/admin/settings`.
- Read the bundled Next.js docs in `node_modules/next/dist/docs/` before using an unfamiliar API (see `AGENTS.md`).

## Commands

```bash
npm run dev          # Next.js dev server
npm run emulators    # Firebase auth + firestore emulators
npm run lint
npm run typecheck
npm test             # Vitest
npm run test:rules   # Firestore rules tests on the emulator
npm run test:e2e     # Playwright on the emulators (E2E_PORT=3100 to avoid a busy :3000)
npm run build
```

Before opening a PR: all of the above pass, then run the `hzblj-skills:clean-review` skill on your diff and fix what it finds. If that plugin isn't installed, run `/code-review` on the diff instead.

## PRs

Short title and description, no em dashes, no hard-wrapped paragraphs. `Closes #<issue>`. Include before/after or design-vs-build screenshots for UI work.

CI runs e2e on a PR only when it has the `run-e2e` label, and then desktop only. Add the label only once a PR is final, and only if it touches something e2e protects and unit tests can't: auth and session (`lib/auth/`, `proxy.ts`, `app/api/auth/`, sign-in, sign-up and verification flows), payments, Stripe or webhooks, the app shell or navigation, `next.config.ts`, Playwright config, specs or support files, or framework and dependency upgrades. Everything else relies on unit tests. A full run (desktop and mobile) can be started by hand with `workflow_dispatch` when needed. Don't dispatch extra full e2e runs on PR branches.

### Code review on every PR

Every PR gets an AI review, tried in this order:

1. **Greptile** reviews automatically and usually starts within a minute of the PR opening or a push. If it shows no sign of starting after about 2 minutes, post a top-level PR comment `@greptileai review` once.
2. **Codex**, if Greptile still hasn't started about 5 minutes after that tag, or can't review (usage limit, not connected): post a top-level PR comment `@codex review`.
3. **`/code-review`**, if Codex isn't available: it hasn't reacted or reviewed about 15 minutes after the tag, or it replies that it can't (not connected to the repo, usage limit). Run the `/code-review` skill on the PR locally and fix what it finds.

Address every finding from whichever reviewer ran (`/address-pr-feedback`) before merging. When re-requesting a review after a push, tag the same reviewer that reviewed last.

## Brand tokens

Night Ink `#0B0F1A` (background), Surface `#121828`, Border `#1C2233` / `#2A3245`, Moon Silver `#E8E6E1` (text), Muted `#B7BCC8`, Arrow Mint `#7CE0C3` (primary; hover `#B5F2DF`). Display font Space Grotesk, body Inter (via `next/font`). Pill buttons (`rounded-full`), 16px card radius.
