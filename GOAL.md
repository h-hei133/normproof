# v0.35.1 Goal: Correct Feedback-to-Norm Proposal v0

Purpose:

Replace the v0.35 scaffold with the exact Feedback-to-Norm Proposal v0 shape and pin all proof-boundary guarantees.

Core rule:

Feedback-to-Norm Proposal is diagnostic and advisory only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It does not mutate norm packs.
It must not change verdicts, ledger, proof gaps, closure rules, Gate Engine behavior, Trace Store behavior, Audit Replay behavior, NormReviewResult behavior, Benchmark Metrics behavior, context bundle behavior, sidecar input, or RunInputs.

Required artifact:

- feedback-to-norm-proposal.json

1. Replace the contract with the exact v0 shape.

FeedbackToNormProposalV0 must contain exactly these top-level fields:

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

Remove non-goal top-level fields:

- taskId
- summary

inputSummary must contain exactly:

- proofGapCount
- feedbackSignalCount
- artifactIds
- obligationIds
- gateIds

proposedChanges item must contain exactly:

- changeId
- kind
- target
- reason
- evidencePointers
- expectedEffect
- riskLevel
- requiresHumanApproval

Remove non-goal proposedChanges fields:

- severity
- source

rejectedSignals item must contain exactly:

- signalId
- reason

Rules:

- version must equal the stable v0 literal
- proposalId, runId, sourceReviewId, sourceTaskId, generatedAt, ids, and strings must be non-empty
- generatedAt must come from builder input
- do not use wall-clock time
- count fields must be non-negative integers
- count fields must reject negative, decimal, NaN, and Infinity
- arrays must contain compact strings or compact objects only
- status must be proposed, empty, or rejected
- requiresHumanApproval must be boolean and must be true for every proposed change
- unknown top-level fields must be rejected
- unknown nested fields must be rejected
- missing required fields must be rejected
- raw content sentinels must be rejected
- output must stay compact
- no raw evidence body
- no command output body
- no diff body
- no report body
- no context bundle body
- no NormReviewResult body
- no Trace Store record body
- no sidecar-result body
- no Benchmark Metrics body

2. Replace the builder with exact compact input and output.

Builder input must use compact metadata only:

- runId
- sourceReviewId
- sourceTaskId
- generatedAt
- proof gaps
- compact feedback signals
- artifact ids
- obligation ids
- gate ids

Rules:

- do not read files inside the builder
- do not execute commands
- do not inspect raw evidence body
- do not change verdicts
- do not recompute proof truth
- do not mutate norm packs
- do not create new norm pack files
- proposedChanges must be deterministic
- proposedChanges must be sorted deterministically
- rejectedSignals must be deterministic
- every proposed change must require human approval
- weak or unsafe signals must go to rejectedSignals
- no actionable compact signal and no proof gaps must produce status empty
- actionable changes must produce status proposed
- only rejected signals and no changes must produce status rejected
- output must validate

3. Fix sidecar integration.

During sidecar artifact generation:

- build feedback-to-norm-proposal.json from compact in-memory runtime outputs only
- include runId from sidecar input
- include sourceReviewId from the generated NormReviewResult reviewId
- include sourceTaskId from the generated NormReviewResult taskId
- include generatedAt from sidecar input generatedAt when present, otherwise a deterministic run-derived value
- include proof gap count from ledger summary
- include compact artifact ids from generated compact summaries
- include obligation ids from ledger obligations or proof gaps
- include gate ids as compact gate identifiers when available, otherwise an empty array
- validate before writing
- write feedback-to-norm-proposal.json
- expose only artifactPaths.feedbackToNormProposal in sidecar-result
- do not inline the proposal body in sidecar-result

Proposal must never be copied into RunInputs.
Proposal must never be used by ledger, verdict, closure rules, Gate Engine, Trace Store, Audit Replay, NormReviewResult, Benchmark Metrics, or context bundle as proof source.

4. Replace tests to match the exact contract.

Contract tests must prove:

- valid proposal passes
- wrong version rejected
- missing required top-level field rejected
- missing required nested field rejected
- unknown top-level field rejected
- unknown nested field rejected
- non-goal top-level fields rejected
- non-goal proposedChanges fields rejected
- invalid status rejected
- requiresHumanApproval false rejected
- requiresHumanApproval non-boolean rejected
- negative count rejected
- decimal count rejected
- NaN count rejected
- Infinity count rejected
- raw sentinels rejected

Builder tests must prove:

- output validates
- generatedAt is input-driven
- deterministic ordering
- status empty with no proof gaps and no actionable feedback
- status proposed with actionable proposed changes
- status rejected with only rejected feedback
- proposed changes require human approval
- rejectedSignals are populated for weak or unsafe signals
- inputSummary counts and ids are correct
- no raw content markers
- no non-goal fields

Sidecar tests must prove:

- feedback-to-norm-proposal.json is written
- file validates before write
- artifactPaths.feedbackToNormProposal is present
- sidecar-result does not inline inputSummary, proposedChanges, rejectedSignals, safetyNotes, or proposal body
- proposal is not in ledger evidenceRegistry or evidenceBindings
- verdict and ledger behavior remain unchanged
- sidecar input contract and RunInputs shape remain unchanged

Benchmark tests must prove:

- every generated case includes valid feedback-to-norm-proposal.json
- every generated sidecar-result exposes artifactPaths.feedbackToNormProposal only
- generated sidecar-result does not inline proposal body
- proposal is not used as proof evidence
- benchmark verdict totals remain unchanged
- Benchmark Metrics behavior remains unchanged

5. Preserve existing guarantees.

Do not weaken v0.32, v0.33, v0.34, or v0.34.5 guarantees.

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

6. Keep project structure clean.

Allowed files:

- GOAL.md
- src/contracts/feedback-to-norm-proposal-contracts.ts
- src/engine/feedback-to-norm-proposal-builder.ts
- src/runtime/sidecar-check-run.ts
- src/contracts/sidecar-contracts.ts only if artifact path typing needs cleanup
- src/contracts/index.ts only if export cleanup is needed
- test/engine/feedback-to-norm-proposal.test.ts
- test/runtime/sidecar-cli.test.ts
- test/benchmark/cross-domain-benchmark.test.ts
- README.md only if a short current-behavior note is needed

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

If any check fails, fix it and rerun the full local verification list.
If GitHub Actions fails, fix it, rerun the full local verification list, push, and rerun GitHub Actions.
If GitHub Actions cannot be confirmed passing, report the exact output and do not claim CI passed.
Commit only after every GOAL.md item is complete and all local checks pass.
Use a concise commit message for v0.35.1 Feedback-to-Norm Proposal contract correction.
