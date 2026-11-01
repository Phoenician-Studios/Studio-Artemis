# Studio Artemis

Website and client portal for Studio Artemis LLC. Next.js, Firebase, Stripe.

See [the feature plan](docs/features/studio-artemis-app-feature-plan.md) and [CLAUDE.md](CLAUDE.md) for architecture and conventions. Designs are in [docs/design](docs/design).

## Getting started

Requires Node 24+.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Scripts

| Script                         | What it does                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| `npm run dev`                  | Next.js dev server                                                                   |
| `npm run build` / `npm start`  | Production build and server                                                          |
| `npm run lint`                 | ESLint, then Prettier check (`npm run format` to fix)                                |
| `npm run typecheck`            | Generates route types, then `tsc --noEmit`                                           |
| `npm test`                     | Vitest unit and component tests                                                      |
| `npm run test:e2e`             | Playwright on the Firebase emulators (run `npx playwright install chromium` once)    |
| `npm run emulators`            | Firebase Auth and Firestore emulators (UI at http://127.0.0.1:4310)                  |
| `npm run test:rules`           | Firestore rules and repository tests on the emulators (needs Java 21+)               |
| `npm run set-admin -- <email>` | Grants the `admin` claim (emulators or the real project, see `scripts/set-admin.ts`) |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, build, and the emulator tests on every PR and on `main`.

## Firebase

Locally everything runs on the emulator-only `demo-studio-artemis` project, so no credentials are needed. Run `npm run emulators`, and to point the Admin SDK at them during `npm run dev`, uncomment the two `*_EMULATOR_HOST` lines in `.env.local`. The emulator ports (auth 9399, Firestore 8380) avoid the Firebase defaults so they can run beside other projects.

Production uses the `studio-artemis-app` project (the `prod` alias in `.firebaserc`). Deploy rules and indexes with `firebase deploy --only firestore --project prod`.

Data access lives in `lib/repositories/` (Admin SDK, server only); schemas in `lib/validation/`, types in `lib/types/models.ts`. Clients never write to Firestore; `firestore.rules` only lets owners read their own documents and admins (custom claim `admin`) read everything.
