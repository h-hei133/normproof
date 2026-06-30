# v0.34 Goal: Review Benchmark Metrics v0

Purpose:

Add compact review benchmark metrics for generated benchmark runs.

Core rule:

Benchmark metrics are evaluation and audit data only.
They are not proof evidence.
They do not close obligations.
They do not decide terminal truth.
They must not change verdict, ledger, proof gaps, enforcement, Trace Store proof-source behavior, Audit Replay behavior, NormReviewResult proof-source behavior, context bundle proof-source behavior, or RunInputs.

Required work:

1. Add Benchmark Metrics v0 contract.

Create a small strict contract for benchmark metrics.

Required top-level fields:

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

Each generatedCaseMetrics item must contain compact metadata only:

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

- version must be a stable literal
- caseCount must equal generatedCaseMetrics length
- count fields must be non-negative integers
- booleans must be booleans
- unknown fields must be rejected
- raw content sentinels must be rejected
- no raw evidence body
- no command output body
- no diff body
- no report body
- no context bundle body
- no NormReviewResult body
- no Trace Store record body
- no sidecar-result body

2. Add metrics builder.

Add a pure builder that accepts compact parsed benchmark case results and returns Benchmark Metrics v0.

Rules:

- input must use parsed compact artifacts only
- do not read files inside the builder
- do not execute commands
- do not inspect raw evidence body
- do not change verdicts
- do not recompute proof truth
- aggregate counts deterministically
- sort generated case metrics deterministically by domain then caseId
- return metrics that pass validateBenchmarkMetrics

3. Add benchmark integration.

During cross-domain benchmark generation, write a new metrics artifact.

Artifact:

- benchmark-metrics.json

Rules:

- write compact metrics only
- validate before writing
- do not include raw bodies
- do not add new benchmark verdict meanings
- do not change existing summary.json or report.md meaning
- do not change benchmark verdict totals
- do not change generated artifact contract behavior
- keep generated norm-review-result.json validation
- keep generated runTrace parsing and trace id equality checks
- keep sidecar-result path-only and no-inline checks

4. Add tests for the contract.

Add focused tests proving:

- valid Benchmark Metrics passes validation
- missing required field is rejected
- unknown top-level field is rejected
- unknown case metric field is rejected
- invalid version is rejected
- negative count is rejected
- decimal count is rejected
- NaN count is rejected
- Infinity count is rejected
- non-boolean flags are rejected
- raw content sentinels are rejected
- generatedCaseMetrics length must equal caseCount

5. Add tests for the builder.

Add focused tests proving:

- builder aggregates domainCounts correctly
- builder aggregates verdictCounts correctly
- builder aggregates proofStatusCounts correctly
- builder aggregates artifactStatusCounts correctly
- builder aggregates gateStatusCounts correctly
- builder aggregates traceStatusCounts correctly
- builder aggregates validationCounts correctly
- generatedCaseMetrics are deterministic
- builder output validates
- builder does not include raw content markers

6. Add benchmark tests.

Cross-domain benchmark tests must prove:

- benchmark-metrics.json is written
- benchmark-metrics.json validates
- caseCount equals 23
- domainCounts match existing generated cases
- verdictCounts match existing expected benchmark verdict totals
- generatedCaseMetrics length equals caseCount
- each generated case has one metric entry
- metric traceRecordCount equals parsed runTrace record count
- metric traceEventIdsMatch matches existing trace id equality check
- metric normReviewResultValid is true for generated cases
- metric sidecarResultMetadataOnly is true for generated cases
- metric contextBundleMetadataOnly is true for generated cases
- metric contextBundleNotProofSource is true for generated cases
- benchmark-metrics.json does not contain raw content markers
- summary.json and report.md behavior remain unchanged

7. Preserve existing v0.33 guarantees.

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

8. Preserve v0.32 guarantees.

Do not weaken:

- NormReviewResult validation
- NormReviewResult sentinel coverage
- NormReviewResult metadata-only behavior
- norm-review-result.json validation before write
- sidecar-result path-only behavior
- public sidecar artifact paths
- generated benchmark verdict meaning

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
- Trace Store proof-source semantics
- Audit Replay proof-source semantics
- benchmark verdict totals
- generated benchmark verdict meaning

10. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts
- src/engine
- test/contracts
- test/engine
- test/benchmark
- test/benchmark generated writer or runner files only if needed
- README.md only for a short current-behavior note if needed

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or network service work.
Do not add files or content containing the user-specified development-only wording.

11. README note.

Add a short note only if needed.

It must say:

- benchmark-metrics.json is compact benchmark audit data
- Benchmark Metrics are not proof evidence
- Benchmark Metrics do not decide terminal truth
- verdict.json and ledger.json remain the proof truth surface for each sidecar run

Do not add broad architecture rewrites.

12. Verification.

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
Use a concise commit message for v0.34 Review Benchmark Metrics v0.
