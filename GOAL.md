# v0.34.2 Goal: Complete Benchmark Metrics Integration

Purpose:

Fix the remaining v0.34.1 blockers without expanding scope.

Core rule:

Benchmark Metrics are evaluation and audit data only.
They are not proof evidence.
They do not close obligations.
They do not decide terminal truth.
They must not change verdict, ledger, proof gaps, enforcement, Trace Store proof-source behavior, Audit Replay behavior, NormReviewResult proof-source behavior, context bundle proof-source behavior, or RunInputs.

Blocking requirements:

1. Use real compact artifact data.

During cross-domain benchmark generation, metrics inputs must be populated from generated compact artifacts, not proxies.

Required sources:

- proofStatus from norm-review-result.json proofSummary.status
- artifact counts from norm-review-result.json artifactRequirementSummary
- gate counts from norm-review-result.json gateSummary
- traceRecordCount from parsed evidence/run-trace.jsonl
- traceEventIdsMatch from exact equality between parsed Trace Store event ids and NormReviewResult traceEventIds
- normReviewResultValid from validateNormReviewResult
- sidecarResultMetadataOnly from existing sidecar-result metadata-only check
- contextBundleMetadataOnly from existing context-bundle metadata-only check
- contextBundleNotProofSource from existing ledger check

Do not derive proofStatus from verdictStatus.
Do not derive artifact counts from proof gaps.
Do not derive gate counts from sidecar exit code.
Do not set traceEventIdsMatch from traceRecordCount alone.

2. Missing or invalid generated artifacts must fail.

Do not silently treat any missing or invalid generated artifact as success.

The benchmark generation must fail if any required artifact is missing, unreadable, unparsable, or invalid:

- sidecar-result.json
- ledger.json
- context-bundle.json
- norm-review-result.json
- evidence/run-trace.jsonl

No silent catch may turn these into zero counts or false flags.

3. Keep Benchmark Metrics contract strict.

Preserve the existing strict BenchmarkMetricsV0 contract.

Top-level fields must remain exactly:

- version
- benchmarkName
- caseCount
- domainCounts
- verdictCounts
- proofStatusCounts
- artifactStatusCounts
- gateStatusCounts
- traceStatusCounts
- validationCounts
- generatedCaseMetrics

Each generatedCaseMetrics item must remain exactly:

- caseId
- domain
- verdictStatus
- proofStatus
- artifactTotal
- artifactPresent
- artifactMissing
- artifactInvalid
- gateTotal
- gatePass
- gateFail
- gateWarn
- gateNotApplicable
- gateBlockingFail
- traceRecordCount
- traceEventIdsMatch
- normReviewResultValid
- sidecarResultMetadataOnly
- contextBundleMetadataOnly
- contextBundleNotProofSource

Rules:

- benchmarkName must stay stable
- unknown top-level fields must be rejected
- unknown case metric fields must be rejected
- missing required fields must be rejected
- every count map value must be a non-negative integer
- every case metric count must be a non-negative integer
- every boolean case metric field must be a boolean
- raw content sentinels must be rejected

4. Fix aggregate count semantics.

Builder aggregate maps must use clear semantic keys.

artifactStatusCounts must aggregate:

- total
- present
- missing
- invalid

gateStatusCounts must aggregate:

- total
- pass
- fail
- warn
- notApplicable
- blockingFail

traceStatusCounts must aggregate:

- traceRecordsPresent
- traceRecordsEmpty
- traceEventIdsMatch
- traceEventIdsMismatch

validationCounts must aggregate:

- normReviewResultValid
- sidecarResultMetadataOnly
- contextBundleMetadataOnly
- contextBundleNotProofSource

proofStatusCounts must aggregate actual proofStatus input values.
verdictCounts must aggregate actual verdictStatus input values.
domainCounts must aggregate domain values.

5. Fix builder tests.

Builder tests must prove:

- builder output validates
- benchmarkName is stable
- generatedCaseMetrics are sorted by domain then caseId
- generatedCaseMetrics use the required field names only
- domainCounts aggregate correctly
- verdictCounts aggregate correctly
- proofStatusCounts aggregate correctly
- artifactStatusCounts total, present, missing, invalid aggregate correctly
- gateStatusCounts total, pass, fail, warn, notApplicable, blockingFail aggregate correctly
- traceStatusCounts traceRecordsPresent, traceRecordsEmpty, traceEventIdsMatch, traceEventIdsMismatch aggregate correctly
- validationCounts normReviewResultValid, sidecarResultMetadataOnly, contextBundleMetadataOnly, contextBundleNotProofSource aggregate correctly
- builder output includes no raw content markers

6. Fix benchmark integration tests.

Cross-domain benchmark tests must prove:

- benchmark-metrics.json is written
- benchmark-metrics.json validates
- benchmarkName is present
- caseCount equals 23
- domainCounts match generated cases
- verdictCounts match existing benchmark verdict totals
- generatedCaseMetrics length equals caseCount
- every generated case has exactly one metric entry
- each metric proofStatus equals norm-review-result.json proofSummary.status
- each metric artifact counts equal norm-review-result.json artifactRequirementSummary
- each metric gate counts equal norm-review-result.json gateSummary
- each metric traceRecordCount equals parsed runTrace record count
- each metric traceEventIdsMatch equals exact runTrace ids versus NormReviewResult traceEventIds comparison
- each metric normReviewResultValid is true after validateNormReviewResult
- each metric sidecarResultMetadataOnly is true
- each metric contextBundleMetadataOnly is true
- each metric contextBundleNotProofSource is true
- benchmark-metrics.json contains no raw content markers
- summary.json and report.md behavior remain unchanged
- benchmark verdict totals remain unchanged

7. Clean stale generated metrics artifact.

Do not commit stale benchmark-metrics.json with the old shape.

Either remove the committed stale generated artifact or regenerate it so it validates against the current BenchmarkMetricsV0 contract.

If kept, it must include benchmarkName and the exact required generatedCaseMetrics fields.

8. Preserve existing v0.34.1 contract guarantees.

Do not weaken:

- benchmarkName validation
- exact top-level field validation
- exact generatedCaseMetrics field validation
- count map value validation
- case metric count validation
- boolean validation
- raw sentinel rejection
- caseCount equals generatedCaseMetrics length

9. Preserve existing v0.33 guarantees.

Do not weaken:

- Trace Store version literal validation
- Trace Store timestamp validation
- Trace Store raw sentinel rejection
- Trace Store JSONL parser validation
- Trace Store stable sequence ordering
- Trace Store event ids linked from NormReviewResult
- sidecar-result Trace Store no-inline marker tests
- Audit Replay exact output fields
- Audit Replay reviewId handling
- Audit Replay diagnostic-only behavior

10. Preserve existing v0.32 guarantees.

Do not weaken:

- NormReviewResult validation
- NormReviewResult sentinel coverage
- NormReviewResult metadata-only behavior
- norm-review-result.json validation before write
- sidecar-result path-only behavior
- public sidecar artifact paths
- generated benchmark verdict meaning

11. Preserve boundaries.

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
- Trace Store proof-source semantics
- Audit Replay proof-source semantics
- benchmark verdict totals
- generated benchmark verdict meaning

12. Allowed files.

Keep changes focused in:

- GOAL.md
- src/engine/benchmark-metrics-builder.ts
- src/contracts/benchmark-metrics-contracts.ts only if a small validation fix is needed
- test/engine/benchmark-metrics.test.ts
- test/benchmark/cross-domain-runner.ts
- test/benchmark/cross-domain-benchmark.test.ts
- test/benchmark/cross-domain/benchmark-metrics.json only if regenerated to the current valid shape
- README.md only if the current note is missing or incorrect

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or network service work.
Do not add files or content containing the user-specified development-only wording.

13. Verification.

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
Use a concise commit message for v0.34.2 Benchmark Metrics integration completion.
