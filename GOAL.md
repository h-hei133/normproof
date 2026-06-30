# v0.34.4 Goal: Close Benchmark Metrics Final Pins

Purpose:

Finish the remaining v0.34.3 blockers only.

Core rule:

Benchmark Metrics are audit and evaluation data only.
They are not proof evidence.
They do not close obligations.
They do not decide terminal truth.
They must not change verdict, ledger, proof gaps, enforcement, Trace Store behavior, Audit Replay behavior, NormReviewResult behavior, context bundle behavior, or RunInputs.

Blocking requirements:

1. Stabilize aggregate map keys.

The builder must always output every required aggregate key, even when the value is zero.

artifactStatusCounts must always contain exactly:

- total
- present
- missing
- invalid

gateStatusCounts must always contain exactly:

- total
- pass
- fail
- warn
- notApplicable
- blockingFail

traceStatusCounts must always contain exactly:

- traceRecordsPresent
- traceRecordsEmpty
- traceEventIdsMatch
- traceEventIdsMismatch

validationCounts must always contain exactly:

- normReviewResultValid
- sidecarResultMetadataOnly
- contextBundleMetadataOnly
- contextBundleNotProofSource

No legacy aggregate keys may appear.

2. Strengthen builder tests.

Builder tests must prove exact aggregate keys and exact values for:

- artifactStatusCounts
- gateStatusCounts
- traceStatusCounts
- validationCounts

Tests must also prove:

- builder output validates
- benchmarkName is stable
- generatedCaseMetrics are sorted by domain then caseId
- generatedCaseMetrics use only the required fields
- zero-value aggregate keys are still present
- builder output includes no raw content markers

3. Strengthen cross-domain benchmark tests.

Cross-domain benchmark tests must compare every generated case metric against generated artifacts.

For every case:

- exactly one metric entry exists
- proofStatus equals norm-review-result.json proofSummary.status
- artifact counts equal norm-review-result.json artifactRequirementSummary
- gate counts equal norm-review-result.json gateSummary
- traceRecordCount equals parsed runTrace record count
- traceEventIdsMatch equals exact runTrace event ids compared with NormReviewResult traceEventIds
- normReviewResultValid is true after validateNormReviewResult
- sidecarResultMetadataOnly is true
- contextBundleMetadataOnly is true
- contextBundleNotProofSource is true

Benchmark tests must also prove:

- benchmark-metrics.json is written
- benchmark-metrics.json validates
- benchmarkName is present
- caseCount equals 23
- domainCounts match generated cases
- verdictCounts match existing benchmark verdict totals
- aggregate maps use only the required semantic keys
- benchmark-metrics.json contains no raw content markers
- summary.json and report.md behavior remain unchanged
- benchmark verdict totals remain unchanged

4. Preserve fail-fast behavior.

Do not reintroduce silent fallback behavior.

Benchmark generation must fail if any required generated artifact is missing, unreadable, unparsable, or invalid:

- sidecar-result.json
- ledger.json
- context-bundle.json
- norm-review-result.json
- evidence/run-trace.jsonl

validateNormReviewResult failure must throw.
parseTraceStoreRecords failure must throw.
JSON parse failure must throw.
Artifact read failure must throw.

5. Preserve real metric sources.

Do not weaken:

- proofStatus from norm-review-result.json proofSummary.status
- artifact counts from norm-review-result.json artifactRequirementSummary
- gate counts from norm-review-result.json gateSummary
- traceRecordCount from parsed runTrace
- traceEventIdsMatch from exact id equality
- normReviewResultValid from successful validateNormReviewResult
- sidecarResultMetadataOnly from existing sidecar-result check
- contextBundleMetadataOnly from existing context-bundle check
- contextBundleNotProofSource from existing ledger check

Do not derive proofStatus from verdictStatus.
Do not derive artifact counts from proof gaps.
Do not derive gate counts from sidecar exit code.
Do not set traceEventIdsMatch from traceRecordCount alone.

6. Preserve strict Benchmark Metrics contract.

Do not weaken:

- benchmarkName validation
- exact top-level field validation
- exact generatedCaseMetrics field validation
- count map value validation
- case metric count validation
- boolean validation
- raw sentinel rejection
- caseCount equals generatedCaseMetrics length

7. Clean generated metrics artifact.

If test/benchmark/cross-domain/benchmark-metrics.json is kept, regenerate it so it validates and uses stable aggregate keys with zero-value keys present.

If it is not needed as a tracked fixture, remove it.

8. Preserve existing guarantees.

Do not weaken v0.32, v0.33, or v0.34.1 guarantees.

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
- benchmark verdict totals
- generated benchmark verdict meaning

9. Allowed files.

Keep changes focused in:

- GOAL.md
- src/engine/benchmark-metrics-builder.ts
- src/contracts/benchmark-metrics-contracts.ts only if a small validation fix is needed
- test/engine/benchmark-metrics.test.ts
- test/benchmark/cross-domain-runner.ts only if needed
- test/benchmark/cross-domain-benchmark.test.ts
- test/benchmark/cross-domain/benchmark-metrics.json only if regenerated to the current valid shape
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

If any check fails, fix it and rerun the full verification list.
If GitHub Actions fails, fix it, rerun the full verification list, push, and rerun GitHub Actions.
If GitHub Actions cannot be confirmed passing, report the exact output and do not claim CI passed.
Commit only after every GOAL.md item is complete and all local checks pass.
Use a concise commit message for v0.34.4 Benchmark Metrics final pins.
