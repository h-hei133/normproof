# v0.35.4 Goal: Final Feedback Proposal Test Pins

Purpose:

Close the remaining v0.35.3 test gaps only.

Core rule:

Feedback-to-Norm Proposal is diagnostic and advisory only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It does not mutate norm packs.
It must not change verdicts, ledger, proof gaps, closure rules, Gate Engine behavior, Trace Store behavior, Audit Replay behavior, NormReviewResult behavior, Benchmark Metrics behavior, context bundle behavior, sidecar input, or RunInputs.

1. Replace invalid generatedAt test.

Remove the builder test that deletes generatedAt from builder input.

That test is invalid because:

- builder input requires generatedAt
- builder does not own sidecar fallback behavior
- comparing two missing values does not prove valid output
- it does not validate the generated proposal artifact
- it does not exercise sidecar or runtime generation

2. Add real sidecar generatedAt determinism test.

Add a sidecar or runtime test proving:

- two runs with the same runId
- no generatedAt in sidecar input
- both runs write feedback-to-norm-proposal.json
- both proposal files validate
- both proposal generatedAt values equal generated-from-runId
- both proposal generatedAt values are identical
- no wall-clock time is used

Also keep the test proving input generatedAt is preserved when provided.

3. Add rejectedSignals tie-break test.

Builder tests must prove same signalId rejectedSignals sort by reason.

Rules:

- create two weak or unsafe feedback signals with the same signalId
- use different reasons in reverse order
- output rejectedSignals must be sorted by reason
- reversed input must produce identical JSON output

4. Preserve deterministic ordering.

Do not weaken:

- proposedChanges sorted before changeId assignment
- proposedChanges sorted by kind, target, reason, expectedEffect, joined evidencePointers
- rejectedSignals sorted by signalId and reason
- changeId assigned only after sorting

5. Preserve v0.35.2 and v0.35.3 guarantees.

Do not weaken:

- exact FeedbackToNormProposalV0 field shape
- empty string rejection in artifactIds, obligationIds, gateIds, evidencePointers, and safetyNotes
- proposal body path-only behavior in sidecar-result
- ledger exclusion for feedback-to-norm-proposal.json
- Benchmark Metrics behavior
- benchmark verdict totals
- all proposed changes require human approval
- rejectedSignals behavior for weak or unsafe feedback
- deterministic runId-derived generatedAt fallback
- no new Date usage
- no current time usage

6. Keep project structure clean.

Do not add new files unless strictly necessary.

If a new file is unavoidable:

- keep the name short
- use lowercase kebab-case
- keep it domain-neutral
- avoid duplicate wrapper files
- avoid long descriptive names
- prefer updating existing files

Do not rename the public artifact feedback-to-norm-proposal
- no current time usage

6. Keep project structure clean.

Do not add new files unless strictly necessary.

If a new file is unavoidable:

- keep the name short
- use lowercase.json in this patch.

7. Preserve existing guarantees.

Do not weaken v0.32, v0.33, v0.34, v0.34.5, v0.35, v0.35.1, v0.35.2, or v0.35.3 guarantees.

Do not change:

- RunInputs
- sidecar input contract
- verdict semantics
- proof ledger semantics
- proof gap semantics
- closure rule semantics
- norm pack semantics
- Gate Engine status semantics
- Task IR builder semantics
- Artifact Requirement Compiler semantics
- context bundle proof behavior
- NormReviewResult proof behavior
- Trace Store proof behavior
- Audit Replay proof behavior
- Benchmark Metrics behavior
- benchmark verdict totals
- generated benchmark verdict meaning

8. Allowed files.

Keep changes focused in:

- GOAL.md
- test/engine/feedback-to-norm-proposal.test.ts
- test/runtime/sidecar-cli.test.ts
- test/benchmark/cross-domain-benchmark.test.ts only if needed
- src/engine/feedback-to-norm-proposal-builder.ts only if a tiny ordering fix is needed
- src/runtime/sidecar-check-run.ts only if a tiny deterministic fallback fix is needed

Do not add a new domain.
Do not add a new norm pack.
Do not add host expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or network service work.
Do not add files or content containing the user-specified development-only wording.

9. Verification.

Run all checks below and do not claim complete until every one passes:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

Then verify GitHub Actions:

gh workflow run CI --ref main
gh run watch
gh run list --limit 5
gh run view

If any local check fails, fix it and rerun the full local verification list.
If GitHub Actions fails, fix it, rerun the full local verification list, push, and rerun GitHub Actions.
If GitHub Actions cannot be confirmed passing, report the exact output and do not claim CI passed.
Commit only after every GOAL.md item is complete and all local checks pass.
Use a concise commit message for v0.35.4 final Feedback Proposal test pins.
