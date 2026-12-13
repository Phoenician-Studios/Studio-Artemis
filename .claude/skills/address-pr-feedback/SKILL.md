---
name: address-pr-feedback
argument-hint: [PR number or URL]
description: Address a PR's review feedback end to end — collect and verify the findings, implement the fixes, commit and push, post the replies, resolve the threads, then request a re-review (Greptile, else Codex, else /code-review) in a new PR comment.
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

1. Resolve the PR: use the PR number or URL given here, else the open PR for the current branch.
2. Collect the PR's unresolved review threads, review bodies and top-level review comments.
3. Verify each finding against the current code. Don't take a reviewer's claim on trust.
4. Triage each one as **Fix** (valid, in scope), **Decline** (wrong, out of scope or already handled; give the reason) or **Ask** (a product call, design tradeoff or ambiguous intent only the user can settle). Show the triage table, then go straight to **After triage** for every Fix item. Asks don't block the rest of the run.
5. When the user has already ruled on a finding, their call is final: don't reopen it.
6. GitHub writes are limited to this run's commit and push, thread replies, thread resolves and the re-review comment. No reviews, no PR edits, no merges.

## After triage

1. Confirm `git branch --show-current` matches the PR's `headRefName`. If not, stop and ask; don't switch branches.
2. Implement every Fix item with the smallest diff. Run `npm run format`, `npm run lint`, `npm run typecheck` and the tests for the touched code (`npm test`, plus `npm run test:rules` when Firestore rules, repositories, actions or webhooks change). If a test fails and the fix isn't obvious, stop before committing and report.
3. Commit with a one-line subject, no ticket prefix, no body. Stage only the files the fixes touched. Push to the PR branch.
4. Post one reply per thread that needs one (Fixed with the short SHA, Declined with the reason, Deferred per the user's call), each ending with a final line `<viewer.login> via Claude`. Skip threads that already have an answer in their chain.
5. Resolve every thread that was fixed, declined, deferred by the user, or already addressed. Leave open any thread classed Ask, and post its question as the reply instead of resolving.
6. Last, only if this run pushed a commit, request a re-review from the reviewer chosen under "Which reviewer": a new top-level PR comment `@greptileai` or `@codex review`, or a fresh `/code-review` run when neither bot is available. If nothing was pushed, skip it and say so.
7. If the run surfaced a durable lesson worth keeping (a convention or pitfall future work should know), propose it to the user and write it only on approval, in its own commit and push.
8. Summary: PR link, commit SHA, threads replied to and resolved, threads left open and why, which reviewer was asked for a re-review (Greptile, Codex or `/code-review`), any open Asks for the user.

## GitHub mutations

Replies and resolves need each thread's id, so select `id` on `reviewThreads.nodes` when collecting threads.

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
