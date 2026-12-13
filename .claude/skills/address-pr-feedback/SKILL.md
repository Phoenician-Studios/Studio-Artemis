---
name: address-pr-feedback
argument-hint: [PR number or URL]
description: Wrapper around back-office-toolkit:address-pr-feedback that runs it end to end — implement the fixes, commit and push, post the replies, resolve the threads, then request a re-review (Greptile, else Codex, else /code-review) in a new PR comment.
disable-model-invocation: true
---

# /address-pr-feedback (end-to-end)

Invoking this skill is the user's standing instruction: "Address all the changes and reply and resolve threads. Then request a re-review in a new comment." Don't wait for them to say it.

## Which reviewer

Follow the order in CLAUDE.md under "Code review on every PR":

1. **Greptile** (`@greptileai`) if it has reviewed this PR.
2. **Codex** (`@codex review`) if Greptile hasn't reviewed the current head about 15 minutes after the PR opened or the last push.
3. **`/code-review`** if Codex isn't available: no reaction or review about 15 minutes after the tag, or it replies that it can't review (not connected, usage limit). Run the `/code-review` skill on the PR, then treat its findings like review threads: fix the valid ones and list the declined ones with reasons in the summary.

## How to run

1. Load the upstream skill with the Skill tool: `back-office-toolkit:address-pr-feedback`, passing along any PR number or URL given here. Follow its workflow (resolve the PR, collect, verify, triage, implement, draft, lessons) with the overrides below. Where the two conflict, this file wins. If that skill isn't installed, do its steps directly: collect the PR's unresolved review threads and review comments, verify each finding against the code, triage each one as Fix, Decline or Ask, then continue with **After triage** below.
2. Overrides to the upstream skill:
   - **`no-github-or-git-writes` is lifted** for this run: commit, push, post thread replies, resolve threads, and post the re-review comment as described here. Nothing else on GitHub (no reviews, no PR edits, no merges).
   - **`stop-after-triage` is lifted for Fix items.** Show the triage table, then go straight to implementing every Fix item. Still stop and ask on real Ask items (product calls, design tradeoffs, ambiguous intent). Asks don't block the rest of the run.
   - **`users-call-is-final` still holds.**

## After triage

1. Confirm `git branch --show-current` matches the PR's `headRefName`. If not, stop and ask; don't switch branches.
2. Implement every Fix item with the smallest diff. Run `npm run format`, `npm run lint`, `npm run typecheck` and the tests for the touched code (`npm test`, plus `npm run test:rules` when Firestore rules, repositories, actions or webhooks change). If a test fails and the fix isn't obvious, stop before committing and report.
3. Commit with a one-line subject, no ticket prefix, no body. Stage only the files the fixes touched. Push to the PR branch.
4. Post one reply per thread that needs one (Fixed with the short SHA, Declined with the reason, Deferred per the user's call), each ending with a final line `<viewer.login> via Claude`. Skip threads that already have an answer in their chain.
5. Resolve every thread that was fixed, declined, deferred by the user, or already addressed. Leave open any thread classed Ask, and post its question as the reply instead of resolving.
6. Last, only if this run pushed a commit, request a re-review from the reviewer chosen under "Which reviewer": a new top-level PR comment `@greptileai` or `@codex review`, or a fresh `/code-review` run when neither bot is available. If nothing was pushed, skip it and say so.
7. Upstream stage 6 (durable lessons) is unchanged: propose, write only on approval. A lesson written later goes in its own commit and push.
8. Summary: PR link, commit SHA, threads replied to and resolved, threads left open and why, which reviewer was asked for a re-review (Greptile, Codex or `/code-review`), any open Asks for the user.

## GitHub mutations

The upstream GraphQL query doesn't select thread ids. Add `id` to the `reviewThreads.nodes` selection so replies and resolves can target them.

```bash
# Reply to a review thread
gh api graphql -F threadId='<thread id>' -f body='<reply>' -f query='
mutation($threadId: ID!, $body: String!) {
  addPullRequestReviewThreadReply(input: {pullRequestReviewThreadId: $threadId, body: $body}) { comment { url } }
}'

# Resolve a review thread
gh api graphql -F threadId='<thread id>' -f query='
mutation($threadId: ID!) {
  resolveReviewThread(input: {threadId: $threadId}) { thread { isResolved } }
}'

# Request a re-review (last step): Greptile first, Codex when Greptile isn't reviewing
gh pr comment <PR> --body "@greptileai"
gh pr comment <PR> --body "@codex review"
```

Review bodies with findings (not threads) can't be resolved; answer those in the summary only.
