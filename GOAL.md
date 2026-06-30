# v0.33.4 Goal: Close Final Trace Store and Audit Replay Test Gaps

Purpose:

Finish the remaining v0.33.3 blockers only.

Core rule:

Trace Store is audit infrastructure only.
Audit Replay is diagnostic only.
Neither is proof evidence.
Neither closes obligations.
Neither decides terminal truth.
They must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, NormReviewResult proof-source behavior, or RunInputs.

Blocking requirements:

1. Pin Audit Replay exact output fields.

Audit Replay tests must prove the top-level output fields are exactly:

- replayVersion
- recordCount
- eventIds
- taskIds
- gateIds
- artifactIds
- obligationIds
- reviewIds
- statusCounts
- terminalVerdictStatus
- proofStatus
- consistencyWarnings

Rules:

- no extra top-level fields are allowed
- use an exact Object.keys assertion or equivalent
- keep replayVersion stable
- keep recordCount correct
- keep eventIds, taskIds, gateIds, artifactIds, obligationIds, reviewIds as compact id arrays
- keep statusCounts with ok, warn, error
- keep terminalVerdictStatus copied from input
- keep proofStatus copied from input
- keep consistencyWarnings diagnostic only
- do not include full Trace Store records
- do not include raw content

2. Complete positive query helper tests.

Trace Store query helper tests must include positive matches for:

- relatedTaskId
- relatedGateId
- relatedArtifactId
- relatedObligationId
- relatedReviewId

Rules:

- do not count a zero-result assertion as coverage
- construct at least one valid Trace Store record with relatedArtifactId
- construct at least one valid Trace Store record with relatedObligationId
- queryByArtifactId must return the matching record
- queryByObligationId must return the matching record
- existing task, gate, and review positive assertions must remain

3. Complete public sidecar CLI no-inline marker coverage.

Public sidecar CLI tests must prove sidecar-result text does not contain any Trace Store record body marker below:

- eventType
- sequence
- relatedTaskId
- relatedGateId
- relatedArtifactId
- relatedObligationId
- relatedReviewId
- review_result_built
- proof_summary_attached
- task_ir_built
- artifact_requirement_compiled

Keep existing runtime assertions proving:

- runTrace artifact is written
- runTrace parses with parseTraceStoreRecords
- every parsed Trace Store record validates
- every record has version equal TRACE_STORE_VERSION
- every record has timestamp
- NormReviewResult traceEventIds equals Trace Store event ids
- NormReviewResult traceEventIds contains strings only
- NormReviewResult does not inline Trace Store record bodies
- review_result_built record exists
- review_result_built reason contains actual NormReviewResult status
- terminal verdict is unchanged
- host claim is not proof

4. Complete benchmark no-inline marker coverage.

Cross-domain benchmark tests must prove generated sidecar-result.json does not contain any Trace Store record body marker below:

- eventType
- sequence
- relatedTaskId
- relatedGateId
- relatedArtifactId
- relatedObligationId
- relatedReviewId
- review_result_built
- proof_summary_attached
- task_ir_built
- artifact_requirement_compiled

Keep existing benchmark assertions proving:

- runTrace exists
- runTrace parses with parseTraceStoreRecords
- every parsed Trace Store record validates
- norm-review-result.json validates
- NormReviewResult traceEventIds equals Trace Store event ids
- benchmark verdict totals remain unchanged
- generated benchmark verdict meaning remains unchanged

Do not add new benchmark metrics in this patch.

5. Preserve Trace Store behavior.

Do not weaken:

- Trace Store version literal validation
- Trace Store timestamp validation
- Trace Store raw sentinel rejection
- Trace Store JSONL parser validation
- Trace Store stable sequence ordering
- wrong version rejection test
- equal sequence stable ordering test
- review_result_built actual NormReviewResult status usage
- NormReviewResult traceEventIds from Trace Store event ids
- norm-review-result.json validation before write
- runTrace validation before write
- sidecar-result path-only behavior

6. Preserve Audit Replay behavior.

Do not weaken:

- AuditReplayInput reviewId support
- input reviewId inclusion in reviewIds
- reviewIds deduplication
- deterministic id arrays
- proofStatus copied from input
- terminalVerdictStatus copied from input
- consistencyWarnings diagnostic-only behavior
- no terminal truth decision

7. Preserve v0.32 guarantees.

Do not weaken:

- NormReviewResult validation
- NormReviewResult sentinel coverage
- NormReviewResult metadata-only behavior
- public sidecar artifact paths
- benchmark verdict totals
- benchmark generated verdict meaning

8. Preserve boundaries.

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
- context bundle proof-source semantics
- NormReviewResult proof-source semantics
- benchmark verdict totals
- generated benchmark verdict meaning

9. Allowed files.

Keep changes focused in:

- GOAL.md
- src/engine/audit-replay.ts only if exact output support needs a tiny fix
- test/contracts/trace-store.test.ts
- test/engine/audit-replay.test.ts
- test/runtime/sidecar-cli.test.ts
- test/benchmark/cross-domain-benchmark.test.ts
- README.md only if the current note is missing or incorrect

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or network service work.
Do not add files or content containing the user-specified development-only wording.

10. Verification.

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
Use a concise commit message for v0.33.4 final Trace Store and Audit Replay closure.
