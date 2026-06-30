# v0.35 Goal: Feedback-to-Norm Proposal v0

Purpose:

Add a compact Feedback-to-Norm Proposal artifact.

Core rule:

Feedback-to-Norm Proposal is diagnostic and advisory only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It does not mutate norm packs.
It does not change verdicts, ledger, proof gaps, closure rules, Gate Engine behavior, Trace Store behavior, Audit Replay behavior, NormReviewResult behavior, Benchmark Metrics behavior, context bundle behavior, or RunInputs.

Required artifact:

- feedback-to-norm-proposal.json

1. Add strict contract.

Create FeedbackToNormProposalV0 with exact top-level fields:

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

inputSummary fields:

- proofGapCount
- feedbackSignalCount
- artifactIds
- obligationIds
- gateIds

proposedChanges item fields:

- changeId
- kind
- target
- reason
- evidencePointers
- expectedEffect
- riskLevel
- requiresHumanApproval

rejectedSignals item fields:

- signalId
- reason

Rules:

- version must be stable literal
- ids and strings must be non-empty
- generatedAt must be deterministic input, not wall-clock time
- count fields must be non-negative integers
- arrays must contain compact strings or compact objects only
- requiresHumanApproval must be boolean
- status must be proposed, empty, or rejected
- unknown top-level fields must be rejected
- unknown nested fields must be rejected
- missing required fields must be rejected
- raw content sentinels must be rejected
- no raw evidence body
- no command output body
- no diff body
- no report body
- no context bundle body
- no NormReviewResult body
- no Trace Store record body
- no sidecar-result body
- no Benchmark Metrics body

2. Add pure builder.

Create a deterministic builder for FeedbackToNormProposalV0.

Inputs must be compact parsed metadata only:

- runId
- sourceReviewId
- sourceTaskId
- generatedAt
- proof gaps
- optional compact feedback signals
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
- missing proof or weak feedback may produce empty or rejected proposals
- every proposed change must require human approval
- proposal ordering must be deterministic
- output must validate

3. Add sidecar integration.

During sidecar artifact generation, write feedback-to-norm-proposal.json.

Rules:

- build only from compact runtime outputs already available in memory
- validate before writing
- expose path in sidecar-result artifactPaths only
- do not inline proposal body into sidecar-result
- proposal must never be copied into RunInputs
- proposal must never be used by ledger, verdict, closure rules, Gate Engine, Trace Store, Audit Replay, NormReviewResult, Benchmark Metrics, or context bundle as proof source

4. Add tests.

Contract tests must prove:

- valid proposal passes
- wrong version rejected
- missing required fields rejected
- unknown top-level field rejected
- unknown nested field rejected
- invalid status rejected
- invalid boolean rejected
- negative count rejected
- decimal count rejected
- NaN count rejected
- Infinity count rejected
- raw sentinels rejected

Builder tests must prove:

- output validates
- deterministic ordering
- empty proposal when no actionable compact signal exists
- rejected proposal when feedback is weak or unsafe
- proposed changes require human approval
- no raw content markers

Sidecar tests must prove:

- feedback-to-norm-proposal.json is written
- file validates before write
- sidecar-result exposes only artifact path
- sidecar-result does not inline proposal body
- proposal is not proof evidence
- verdict and ledger behavior remain unchanged
- RunInputs shape remains unchanged

Benchmark tests must prove:

- generated sidecar cases include valid feedback-to-norm-proposal.json
- sidecar-result path-only behavior holds for generated cases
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

6. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts
- src/engine
- src/runtime
- src/adapters/sidecar-file
- test/contracts
- test/engine
- test/runtime
- test/benchmark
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

If any local check fails, fix it and rerun the full local verification list.
If GitHub Actions fails, fix it, rerun the full local verification list, push, and rerun GitHub Actions.
If GitHub Actions cannot be confirmed passing, report the exact output and do not claim CI passed.
Commit only after every GOAL.md item is complete and all local checks pass.
Use a concise commit message for v0.35 Feedback-to-Norm Proposal v0.
