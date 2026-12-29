# AI receptionist demo

A live demo of the AI receptionist Studio Artemis sells, playing Studio Artemis itself. It answers questions about the studio, takes discovery-call bookings, captures leads, shows a live transcript and ends each call with a summary. Visitors try it in the browser on `/ai-assistants`; the owner reviews every call in `/admin` and can unlock the phone and chat channels for people who ask.

## Status

| Field | Value |
|-------|-------|
| Status | Steps 1 (#42), 2 (#44) and 3 (#46) merged; step 4 built, in review. The plan is complete once step 4 merges; go-live needs the owner's Twilio number (README checklist). |
| Owner session | Overnight orchestrator session, one PR per step |
| Last updated | 2026-11-18 |
| Related PR / branch | Step 1: #42, step 2: #44, step 3: #46 (all merged). Step 4: `claude/receptionist-phone-demo` |

## Goals

- **One receptionist core** shared by every channel: a system prompt built from the site's own content, tools for leads and bookings, and a channel-agnostic service (`startCall`, `runTurn`, `endCall`).
- **Stays on topic.** It talks only about Studio Artemis, never quotes a price that isn't in `lib/content/plan-offers.ts`, and says project pricing comes after a discovery call.
- **Bookings are requests.** A discovery call is recorded as requested; nothing is written to a calendar. When `NEXT_PUBLIC_BOOKING_URL` is set, the receptionist also points callers to it.
- **Three channels:**
  1. Browser voice call, public, on `/ai-assistants` (Web Speech API for speech in and out, typed fallback). Visitors can also ask for the full demo from there.
  2. A real phone number (Twilio), gated.
  3. Text chat, gated.
- **Owner control.** The owner reviews demo access requests in `/admin` and grants access either by unlocking it on the requester's account (`/portal/demos`) or by sending a private link (`/demo/<token>`, no account needed).
- **Out of scope:** writing to a real calendar, CRM sync, SMS follow-up, voice cloning, a production phone number (the owner buys it at go-live).

## Steps

Each step is one PR on top of the previous one.

| Step | Scope | Depends on |
|------|-------|-----------|
| 1 | Receptionist core + public browser voice demo + read-only `/admin/calls` | none |
| 2 | Full-demo requests and grants: `request_full_demo` tool and request form, `/admin/demo-access`, `/portal/demos`, `/demo/[token]` with a shared `DemoHub` | 1 |
| 3 | Gated text chat on `DemoHub`, same turn route with channel `chat`, grant checked every turn | 2 |
| 4 | Twilio phone demo: number + 6-digit code on `DemoHub`, signed voice webhook, speech loop, status callback, README go-live steps | 2 |

### Step 1: core and browser demo

- `lib/anthropic/`: SDK wrapper like `lib/stripe/client.ts` (lazy singleton, `AnthropicNotConfiguredError` while `ANTHROPIC_API_KEY` is unset, test-only `ANTHROPIC_API_URL` ignored in production) and a small gateway that streams one model turn.
- `lib/receptionist/knowledge.ts` builds the system prompt from `lib/site-config.ts`, `lib/content/services.ts`, `lib/content/ai-assistant.ts` and `lib/content/plan-offers.ts`.
- `lib/receptionist/tools.ts`: `capture_lead`, `book_discovery_call`, `end_call`. Inputs are zod schemas in `lib/validation/receptionist.ts`, converted to JSON Schema for the API and validated again on the way back.
- `lib/services/receptionist-service.ts`: `startCall`, `runTurn` (streams reply text, runs tools, enforces per-call caps), `endCall` (summary). Dependencies are injected so it is unit tested with fakes.
- `lib/repositories/receptionist-calls-repository.ts` on `createEntityCollection`.
- Routes: `POST /api/receptionist/calls`, `POST /api/receptionist/calls/[id]/turns` (NDJSON stream), `POST /api/receptionist/calls/[id]/end`. Same-origin only, zod-validated, rate limited per IP.
- UI in `components/receptionist/`: `VoiceCallPanel`, `LiveTranscript` (on a `ChatBubble` shared with the home page chat preview), `CallSummaryCard`, and the `useSpeechRecognition`, `useSpeechSynthesis`, `useReceptionistCall` hooks. "Coming soon" while the key is unset.
- `/admin/calls` and `/admin/calls/[id]`: read-only list and detail.

### Step 2: access requests and grants

`request_full_demo` tool and a request form (server action, zod, rate limit) creating `demoAccessRequests`. `/admin/demo-access` lists them with Unlock on account, Create link (`CopyLinkButton` + mailto), Decline and Revoke, plus expiry and a minutes budget. `/portal/demos` and `/demo/[token]` render a shared `DemoHub`.

### Step 3: chat demo

A gated `ChatDemo` on `DemoHub`, on its own thin routes (`/api/receptionist/chats`, `.../[id]/turns`, `.../[id]/end`) that run the same receptionist service with channel `chat`. The grant is resolved and checked server-side on every request, and chat time is charged against the grant's minutes budget.

#### Minutes budget rule

- A chat costs its wall-clock time from start to its last message or its end, whichever is later and has happened, capped at the 5-minute call limit. Time is kept in fractions of a minute.
- The time so far is charged on every message (before the reply, then again after it) and at the end. Each charge adds only what the call has cost since its last charge, in one Firestore transaction over the grant and a `demoChatUsage/{callId}` record, so retries and racing requests never double-charge.
- A chat can start only while `minutesUsed < minutesBudget`. A message is refused (409, which ends the chat in the browser) once the charge before it reaches the budget, so at most one reply's worth of time per open chat can go over.
- Ending a chat skips the budget check, so the chat that spends the last minute still gets its summary (one per call). It still needs an active grant with chat.
- A chat abandoned without ending is charged up to its last message.
- The hub shows whole minutes left, rounded down ("less than 1" for a last fraction), and refreshes after each chat.

### Step 4: phone demo

`DemoHub` shows the number and a 6-digit code. `/api/receptionist/twilio/voice` verifies `X-Twilio-Signature`, gathers the code by DTMF, then loops speech `Gather` -> `runTurn` -> `Say`. A status callback finalizes the call, the minutes used and the summary. The README gets the go-live steps.

#### Phone call flow

Twilio posts every step to the voice webhook; the step rides in the query string (`?step=code`, `?step=speech`; none for the number's own webhook). Each response is TwiML built from typed verbs (`lib/twilio/twiml.ts`), with every piece of text XML-escaped.

1. **Answer:** a `demoPhoneCalls/{CallSid}` record is created and the caller is asked for the code (`<Gather input="dtmf" numDigits="6">`, the prompt inside so they can type over it).
2. **Code:** the digits resolve to an active grant holding that code (`resolveGrantByPhoneCode`). A wrong, expired, revoked or phone-less code all get the same "that code didn't work" (no hint about other people's codes); the third failure hangs up politely. Code attempts are also limited to 15 an hour per caller number, in memory. A grant with no minutes left hears so and the call ends. Otherwise a receptionist call starts with `channel: "phone"` and the grant id, and the record maps the `CallSid` to it.
3. **Speech:** each `<Gather input="speech">` result runs one `runTurn`; the reply text is collected (TwiML can't stream) and spoken with `<Say voice="Polly.Joanna">`. Before the turn the call's time is charged and the grant re-read: revoked, expired or out of minutes ends the call. Silence asks once more, then hangs up. Twilio drops a webhook that takes over 15 seconds, so a turn gets 10: past that the caller hears an apology and is asked to repeat. The call ends after the receptionist's goodbye (`end_call`), at the per-call limit (20 turns or 5 minutes, "we've reached the time limit"), or when the caller hangs up.
4. **Status callback:** on `completed`, `busy`, `no-answer`, `failed` or `canceled`, the receptionist call is ended (summary) and its time charged with `chargeCall`, then the record is marked finalized. Both steps are idempotent, so a retried callback changes nothing. The callback first records `hungUpAt` in a transaction, and the code step attaches its new call in one too, so a caller who hangs up while their call is still starting has it closed by whichever runs second. Only the first call attached to a `CallSid` is kept; one that loses a race with an overlapping delivery is closed at once. Each webhook writes only its own fields, so neither undoes the other.

The `CallSid` is the only key; nothing the caller sends besides digits and speech is trusted. The signature is checked against `NEXT_PUBLIC_SITE_URL` plus the request's path and query, never the Host header.

## Design

### Call flow (browser, step 1)

1. The visitor presses Call. The client posts to `/api/receptionist/calls`; the server creates a call with an unguessable id (32 random bytes, base64url) and a fixed greeting, and returns both.
2. The browser speaks the greeting, then listens. Each final utterance goes to `/turns` as `{ utterance }`. The server loads the history from Firestore, so a client can never inject assistant turns; it only ever sends the call id (in the path) and what the caller said.
3. The reply streams back as NDJSON (`text` deltas, then `done` with whether the receptionist ended the call). The browser speaks it sentence by sentence as it arrives.
4. Tools run on the server inside the turn. A lead or booking is merged onto the call document; `end_call` ends the call after the goodbye.
5. Hanging up (or the receptionist ending the call) posts to `/end`, which writes a short summary and returns it with the lead.

### Limits

- Per call: 20 turns and 5 minutes. After that the turn route answers 409 and the client ends the call.
- Turns are counted in Firestore before the model runs, so turns sent at the same time share the 20.
- Per IP (`rateLimits` in Firestore, shared by every server instance): 5 new calls per 10 minutes, 40 turns and 10 summaries per 5 minutes.
- Replies are capped at a few sentences by the prompt; the model runs at `effort: "low"` for voice latency.

### Model settings

`RECEPTIONIST_MODEL` (default `claude-opus-5-5`), streaming, `output_config: { effort: "low" }`, the stable system prompt marked with `cache_control`, and server-side refusal fallback (`betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`, through `client.beta.messages`). Every response's `stop_reason` is checked before its content is used: a refusal gets a polite canned reply, and `max_tokens` never runs a half-written tool call. Tool inputs are validated with zod before they touch the call.

### Data model (Firestore)

All three collections deny client writes; only admins can read them.

| Collection | Fields | Writer |
|---|---|---|
| `receptionistCalls/{id}` | channel (`browser`/`phone`/`chat`), grantId?, transcript[{role (`caller`/`receptionist`), text, at}], turnCount, lead? {name, email?, phone?, need, preferredTime?, kind (`lead`/`booking`)}, summary?, status (`active`/`ended`), startedAt, endedAt? | server (step 1) |
| `demoAccessRequests/{id}` | name, email, company?, channels[] (`phone`/`chat`), note?, uid?, callId?, status (`pending`/`granted`/`declined`), createdAt | server (step 2) |
| `demoGrants/{id}` | requestId, channels[], mode (`account` + uid, or `link` + tokenHash), phoneCode? (6 digits), expiresAt, minutesBudget, minutesUsed, revokedAt?, createdAt | server (step 2) |
| `demoChatUsage/{callId}` | grantId, minutes (charged so far), for chat and phone calls | server (step 3); no client access, even admins |
| `phoneCodes/{code}` | grantId (the grant the code was last handed to) | server (step 4); no client access |
| `rateLimits/{limiter-hash}` | hits[], expiresAt; deleted soon after the window passes | server; no client access |
| `demoPhoneCalls/{CallSid}` | grantId?, callId?, codeAttempts, silences, createdAt, hungUpAt?, finalizedAt? | server (step 4); no client access |

Link tokens are 32 random bytes; only their SHA-256 hash is stored. A signed-in user can also read their own account grants (`uid` match); link grants and requests stay admin-only.

### Env

Server-only and optional, so CI and builds run without them: `ANTHROPIC_API_KEY` (the demo shows "coming soon" while unset), `RECEPTIONIST_MODEL`, `ANTHROPIC_API_URL` (test-only stand-in, ignored in production). Step 4 adds `TWILIO_AUTH_TOKEN` (verifies webhook signatures; nothing calls Twilio's API) and `TWILIO_PHONE_NUMBER` (E.164, shown on the hub). The phone card shows "coming soon" until both and the Anthropic key are set.

## Critical decisions

- **Transcripts are stored.** This reverses the v1 "no message history" rule for this one feature: the owner needs the transcript to follow up on a lead. The panel tells callers that calls are transcribed and saved.
- **History lives on the server.** The client never sends prior turns, so it can't rewrite what the receptionist said.
- **Plain-text history.** Only what the caller and receptionist said is stored and replayed; tool calls show up through their effect (the lead on the call).
- **Buffered tool input.** `eager_input_streaming` stays off: the tool inputs are a few short fields, and server-side JSON validation means a malformed input can never force a re-issue after text has already been spoken.
- **Availability is decided on the server** and passed to the panel as a boolean, so no key or env detail reaches the browser.
- **Phone keeps the 5-minute per-call cap.** Same limits as every channel, enforced by `runTurn`; the demo is a taste, and a raise would need per-channel limits in the core. The budget is enforced mid-call by charging before every turn, so at most one reply's worth of time can go over, as with chat.
- **Caller numbers are never stored or logged.** Twilio's `From` is used only as a rate limit key, stored as a keyed hash (`lib/twilio/caller-key.ts`). `/admin/calls` shows the channel and grant; follow-up details come from what the caller tells the receptionist (`capture_lead` can record a phone number they say).
- **Phone codes are unique among active grants.** A grant with the phone demo reserves `phoneCodes/{code}` in the same transaction that saves it, drawing again while an active grant holds the code; a code from an expired or revoked grant can be handed out again. Lookups query `demoGrants` by `phoneCode` and trust a code only when exactly one active grant holds it, which also covers grants made before this rule.
- **Signature validation without the `twilio` package.** HMAC-SHA1 per Twilio's documented scheme in `lib/twilio/signature.ts`, tested against vectors from the official library (including the docs example).

## Acceptance criteria (step 1)

- [x] A visitor on `/ai-assistants` can call, talk (or type), see the live transcript, hang up and see a summary.
- [x] A lead or booking taken on the call is saved on the call document.
- [x] Per-call caps and per-IP rate limits hold; the client cannot inject assistant turns.
- [x] The demo shows "coming soon" when `ANTHROPIC_API_KEY` is unset.
- [x] Admins see every call at `/admin/calls` with transcript, lead and summary; nobody else can read them.
- [x] Unit, rules, repository and Playwright (with a fake Anthropic server) tests pass; axe is clean on the new pages.

## Handoff

### Done so far

- Step 1 is built on `orkun/intelligent-mccarthy-q1x14j`: lint, typecheck, unit, rules and build pass; the receptionist, accessibility and admin Playwright specs pass. Screenshots are in [`docs/screenshots/ai-receptionist/`](../screenshots/ai-receptionist/).
- `/ai-assistants` keeps a prerendered shell; the demo panel checks `ANTHROPIC_API_KEY` per request behind Suspense, so adding the key at runtime turns the demo on without a rebuild.

### Step 2 handoff (for step 3)

Built on `claude/receptionist-demo-access`: lint, typecheck, unit, rules, build and the new Playwright specs (`demo-access.spec.ts`, accessibility additions) pass on desktop and mobile. Screenshots: `docs/screenshots/ai-receptionist/demo-request-form-*.png`, `admin-demo-access.png`, `admin-demo-link-dialog.png`, `portal-demos.png`, `demo-link-hub-*.png`, `demo-link-unavailable-*.png`.

- **Service:** `lib/services/demo-access-service.ts` (`requestAccess` for the form, rate limited 5 per 10 minutes per IP with a honeypot; `requestAccessFromCall` for the `request_full_demo` tool, one request per call; `listRequests`, `grantToAccount`, `grantByLink`, `resolveGrantForUser`, `resolveGrantByToken`, `decline`, `revoke`). Errors in `demo-access-errors.ts`.
- **Active grant:** not revoked and `expiresAt` in the future (`isGrantActive`). The minutes budget is shown but **not enforced yet**: step 3 must check `minutesUsed < minutesBudget` and add usage on every chat turn. `resolveGrantForUser` returns the newest active account grant.
- **Unlock on account** uses the request's `uid` when the requester was signed in, else the `users` profile whose email matches (emails are lowercased on input). With no match the admin sees "No account uses ... yet".
- **Hub:** `components/receptionist/demo-hub.tsx` takes a `DemoGrant` and renders a card per channel (`demoChannels`), with placeholder copy in `lib/content/demo-access.ts` (`demoHub.comingSoon`). Step 3 replaces the chat placeholder with `ChatDemo`; the hub is rendered by `/portal/demos` (session) and `/demo/[token]` (token in the path, `referrer: no-referrer`, disallowed in robots.txt).
- **For the chat turn route (step 3):** the browser needs a credential per turn. On `/demo/[token]` that is the token (resolve with `resolveGrantByToken`); on `/portal/demos` it is the session (`resolveGrantForUser`). Set `grantId` on the call so admin can see which grant it ran under.
- **For step 4:** `phoneCode` is generated when `phone` is in the channels; uniqueness across active grants is not checked yet, so the voice webhook must handle (or prevent) a collision. The hub doesn't show the code yet.

### Step 3 handoff (for step 4)

Built on `claude/receptionist-chat-demo`: lint, typecheck, unit, rules, build and the Playwright specs (`chat-demo.spec.ts`, plus `demo-access.spec.ts` and `receptionist.spec.ts` unchanged) pass on desktop and mobile. Screenshots: `docs/screenshots/ai-receptionist/chat-demo-*.png`, `admin-calls-chat.png`, `admin-call-chat-detail.png`.

- **Grant scoping in the core:** `startCall`, `runTurn` and `endCall` take an optional `grantId`. A call stores it, and every later request must name the same grant: a call under another grant, or a gated call reached through the public browser routes (no grant), answers `CallNotFoundError`. The phone channel should pass the grant id the same way.
- **Chat service:** `lib/services/demo-chat-service.ts` (`startChat`, `runChatTurn`, `endChat`) takes a `DemoCredential` (`{ kind: "account", uid }` or `{ kind: "link", token }`). A new chat runs under the grant the hub shows (`resolveGrantForUser` or `resolveGrantByToken`); a message or end resolves the grant the call was started under, which must still be one of the credential's active grants (`listActiveGrantsForUser`), so unlocking a newer grant doesn't break an open chat. It checks it has `chat` and minutes left, and charges time with `billableMinutes` through `lib/repositories/demo-chat-usage-repository.ts` (`chargeCall`, transactional and idempotent per call). Errors: `DemoChatAccessError` (403) and `DemoMinutesSpentError` (409) in `demo-access-errors.ts`, mapped in `lib/http/receptionist-error-response.ts`.
- **Credential transport:** the link token travels in the JSON body of every chat request (`demoChatRequestSchema`, `demoChatTurnInputSchema`), never in a URL; without a token the session cookie is used (`lib/auth/demo-credential.ts`). The client never sends a grant id.
- **Client:** `useReceptionistCall` takes an `api` (`browserCallApi` by default, `demoChatApi(token?)` for chat). `ChatDemo` reuses `LiveTranscript` (new `label` prop), `TypedTurnForm`, `CallStatus` and `CallSummaryCard` (new `title` prop), and calls `router.refresh()` after a chat so the hub's minutes left update. `DemoHub` now takes `chatAvailable` and `token`.
- **Admin:** `/admin/calls` shows the grant id under the channel; `/admin/calls/[id]` adds a "Demo access" section (grant, access mode, minutes used, status) through `getAdminCallService().getCallGrant`.
- **For step 4:** charge phone minutes with the same `chargeCall` (it only needs the call's `grantId` and `startedAt`/`endedAt`; `billableMinutes` caps at the call limit, which phone may want to raise). The status callback is the natural place for the final charge. Consider moving `billableMinutes` and the minutes check into a channel-neutral service when phone lands.

### Step 4 handoff

Built on `claude/receptionist-phone-demo`: lint, typecheck, unit, rules, build and the Playwright specs (`phone-demo.spec.ts` drives the real webhooks with signed requests and the fake model, plus the existing specs) pass. Screenshots: `docs/screenshots/ai-receptionist/phone-demo-*.png`.

- **Twilio wrapper:** `lib/twilio/` (`signature.ts`, `twiml.ts`, `config.ts`, `errors.ts`), shared route helpers in `lib/http/twilio-webhook.ts`.
- **Service:** `lib/services/demo-phone-service.ts` (`answer`, `enterCode`, `converse`, `finish`), unit tested as a state machine with fakes. `billableMinutes` moved to the channel-neutral `lib/services/demo-usage.ts`.
- **Routes:** `app/api/receptionist/twilio/voice/route.ts` and `.../status/route.ts`. Unsigned requests get 403; while `TWILIO_AUTH_TOKEN` is unset, 503. A verified voice request always gets TwiML, even on failure, so the caller hears an apology instead of Twilio's error message.
- **Hub:** `PhoneDemo` shows the tap-to-call number, the code and the minutes left; `DemoHub` takes `phoneNumber` from `getAvailableDemoPhoneNumber()`.

### What's left

- **Go-live (owner):** buy the Twilio number and set the env and webhooks, following the README's "AI receptionist demo" checklist. Nothing was tested against a live Twilio account; the first real call is the end-to-end check.
- Mention call and chat transcripts in the Privacy Policy before go-live.
- Browser calls a visitor abandons (closed tab) stay `active` with no summary; a scheduled sweep could close them. Phone calls are always closed by the status callback.
- Optional: per-channel call limits if the owner wants phone calls longer than 5 minutes.

### Pointers for the next agent

- Start at `lib/services/receptionist-service.ts`; every channel goes through `runTurn`.
- The fake Anthropic API for Playwright is `tests/support/fake-anthropic-server.mjs`.
