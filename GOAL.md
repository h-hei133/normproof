# v0.33.1 Goal: Complete Trace Store Contract, Trace Id Wiring, and Audit Replay Shape

Purpose:

Fix the v0.33 blockers without expanding scope.

Core rule:

Trace Store is audit infrastructure only.
Audit Replay is diagnostic only.
Neither is proof evidence.
Neither closes obligations.
Neither decides terminal truth.
They must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, NormReviewResult proof-source behavior, or RunInputs.

Blocking requirements:

1. Fix Trace Store record shape.

Trace Store records must be versioned compact metadata records.

Allowed fields only:

- version
- eventId
- sequence
- eventType
- source
- status
- timestamp
- relatedTaskId
- relatedGateId
- relatedArtifactId
- relatedObligationId
- relatedReviewId
- reason

Required fields:

- version
- eventId
- sequence
- eventType
- source
- status
- timestamp
- relatedTaskId

Optional fields:

- relatedGateId
- relatedArtifactId
- relatedObligationId
- relatedReviewId
- reason

Rules:

- version must be a stable literal for Trace Store v0
- timestamp must be string
- sequence must be a non-negative integer
- source must be compact source metadata
- related id fields must be strings when present
- reason must be string when present
- unknown fields must be rejected
- compact size limit must remain
- raw content sentinels must be rejected

Do not require reason.
Do not reject sequence zero solely because it is zero.

2. Add Trace Store conversion helper.

Add a small helper to convert typed TraceEvent values into Trace Store records.

Rules:

- do not change TraceEvent if avoidable
- add version and timestamp during conversion
- preserve eventId, sequence, eventType, source, status, related ids, and reason
- compact metadata only
- validate converted records before use

3. Fix JSONL parse order.

parseTraceStoreRecords must:

- parse every non-empty line
- validate every parsed record
- return records sorted by sequence ascending
- keep stable ordering for equal sequence values

4. Fix sidecar Trace Store integration.

During sidecar file execution:

- build typed trace events before building NormReviewResult
- convert typed trace events to validated Trace Store records
- use Trace Store record event ids as NormReviewResult traceEventIds
- validate Trace Store records before writing runTrace
- validate NormReviewResult before writing norm-review-result.json
- do not write invalid audit artifacts
- write runTrace to the existing evidence/run-trace.jsonl path
- do not add any new trace artifact path
- keep sidecar-result path-only behavior
- do not inline Trace Store record bodies inside NormReviewResult
- do not inline Trace Store record bodies inside sidecar-result

NormReviewResult traceEventIds must equal Trace Store event ids only.

5. Fix Audit Replay summary shape.

buildAuditReplaySummary must accept:

- parsed Trace Store records
- terminal verdict status
- proof summary status
- review id when available

Output fields only:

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

- replayVersion must be stable
- recordCount equals parsed record count
- id arrays contain compact ids only
- statusCounts counts ok, warn, error
- consistencyWarnings are diagnostic only
- warnings must not override proofStatus
- summary must not include raw record bodies
- summary must not include full Trace Store records
- summary must not decide terminal truth

6. Strengthen Trace Store tests.

Add or update tests proving:

- valid Trace Store record with version and timestamp passes
- missing version is rejected
- missing timestamp is rejected
- unknown fields are rejected
- reason may be omitted
- sequence zero is accepted
- negative sequence is rejected
- decimal sequence is rejected
- NaN sequence is rejected
- Infinity sequence is rejected
- invalid status is rejected
- non-string related ids are rejected
- raw content sentinels are rejected
- conversion helper adds version and timestamp
- JSONL serialization is deterministic
- JSONL parser validates every line
- JSONL parser returns sequence-sorted records
- query helpers return positive matches for task, gate, artifact, obligation, and review ids

7. Strengthen sidecar runtime tests.

Public sidecar CLI tests must prove:

- runTrace artifact is written
- runTrace parses as Trace Store JSONL
- every sidecar trace record validates
- NormReviewResult traceEventIds equals Trace Store event ids
- NormReviewResult traceEventIds contains ids only
- NormReviewResult does not inline Trace Store record bodies
- sidecar-result does not inline Trace Store record bodies
- sidecar-result artifact path shape is unchanged
- terminal verdict is unchanged
- host claim is not proof

8. Strengthen benchmark tests.

Cross-domain benchmark tests must prove for generated cases:

- runTrace exists
- runTrace parses as Trace Store JSONL
- every parsed Trace Store record validates
- norm-review-result.json validates
- NormReviewResult traceEventIds equals Trace Store event ids
- sidecar-result does not inline Trace Store record bodies
- benchmark verdict totals remain unchanged
- generated benchmark verdict meaning remains unchanged

Do not add new benchmark metrics in this patch.

9. Strengthen Audit Replay tests.

Add or update tests proving:

- output uses the required field names only
- recordCount is correct
- eventIds are collected
- taskIds are collected
- gateIds are collected
- artifactIds are collected
- obligationIds are collected
- reviewIds include record review ids and input review id when present
- statusCounts counts ok, warn, error
- terminalVerdictStatus is copied from input
- proofStatus is copied from input
- consistencyWarnings are diagnostic only
- warnings do not override proofStatus
- summary does not include full Trace Store records
- summary does not include raw content

10. Preserve v0.32 guarantees.

Do not weaken:

- NormReviewResult validation
- NormReviewResult sentinel coverage
- NormReviewResult metadata-only behavior
- norm-review-result.json validation before write
- sidecar-result path-only behavior
- public sidecar artifact paths
- benchmark verdict totals
- benchmark generated verdict meaning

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
- benchmark verdict totals
- generated benchmark verdict meaning

12. Allowed files.

Keep changes focused in:

- GOAL.md
- README.md only for a short current-behavior note if still missing
- src/contracts
- src/runtime
- src/engine
- test/contracts
- test/runtime
- test/engine
- test/benchmark

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or remote service work.
Do not add files or content containing the user-specified development-only wording.

13. README note.

Keep or add a short current-behavior note only.

It must say:

- runTrace is a Trace Store JSONL audit artifact
- Trace Store and Audit Replay are not proof evidence
- verdict.json and ledger.json remain the proof truth surface
- norm-review-result.json may link to trace event ids only

Do not add broad architecture rewrites.

14. Verification.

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
Use a concise commit message for v0.33.1 Trace Store contract and replay completion.
