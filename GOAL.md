# v0.33.3 Goal: Close Trace Store and Audit Replay Test Gaps

Purpose:

Finish the remaining v0.33.2 blockers only.

Core rule:

Trace Store is audit infrastructure only.
Audit Replay is diagnostic only.
Neither is proof evidence.
Neither closes obligations.
Neither decides terminal truth.
They must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, NormReviewResult proof-source behavior, or RunInputs.

Blocking requirements:

1. Complete Audit Replay input and review id handling.

AuditReplayInput must include:

- records
- terminalVerdictStatus
- proofStatus
- reviewId optional

buildAuditReplaySummary must include input reviewId in reviewIds when provided.

Rules:

- reviewIds must include record relatedReviewId values
- reviewIds must include input reviewId when provided
- reviewIds must be deduplicated
- reviewIds must be deterministic
- proofStatus must be copied from input
- terminalVerdictStatus must be copied from input
- consistencyWarnings must remain diagnostic only
- warnings must not override proofStatus
- summary must not decide terminal truth

2. Pin Audit Replay output fields.

Audit Replay tests must prove output fields are exactly:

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

No other top-level fields are allowed.

Add tests proving:

- input reviewId appears in reviewIds
- input reviewId is deduplicated with record relatedReviewId
- proofStatus is copied from input
- terminalVerdictStatus is copied from input
- statusCounts has ok, warn, error
- summary does not include full Trace Store records
- summary does not include raw content

3. Complete Trace Store version and parser tests.

Trace Store tests must add:

- wrong version is rejected
- equal sequence records keep input order after parseTraceStoreRecords

Existing tests must continue proving:

- valid version passes
- missing version is rejected
- missing timestamp is rejected
- reason may be omitted
- sequence zero is accepted
- negative sequence is rejected
- decimal sequence is rejected
- NaN sequence is rejected
- Infinity sequence is rejected
- invalid line fails
- out-of-order sequence is sorted

4. Complete positive query helper tests.

Trace Store query helper tests must include positive matches for:

- relatedTaskId
- relatedGateId
- relatedArtifactId
- relatedObligationId
- relatedReviewId

Rules:

- do not count a zero-result assertion as coverage
- construct at least one record with relatedArtifactId
- construct at least one record with relatedObligationId
- each helper must prove it returns the matching record

5. Strengthen sidecar-result no-inline tests.

Public sidecar CLI tests must prove sidecar-result does not inline Trace Store record body markers.

At minimum, assert sidecar-result text does not contain:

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

Keep existing assertions proving:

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

6. Strengthen benchmark no-inline tests.

Cross-domain benchmark tests must prove generated sidecar-result.json does not inline Trace Store record body markers.

At minimum, assert generated sidecar-result text does not contain:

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

7. Preserve runtime behavior.

Do not weaken:

- Trace Store version literal validation
- Trace Store timestamp validation
- Trace Store raw sentinel rejection
- Trace Store JSONL parser validation
- Trace Store stable sequence ordering
- review_result_built actual NormReviewResult status usage
- NormReviewResult traceEventIds from Trace Store event ids
- norm-review-result.json validation before write
- runTrace validation before write
- sidecar-result path-only behavior

8. Preserve v0.32 guarantees.

Do not weaken:

- NormReviewResult validation
- NormReviewResult sentinel coverage
- NormReviewResult metadata-only behavior
- public sidecar artifact paths
- benchmark verdict totals
- benchmark generated verdict meaning

9. Preserve boundaries.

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

10. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts/trace-store-contracts.ts only if implementation needs a small fix
- src/engine/audit-replay.ts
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

11. Verification.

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
Use a concise commit message for v0.33.3 Trace Store and Audit Replay closure.
