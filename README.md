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

| Script                                     | What it does                                                        |
| ------------------------------------------ | ------------------------------------------------------------------- |
| `npm run dev`                              | Next.js dev server                                                  |
| `npm run build` / `npm start`              | Production build and server                                         |
| `npm run lint`                             | ESLint, then Prettier check (`npm run format` to fix)               |
| `npm run typecheck`                        | Generates route types, then `tsc --noEmit`                          |
| `npm test`                                 | Vitest unit and component tests                                     |
| `npm run test:e2e`                         | Playwright smoke tests (run `npx playwright install chromium` once) |
| `npm run emulators` / `npm run test:rules` | Placeholders until the Firebase foundation issue                    |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, and build on every PR and on `main`.
