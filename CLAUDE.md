# Studio Artemis: agent guide

Read [`docs/features/studio-artemis-app-feature-plan.md`](docs/features/studio-artemis-app-feature-plan.md) first. Designs live in [`docs/design/`](docs/design/).

## Stack

Next.js (App Router, TypeScript strict), Tailwind v4, shadcn/ui, Heroicons (`@heroicons/react`), zod, Firebase (Auth + Firestore, emulators locally), Stripe, Vitest + React Testing Library, Playwright.

## How we work

- **Test first.** Write the failing test, then the code. Every behavior change ships with tests. Unit tests sit next to the code as `*.test.ts(x)`; Firestore rules tests and Playwright specs live in `tests/`.
- **Reuse components.** UI primitives come from shadcn/ui in `components/ui/` (add with `npx shadcn@latest add <name>`), themed via the CSS variables in `app/globals.css`. Composed components go in `components/<domain>/`. Never copy-paste markup between pages; extract a component.
- **Icons:** Heroicons only (`@heroicons/react/24/outline` or `/24/solid`). The logo mark is `components/brand/logo-mark.tsx`.
- **Separation of concerns.** Routes and server actions are thin: parse input with a zod schema from `lib/validation/`, call a service in `lib/services/`, return. Services hold business logic. Repositories in `lib/repositories/` are the only code that touches Firestore. SDK wrappers live in `lib/firebase/` and `lib/stripe/`. Components never import repositories or SDKs.
- **Env:** read only through `lib/env.ts` (zod-validated). Secrets are server-only; never prefix them with `NEXT_PUBLIC_`.
- **Clean code:** no `any`, named exports, `type` over `interface`, small single-purpose functions, intention-revealing names, guard clauses, errors thrown and handled at boundaries. Comments explain why, not what.
- **Security:** validate every server action input, verify Stripe webhook signatures, payment state only from webhooks, deny-by-default Firestore rules.

## Commands

```bash
npm run dev          # Next.js dev server
npm run emulators    # Firebase auth + firestore emulators
npm run lint
npm run typecheck
npm test             # Vitest
npm run test:rules   # Firestore rules tests on the emulator
npm run test:e2e     # Playwright
npm run build
```

Before opening a PR: all of the above pass, then run the `hzblj-skills:clean-review` skill on your diff and fix what it finds.

## PRs

Short title and description, no em dashes, no hard-wrapped paragraphs. `Closes #<issue>`. Include before/after or design-vs-build screenshots for UI work.

## Brand tokens

Night Ink `#0B0F1A` (background), Surface `#121828`, Border `#1C2233` / `#2A3245`, Moon Silver `#E8E6E1` (text), Muted `#B7BCC8`, Arrow Mint `#7CE0C3` (primary; hover `#B5F2DF`). Display font Space Grotesk, body Inter (via `next/font`). Pill buttons (`rounded-full`), 16px card radius.
