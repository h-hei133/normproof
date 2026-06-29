# v0.31 Goal: Gate Trace and Norm Review Result

This milestone connects the v0.29 Gate Engine and v0.30 Task IR plus Artifact Requirement Compiler into a typed review trace.

It must not change proof-kernel verdict behavior.
It must not change RunInputs.
It must not turn diagnostics into proof sources.

Core outcome:

NormProof can emit a compact Norm Review Result that combines:

- Task IR summary
- Artifact Requirement diagnostics
- GateResult diagnostics
- proof-kernel verdict summary
- compact trace events

Norm Review Result is an audit and review artifact.
It is not a proof source.
It does not close obligations.
It does not decide terminal truth.

Required work:

1. Add trace contract.

Create a focused trace contract.

Trace event must include:

- event id
- event type
- timestamp or deterministic sequence number
- source
- related task id
- related gate id when applicable
- related artifact id when applicable
- related obligation id when applicable
- status
- compact reason

Supported event types for v0.31 only:

- task_ir_built
- artifact_requirement_compiled
- gate_evaluated
- proof_summary_attached
- review_result_built

Trace event must be metadata-only.

It must not contain:

- raw task body
- raw evidence body
- raw command output
- raw diff body
- report body
- context bundle body
- host final answer body
- arbitrary copied artifact text

Use existing compact text guard for reason and source detail.

2. Add Norm Review Result contract.

Create a focused contract for NormReviewResult.

It must include:

- review id
- task id
- norm profile id
- task ir summary
- artifact requirement summary
- gate summary
- proof summary
- trace event ids
- status
- source

Supported review statuses:

- passed_diagnostics
- failed_diagnostics
- proof_not_proven
- proof_failed
- proof_proven

Rules:

- proof summary controls proof_not_proven, proof_failed, proof_proven
- diagnostic failures may produce failed_diagnostics only when proof summary is absent
- diagnostics must not override proof verdict
- proof_proven must require proof summary status proven
- proof_not_proven must require proof summary status not_proven
- proof_failed must require proof summary status failed

3. Add runtime builder.

Create a focused engine module that builds NormReviewResult from compact inputs.

Inputs may include:

- Task IR
- ArtifactRequirement array
- GateRunSummary or GateResult array
- compact proof summary
- trace events

Rules:

- no file system scan
- no command execution
- no host tool call
- no raw evidence loading
- no model classifier
- no external service call
- no RunInputs change
- no sidecar contract change
- no proof-kernel behavior change

4. Add trace builder helpers.

Create small deterministic helpers to build trace events for:

- Task IR built
- artifact requirement compiled
- gate evaluated
- proof summary attached
- review result built

Rules:

- use deterministic sequence numbers for tests
- keep event fields compact
- apply compact text guard
- do not copy raw artifact content
- do not copy host final answer content

5. Tests required.

Add focused tests proving:

- trace events are metadata-only
- trace reason is sanitized for forbidden content
- trace reason is truncated for long content
- task_ir_built event links task id
- artifact_requirement_compiled event links artifact id
- gate_evaluated event links gate id
- proof_summary_attached event carries only compact proof status
- review_result_built event links review id
- NormReviewResult includes task ir summary
- NormReviewResult includes artifact requirement summary
- NormReviewResult includes gate summary
- NormReviewResult includes proof summary
- NormReviewResult includes trace event ids
- proof_proven requires proof summary status proven
- proof_not_proven requires proof summary status not_proven
- proof_failed requires proof summary status failed
- diagnostics do not override proof summary status
- diagnostic-only result can fail diagnostics when proof summary is absent
- NormReviewResult does not contain raw evidence body
- NormReviewResult does not contain host final answer body
- NormReviewResult does not contain RunInputs fields
- NormReviewResult does not close obligations
- NormReviewResult does not decide terminal truth outside compact proof summary

6. Preserve boundaries.

Do not change:

- RunInputs
- sidecar input contract
- sidecar output contract
- verdict semantics
- proof ledger semantics
- closure rule semantics
- norm pack semantics
- Gate Engine status semantics
- Task IR builder semantics
- Artifact Requirement Compiler status semantics
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark artifacts

7. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts
- src/engine
- test/contracts
- test/engine
- README.md only if a short current-behavior note is needed
- docs/architecture/NER_ARCHITECTURE.md only if a short current-behavior note is needed

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter work.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or remote service work.
Do not add files or content containing the user-specified development-only wording.

8. Verification.

Run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

If any command fails, the milestone is not complete.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.31 Gate Trace and Norm Review Result.
