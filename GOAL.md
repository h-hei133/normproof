# v0.34.1 Goal: Complete Review Benchmark Metrics v0

Purpose:

Fix every v0.34 blocker without expanding scope.

Core rule:

Benchmark Metrics are evaluation and audit data only.
They are not proof evidence.
They do not close obligations.
They do not decide terminal truth.
They must not change verdict, ledger, proof gaps, enforcement, Trace Store proof-source behavior, Audit Replay behavior, NormReviewResult proof-source behavior, context bundle proof-source behavior, or RunInputs.

Blocking requirements:

1. Fix Benchmark Metrics top-level contract.

BenchmarkMetricsV0 must contain exactly these top-level fields:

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

Rules:

- version must equal the stable Benchmark Metrics v0 literal
- benchmarkName must be a non-empty string
- caseCount must be a non-negative integer
- caseCount must equal generatedCaseMetrics length
- every count map value must be a non-negative integer
- count map values must reject negative, decimal, NaN, and Infinity
- unknown top-level fields must be rejected
- missing required top-level fields must be rejected
- raw content sentinels must be rejected

2. Fix GeneratedCaseMetrics contract.

Each generatedCaseMetrics item must contain exactly these fields:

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

- caseId and domain must be non-empty strings
- verdictStatus must be a valid terminal verdict status
- proofStatus must be a non-empty proof summary status string
- count fields must be non-negative integers
- boolean fields must be booleans
- unknown case metric fields must be rejected
- missing required case metric fields must be rejected
- no legacy fields may remain in generatedCaseMetrics
- raw content sentinels must be rejected

3. Fix metrics builder input and output.

The metrics builder must accept compact parsed benchmark case inputs with the exact information needed for the required case metric fields.

Rules:

- do not read files inside the builder
- do not execute commands
- do not inspect raw evidence body
- do not change verdicts
- do not recompute proof truth
- do not invent proofStatus from verdictStatus
- aggregate counts deterministically from input fields
- sort generatedCaseMetrics by domain then caseId
- return output that passes validateBenchmarkMetrics
- output benchmarkName must be stable
- output must include no raw bodies

4. Fix benchmark integration.

During cross-domain benchmark generation:

- parse the compact artifacts needed to populate metrics
- collect proofStatus from norm-review-result.json proof summary
- collect artifact counts from norm-review-result.json artifactRequirementSummary
- collect gate counts from norm-review-result.json gateSummary
- collect traceRecordCount from parsed runTrace
- compute traceEventIdsMatch from runTrace ids and NormReviewResult traceEventIds
- compute normReviewResultValid from validateNormReviewResult
- compute sidecarResultMetadataOnly from existing sidecar-result metadata-only check
- compute contextBundleMetadataOnly from existing context-bundle metadata-only check
- compute contextBundleNotProofSource from existing ledger check
- build metrics from compact inputs
- validate metrics before writing benchmark-metrics.json
- do not silently treat missing runTrace, norm-review-result.json, sidecar-result.json, ledger.json, or context-bundle.json as success
- preserve summary.json and report.md meaning
- preserve benchmark verdict totals

5. Strengthen contract tests.

Add focused tests proving:

- valid Benchmark Metrics passes validation
- missing benchmarkName is rejected
- unknown top-level field is rejected
- unknown case metric field is rejected
- missing required case metric field is rejected
- invalid version is rejected
- negative top-level count is rejected
- decimal top-level count is rejected
- NaN top-level count is rejected
- Infinity top-level count is rejected
- negative count map value is rejected
- decimal count map value is rejected
- NaN count map value is rejected
- Infinity count map value is rejected
- negative case metric count is rejected
- decimal case metric count is rejected
- NaN case metric count is rejected
- Infinity case metric count is rejected
- non-boolean case metric flag is rejected
- raw content sentinels are rejected
- generatedCaseMetrics length must equal caseCount

6. Strengthen builder tests.

Add focused tests proving:

- builder output validates
- benchmarkName is present and stable
- domainCounts aggregate correctly
- verdictCounts aggregate correctly
- proofStatusCounts aggregate correctly
- artifactStatusCounts aggregate total, present, missing, invalid correctly
- gateStatusCounts aggregate total, pass, fail, warn, notApplicable, blockingFail correctly
- traceStatusCounts aggregate traceRecordsPresent, traceRecordsEmpty, traceEventIdsMatch, traceEventIdsMismatch correctly
- validationCounts aggregate normReviewResultValid, sidecarResultMetadataOnly, contextBundleMetadataOnly, contextBundleNotProofSource correctly
- generatedCaseMetrics are sorted by domain then caseId
- generatedCaseMetrics use the required field names only
- builder output includes no raw content markers

7. Strengthen benchmark tests.

Cross-domain benchmark tests must prove:

- benchmark-metrics.json is written
- benchmark-metrics.json validates
- benchmarkName is present
- caseCount equals 23
- domainCounts match generated cases
- verdictCounts match existing benchmark verdict totals
- generatedCaseMetrics length equals caseCount
- every generated case has exactly one metric entry
- each metric traceRecordCount equals parsed runTrace record count
- each metric traceEventIdsMatch equals the actual runTrace and NormReviewResult id comparison
- each metric normReviewResultValid is true
- each metric sidecarResultMetadataOnly is true
- each metric contextBundleMetadataOnly is true
- each metric contextBundleNotProofSource is true
- artifact counts match norm-review-result.json artifactRequirementSummary
- gate counts match norm-review-result.json gateSummary
- proofStatus matches norm-review-result.json proofSummary.status
- benchmark-metrics.json contains no raw content markers
- summary.json and report.md behavior remain unchanged

8. Preserve existing v0.33 guarantees.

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

9. Preserve existing v0.32 guarantees.

Do not weaken:

- NormReviewResult validation
- NormReviewResult sentinel coverage
- NormReviewResult metadata-only behavior
- norm-review-result.json validation before write
- sidecar-result path-only behavior
- public sidecar artifact paths
- generated benchmark verdict meaning

10. Preserve boundaries.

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

11. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts/benchmark-metrics-contracts.ts
- src/engine/benchmark-metrics-builder.ts
- test/engine/benchmark-metrics.test.ts
- test/benchmark/cross-domain-runner.ts
- test/benchmark/cross-domain-benchmark.test.ts
- src/contracts/index.ts only if export cleanup is needed
- README.md only if the current note is missing or incorrect

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or network service work.
Do not add files or content containing the user-specified development-only wording.

12. README note.

Add or keep a short note only if needed.

It must say:

- benchmark-metrics.json is compact benchmark audit data
- Benchmark Metrics are not proof evidence
- Benchmark Metrics do not decide terminal truth
- verdict.json and ledger.json remain the proof truth surface for each sidecar run

Do not add broad architecture rewrites.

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
Use a concise commit message for v0.34.1 Benchmark Metrics contract completion.
