# v0.35.3 Goal: Final Feedback Proposal Determinism Pins

Purpose:

Close the remaining v0.35.2 blockers only.

Core rule:

Feedback-to-Norm Proposal is diagnostic and advisory only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It does not mutate norm packs.
It must not change verdicts, ledger, proof gaps, closure rules, Gate Engine behavior, Trace Store behavior, Audit Replay behavior, NormReviewResult behavior, Benchmark Metrics behavior, context bundle behavior, sidecar input, or RunInputs.

1. Fully deterministic proposal ordering.

Builder output must not depend on caller input order.

Rules:

- sort proposedChanges before assigning changeId
- sort proposedChanges by kind, target, reason, expectedEffect, and joined evidencePointers
- assign changeId only after sorting
- sort rejectedSignals by signalId and reason
- tests must prove reversed proof gap input gives identical JSON output
- tests must prove same-kind proposed changes still sort deterministically
- tests must prove same-signalId rejected signals sort by reason
- keep exact v0.35.1 contract shape
- do not add non-goal fields

2. Pin deterministic generatedAt at sidecar level.

Sidecar proposal generation must remain free of wall-clock time.

Rules:

- generatedAt must come from sidecar input when present
- if sidecar input generatedAt is missing, use deterministic runId-derived value
- do not call new Date
- do not use current time
- add a sidecar or runtime test proving repeated runs with the same runId and no generatedAt produce the same proposal generatedAt
- add a test proving input generatedAt is preserved when provided

3. Preserve v0.35.2 guarantees.

Do not weaken:

- exact FeedbackToNormProposalV0 field shape
- empty string rejection in artifactIds, obligationIds, gateIds, evidencePointers, and safetyNotes
- proposal body path-only behavior in sidecar-result
- ledger exclusion for feedback-to-norm-proposal.json
- Benchmark Metrics behavior
- benchmark verdict totals
- all proposed changes require human approval
- rejectedSignals behavior for weak or unsafe feedback

4. Keep project structure clean.

Do not add new files unless strictly necessary.

If a new file is unavoidable:

- keep the name short
- use lowercase kebab-case
- keep it domain-neutral
- avoid duplicate wrapper files
- avoid long descriptive names
- prefer updating existing files

Do not rename the public artifact feedback-to-norm-proposal.json in this patch.

5. Preserve existing guarantees.

Do not weaken v0.32, v0.33, v0.34, v0.34.5, v0.35, v0.35.1, or v0.35.2 guarantees.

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

6. Allowed files.

Keep changes focused in:

- GOAL.md
- src/engine/feedback-to-norm-proposal-builder.ts
- src/runtime/sidecar-check-run.ts only if needed
- test/engine/feedback-to-norm-proposal.test.ts
- test/runtime/sidecar-cli.test.ts
- test/benchmark/cross-domain-benchmark.test.ts only if needed

Do not add a new domain.
Do not add a new norm pack.
Do not add host expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or network service work.
Do not add files or content containing the user-specified development-only wording.

7. Verification.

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
Use a concise commit message for v0.35.3 final Feedback Proposal determinism pins.
