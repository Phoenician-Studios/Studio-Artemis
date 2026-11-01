---
name: start
description: Bootstrap every agent session with the current repo's rules, coding standards, and safety constraints. Use when the user runs /start, starts a new coding or review session, or asks for project context before implementing or reviewing.
disable-model-invocation: true
---

# /start

Load the current repo's context so coding and review work follows its standards and safety rules.

Works in Cursor, Claude Code, and other Agent Skills–compatible tools via `/start`. Personal skill at `~/.claude/skills/start/`; works in any repo.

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

Read whichever of these exist at the repo root, in order:

1. `AGENTS.md` and/or `CLAUDE.md` — non-negotiables (follow any `@file` includes)
2. `docs/AGENT_CONTEXT.md` — full rules, standards, safety prompts
3. `.cursor/rules/` — scan rule descriptions; open the ones relevant to the likely task

If `docs/AGENT_CONTEXT.md` exists, treat it as source of truth over older docs and note any conflict. If none of these exist, say so and rely on `README.md` plus the code.

### 2. Skim hard operational rules

Read enough to avoid unsafe defaults (deep-dive only if the task needs it), when present:

- `README.md` — quickstart, warnings about production data or credentials
- `docs/ARCHITECTURE.md` (or similar) — server vs client boundaries, data flow
- `docs/local-development.md` (or similar) — emulators, seed data, local env setup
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
- Prefer recording new standing conventions in the repo's rules file (`AGENTS.md`, `docs/AGENT_CONTEXT.md`) over chat-only agreements

## Skill chain

```
/start               → load standards + safety
/plan-feature        → write docs/features/<slug>-feature-plan.md
/feature-context     → implement from Handoff
/handoff             → refresh Status + Handoff
/address-pr-feedback → fix PR review threads + docs/AGENT_LESSONS.md
```

## Repo-specific overrides

If the repo has its own `.claude/skills/start/` (or `.cursor/skills/start/`), that project copy is more specific; follow it instead of this personal one.
