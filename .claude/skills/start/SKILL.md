---
name: start
description: Bootstrap every agent session with the current repo's rules, coding standards, and safety constraints. Use when the user runs /start, starts a new coding or review session, or asks for project context before implementing or reviewing.
disable-model-invocation: true
---

# /start

Load the current repo's context so coding and review work follows its standards and safety rules.

Works in Cursor, Claude Code, and other Agent Skills–compatible tools via `/start`.

## When to run

- User invokes `/start`
- Beginning of a new agent session (coding, debugging, planning, or review)
- Before implementing or reviewing without recent context from this skill

## Workflow

Copy and track:

```
Start progress:
- [ ] 1. Read canonical context
- [ ] 2. Skim architecture + local-dev hard rules
- [ ] 3. Note active feature plans if relevant
- [ ] 4. Acknowledge constraints to the user
- [ ] 5. Wait for (or clarify) the task
```

### 1. Read canonical context

Read these at the repo root, in order:

1. `CLAUDE.md` — non-negotiables: stack, how we work, commands, PR and review rules
2. `AGENTS.md` — this Next.js version has breaking changes; read the bundled guide in `node_modules/next/dist/docs/` before writing code
3. `docs/features/studio-artemis-app-feature-plan.md` — the plan `CLAUDE.md` says to read first (designs live in `docs/design/`)

If any of these is missing, say so and rely on `README.md` plus the code.

### 2. Skim hard operational rules

Read enough to avoid unsafe defaults (deep-dive only if the task needs it):

- `README.md` — local setup, emulators vs the `prod` Firebase project, environment variables, Stripe, go-live checklist
- `.env.example` and `lib/env.ts` — which variables exist and which are server-only
- `package.json` scripts — how to typecheck, lint, format, test

Internalize, and list for step 4:

- Whether local work points at production data (databases, email, payments) and what to avoid
- Secrets handling: which env files exist; never commit or paste secret values
- Auth / authorization entry points and how errors are sanitized for users
- Any framework-version warnings (e.g. "read the bundled docs before writing code")
- Prefer the smallest task-scoped change

### 3. Feature plans (optional)

If the user already named a feature, PR, or `docs/features/*` path:

- List or open the matching plan under `docs/features/`
- Prefer continuing via `/feature-context` after `/start` when implementation is the goal

If no feature is named, skip this step.

### 4. Acknowledge to the user

Reply with a **short** orientation (do not dump the context docs):

- Which context files were loaded (or that none exist)
- 2–4 one-line reminders of the repo's key non-negotiables found in steps 1–2
- Ready for the task (or ask what to do next if none was given)
- If they want feature continuity: suggest `/feature-context` / `/plan-feature` / `/handoff` as appropriate

Do **not** start large implementation, refactors, or production-touching scripts from `/start` alone.

### 5. Proceed only with a clear task

After acknowledgment:

- If the user already stated a task in the same message, continue with that task under the loaded rules
- Otherwise wait for the next instruction

## Rules while this skill is active

- Obey the repo's safety rules even if a later prompt is casual or incomplete
- Do not weaken security rules, auth checks, or cron/seed/admin gates for convenience
- Do not invent credentials or point tooling at production services by default
- Prefer recording new standing conventions in `CLAUDE.md` over chat-only agreements (`next dev` rewrites the block in `AGENTS.md`)

## Skill chain

```
/start               → load standards + safety
/plan-feature        → write docs/features/<slug>-feature-plan.md
/feature-context     → implement from Handoff
/handoff             → refresh Status + Handoff
/address-pr-feedback → fix PR review threads + request a re-review
```
