# v0.35.2 Goal: Final Feedback Proposal Pins

Purpose:

Close the remaining v0.35.1 blockers only.

Core rule:

Feedback-to-Norm Proposal is diagnostic and advisory only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It does not mutate norm packs.
It must not change verdicts, ledger, proof gaps, closure rules, Gate Engine behavior, Trace Store behavior, Audit Replay behavior, NormReviewResult behavior, Benchmark Metrics behavior, context bundle behavior, sidecar input, or RunInputs.

1. Remove non-deterministic time.

Sidecar proposal generation must not use wall-clock time.

Rules:

- generatedAt must come from sidecar input when present
- if sidecar input generatedAt is missing, use a deterministic value derived from runId
- do not call new Date
- do not use current time
- add a test proving repeated runs with the same runId and no generatedAt produce the same proposal generatedAt

2. Make proposal ordering truly stable.

Builder output must sort proposedChanges and rejectedSignals deterministically.

Rules:

- do not rely on caller input order
- sort proposedChanges by kind, target, changeId
- sort rejectedSignals by signalId, reason
- changeIds must remain stable after sorting
- add tests with reversed input order proving identical sorted output

3. Reject empty strings inside arrays.

Validator must reject empty string items in:

- inputSummary.artifactIds
- inputSummary.obligationIds
- inputSummary.gateIds
- proposedChanges.evidencePointers
- safetyNotes

Rules:

- array items must be strings
- array string items must be non-empty
- add tests for empty string rejection in each array family

4. Prove proposal is not proof evidence.

Sidecar and benchmark tests must prove feedback-to-norm-proposal.json is not registered or bound as proof evidence.

Tests must assert ledger does not contain proposal artifact identifiers or paths in:

- evidenceRegistry items
- evidenceBindings

Tests must also prove:

- verdict behavior remains unchanged
- ledger derivation remains unchanged
- sidecar-result exposes only artifactPaths.feedbackToNormProposal
- sidecar-result does not inline inputSummary, proposedChanges, rejectedSignals, safetyNotes, or proposal body
- Benchmark Metrics behavior remains unchanged
- benchmark verdict totals remain unchanged

5. Keep exact v0.35.1 contract shape.

Do not change the accepted field shape.

Top-level fields must remain exactly:

- version
- proposalId
- runId
- sourceReviewId
- sourceTaskId
- generatedAt
- inputSummary
- proposedChanges
- rejectedSignals
- safetyNotes
- status

inputSummary fields must remain exactly:

- proofGapCount
- feedbackSignalCount
- artifactIds
- obligationIds
- gateIds

proposedChanges fields must remain exactly:

- changeId
- kind
- target
- reason
- evidencePointers
- expectedEffect
- riskLevel
- requiresHumanApproval

rejectedSignals fields must remain exactly:

- signalId
- reason

Do not restore removed fields:

- taskId
- summary
- severity
- source

6. Keep file names clean.

Do not add new files unless strictly necessary.

If a new file is unavoidable:

- keep the name short
- use lowercase kebab-case
- keep it domain-neutral
- avoid duplicate wrapper files
- avoid long descriptive names
- prefer updating existing files

Do not rename the public artifact feedback-to-norm-proposal.json in this patch.

7. Preserve existing guarantees.

Do not weaken v0.32, v0.33, v0.34, v0.34.5, v0.35, or v0.35.1 guarantees.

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
- src/contracts/feedback-to-norm-proposal-contracts.ts
- src/engine/feedback-to-norm-proposal-builder.ts
- src/runtime/sidecar-check-run.ts
- test/engine/feedback-to-norm-proposal.test.ts
- test/runtime/sidecar-cli.test.ts
- test/benchmark/cross-domain-benchmark.test.ts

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
Use a concise commit message for v0.35.2 final Feedback Proposal pins.
