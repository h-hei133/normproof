# v0.33 Goal: Trace Store v0 and Audit Replay

Purpose:

Turn typed trace events into a durable audit store and add replay summary support.

Core rule:

Trace Store is audit infrastructure only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, NormReviewResult proof-source behavior, or RunInputs.

Required work:

1. Add Trace Store v0 contract.

Create a small contract for a versioned trace store record.

Each record must contain only compact metadata:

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

Allowed omitted fields:

- relatedGateId
- relatedArtifactId
- relatedObligationId
- relatedReviewId
- reason

Forbidden content:

- raw evidence body
- command output body
- diff body
- report body
- context bundle body
- host final answer body
- NormReviewResult body
- adapter-local state

2. Add Trace Store validation.

Add validateTraceStoreRecord.

It must enforce:

- required fields
- allowed fields only
- eventId string
- sequence non-negative integer
- eventType string
- source compact object
- status allowed TraceStatus value
- timestamp string
- related id fields string when present
- reason string when present
- compact size limit
- raw content sentinel rejection

Use the same strict raw-content sentinel style used by NormReviewResult.

3. Add Trace Store writer and reader.

Add minimal functions for:

- serialize trace records as JSONL
- parse JSONL trace records
- validate each parsed record
- return records in deterministic sequence order
- query by relatedTaskId
- query by relatedGateId
- query by relatedArtifactId
- query by relatedObligationId
- query by relatedReviewId

Reader and query functions are pure audit helpers.
They must not execute commands.
They must not read external state.
They must not derive proof truth.

4. Write Trace Store from sidecar runs.

During sidecar file execution, write the existing runTrace artifact path with validated trace store JSONL records.

Rules:

- use the existing stable path for runTrace
- do not add a second trace file path
- validate every record before writing
- write compact metadata only
- do not inline raw artifact bodies
- do not inline NormReviewResult body
- do not change sidecar-result shape except existing artifact paths
- keep sidecar-result path-only behavior

5. Connect NormReviewResult trace ids.

NormReviewResult must include traceEventIds from Trace Store records.

Rules:

- traceEventIds contains ids only
- no Trace Store record bodies inside NormReviewResult
- no raw content inside traceEventIds
- missing Trace Store records must not change terminal verdict
- if trace generation fails validation, sidecar output generation fails before writing invalid audit artifacts

6. Add Audit Replay summary.

Add a compact replay summary builder.

Input:

- parsed Trace Store records
- terminal verdict status
- proof summary status
- review id when available

Output:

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

- summary is audit-only
- summary is not proof evidence
- summary does not close obligations
- summary must not include raw record bodies beyond compact ids and counts
- warnings are diagnostic only
- warnings must not override proof summary

7. Add tests.

Add focused tests proving:

- valid Trace Store record passes validation
- unknown Trace Store record fields are rejected
- invalid sequence values are rejected
- invalid status values are rejected
- non-string related ids are rejected
- raw content sentinels are rejected
- JSONL serialization is deterministic
- JSONL parser validates every line
- query helpers filter by task, gate, artifact, obligation, and review ids
- runTrace artifact is written by public sidecar CLI
- runTrace artifact parses as Trace Store JSONL
- every sidecar trace record validates
- NormReviewResult traceEventIds equals ids only from Trace Store
- NormReviewResult does not inline Trace Store records
- sidecar-result does not inline Trace Store records
- Audit Replay summary is compact
- Audit Replay summary contains counts and ids only
- Audit Replay summary does not change terminal verdict
- Audit Replay warnings do not override proof summary
- cross-domain benchmark still validates every generated norm-review-result.json
- cross-domain benchmark verdict totals remain unchanged

8. Preserve existing v0.32 guarantees.

Do not weaken:

- NormReviewResult validation
- NormReviewResult sentinel coverage
- NormReviewResult metadata-only behavior
- norm-review-result.json write-before-validation rule
- sidecar-result path-only behavior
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
- README.md only for a short current-behavior note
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

11. README note.

Add a short note only if needed.

It must say:

- runTrace is a Trace Store JSONL audit artifact
- Trace Store and Audit Replay are not proof evidence
- verdict.json and ledger.json remain the proof truth surface
- norm-review-result.json may link to trace event ids only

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
Use a concise commit message for v0.33 Trace Store v0 and Audit Replay.
