# NormProof Structure Baseline

This document is the v0.36 cleanup baseline. It defines structure rules and cleanup order only.
It must not be used as permission to change proof truth, artifact truth, runtime behavior, or
benchmark truth.

v0.36 cleanup line is complete.
No source flat exception remains.

## Directory Purpose

`src` contains product runtime code. Each top-level directory owns one architectural layer:

- `src/contracts`: shared data contracts, artifact path constants, boundary validators, and DTO shape checks.
- `src/core`: host-agnostic proof state, evidence binding, proof gaps, ledgers, verdict aggregation, and summaries.
- `src/engine`: compiled obligation evaluation, norm profile execution, gate evaluation, Task IR, artifact requirement compilation, review results, audit replay, benchmark metrics, and advisory proposal builders.
- `src/runtime`: run orchestration that composes contracts, core, engine, manifest, policy, and safe utilities into runtime outputs.
- `src/runtime/agent-task`: task packet construction and non-proof task record storage using the existing manifest and v2 contracts.
- `src/adapters`: filesystem, CLI, host, and external-state glue. Adapters may read files and run commands, but they must not decide proof truth.
- `src/manifest`: task manifest and norm profile loading.
- `src/policy`: enforcement, repair policy decisions, and repair projection.
- `src/legacy`: compatibility surfaces only. New product semantics must not be added here.
- `src/utils`: narrow cross-layer helpers with no product semantics.

`test` contains executable contracts and regression protection. Stable test directories should mirror
stable source ownership:

- `test/contracts`: contract shape, validator, and artifact path behavior.
- `test/core`: proof, evidence, ledger, and architecture-boundary behavior.
- `test/engine`: grouped advisory, artifact, audit, evaluation, gate, proof, and task behavior.
- `test/runtime`: orchestration, sidecar, context bundle, report, and artifact write behavior.
- `test/adapters`: adapter and host glue behavior.
- `test/policy`: enforcement and repair policy behavior.
- `test/manifest`: manifest, profile, and fixture regeneration behavior.
- `test/benchmark`: benchmark runners, cases, assertions, and generated baseline behavior.
- `test/fixtures`: tracked fixtures and generated fixture baselines required by tests.
- `test/legacy` and `test/utils`: compatibility and helper regression coverage.

Preferred v0.36 stable shape keeps active product surfaces under `contracts`, `core`, `engine`,
`runtime`, `adapters`, and truly cross-layer `utils`. Existing `manifest`, `policy`, and `legacy`
ownership remains explicit until a later approved contract changes it.

## Dependency Direction

Dependencies must point toward contracts, core proof logic, or domain-neutral utilities:

- `contracts` may depend only on other contract modules and domain-neutral utilities.
- `core` may depend on `contracts` and `utils`; it must not depend on `runtime`, `adapters`, or benchmark code.
- `manifest` may depend on `contracts` and `utils`.
- `engine` may depend on `contracts`, `core`, `manifest`, and `utils`; it must not depend on `runtime` or `adapters`.
- `policy` may depend on `contracts`, `core`, and `utils`; it must not depend on `adapters`.
- `runtime` may compose `contracts`, `core`, `engine`, `manifest`, `policy`, and `utils`.
- `adapters` may call `runtime`, `contracts`, and safe utilities, and may own filesystem or CLI glue.
- `utils` must not import product-semantic layers.
- Tests may import source modules, but test helpers must not become hidden product owners.

## Public Artifact Names

These public artifact names must not be renamed by cleanup work:

- `verdict.json`
- `ledger.json`
- `enforcement.json`
- `open-obligations-summary.json`
- `report.md`
- `evidence/run-trace.jsonl`
- `context-bundle.json`
- `norm-review-result.json`
- `feedback-to-norm-proposal.json`
- `sidecar-result.json`
- `evidence/verification-runs.json`
- `repair-plan.json`
- `test/benchmark/summary.json`
- `test/benchmark/report.md`
- `test/benchmark/cross-domain/summary.json`
- `test/benchmark/cross-domain/report.md`

Public artifact names are contract names, not internal source names. Internal source files may be
shortened later only when directory context preserves meaning and the public artifact names stay
unchanged.

## Current Technical Solution Documentation Lock

The current technical solution documentation must keep proof-runtime, contract-level,
metadata-only, test-harness, source-pack, proposal-only, adapter, adapter-level, policy, and
documentation-lock surfaces distinct.

Documentation ownership is intentionally split: this file defines directory ownership and
dependency boundaries; `docs/architecture/NER_ARCHITECTURE.md` is the concise long-term model;
`docs/architecture/current-implementation-system-map.md` maps implemented ownership; the v2 plan
and `docs/runbooks/internal-supervisor.md` describe the current supervisor line and operation.
Project-development maps and v1 workflow material are compatibility documentation-lock surfaces,
and research plus completed plans are navigated from `docs/research/` and `docs/archive/`.

v0.77 through v0.82 project-development feedback work is a metadata chain. It covers read-only
inventory metadata, dry-run harness metadata, proof-owned handoff metadata, deterministic diff
policy metadata, verification command observation policy metadata, and Continuous Integration
status pointer policy metadata. It does not implement real command execution, real file scanning, real file reading, real diff validation, or real Continuous Integration invocation.

v0.77 through v0.99 is the current technical solution chain. v0.83 through v0.87 form a limited real observed-state chain: requested path metadata observation, selected evidence reading, binding candidate classification, host-facing feedback loop, and binding dry run. v0.88 adds the non-binding proof-owned binding approval gate, v0.89 adds shadow binding record and builder metadata, v0.90 adds shadow ledger binding integration preview metadata, v0.91 adds sidecar shadow binding artifact output metadata, v0.92 adds guarded adapter-level loop entry metadata, v0.93 adds guarded project-development public command entry, v0.94 adds runtime admission envelope metadata, v0.95 adds Agent Work Packet plus Prompt Projection metadata, v0.96 adds Agent Result Intake plus Post-work Observation Reconciliation metadata, v0.97 adds Proof-owned Evidence Admission Set metadata, v0.98 adds Controlled Proof Re-evaluation Integration preview metadata, and v0.99 adds Narrow Public Self-development Workflow Command metadata. v0.83 begins minimal real observed workspace path metadata with a read-only inventory adapter. v0.84
adds selected evidence reading after v0.83 inventory acceptance. v0.85 adds a proof-owned evidence binding candidate rule over v0.79-v0.84 compact metadata. v0.86 adds a minimal active host feedback loop over v0.83-v0.85 metadata. v0.87 adds a proof-owned binding dry run over v0.85 candidate metadata and v0.86 feedback metadata. v0.88 consumes v0.87 dry-run result and audit metadata, v0.86 feedback metadata, and v0.85 candidate metadata for approval decisions. v0.89 consumes v0.88 approval-gate metadata to produce shadow-only binding records. v0.90 consumes v0.89 shadow binding metadata to produce ledger-adjacent preview metadata. v0.91 packages v0.89 and v0.90 metadata into `project-development-binding-shadow.json` object and deterministic JSON text. v0.92 orchestrates v0.83-v0.91 metadata into guarded continue, repair, blocked, or failed metadata. v0.93 exposes guarded project-development public command output as command output only. v0.94 maps v0.93 output to runtime admission envelope metadata. v0.95 consumes v0.94 metadata to emit JSON-first agent work packet metadata plus deterministic prompt projection. v0.96 reconciles structured agent result claims with post-work observed metadata without admitting evidence. v0.97 consumes v0.96 post-work reconciliation metadata to emit admitted evidence pointer metadata for later controlled proof re-evaluation input. v0.98 consumes v0.97 admitted pointer metadata to create a controlled RunInputs augmentation preview, recompute baseline and integrated verdict previews through existing proof evaluation, and build ledger previews through the existing ledger builder. v0.99 packages v0.94 through v0.98 surfaces behind explicit step modes, reads compact JSON, and emits deterministic JSON command output. These surfaces return compact
metadata, byte counts, selected-read metadata, selected-read hash metadata, hash metadata, candidate metadata, feedback metadata, dry-run metadata, approval-gate metadata, shadow binding metadata, shadow ledger binding metadata, sidecar shadow binding artifact metadata, guarded loop entry metadata, guarded project-development public command output, runtime admission envelope metadata, agent work packet metadata, prompt projection metadata, agent result intake metadata, post-work reconciliation metadata, admission set metadata, admitted pointer metadata, controlled proof re-evaluation preview metadata, self-development workflow command metadata, and public command output metadata only. guarded project-development loop entry metadata is not proof evidence. guarded project-development public command output is not proof evidence. runtime admission envelope metadata is not proof evidence. agent work packet metadata, prompt text, agent result intake metadata, post-work reconciliation metadata, admission set metadata, admitted pointer metadata, controlled proof re-evaluation preview metadata, self-development workflow command metadata, public command output metadata, observed metadata, and agent output are not proof evidence. They do
not perform bulk file reading or non-whitelisted file reading, execute commands, execute agents, bind proof evidence, patch ledger, write proof artifacts, close obligations by adapter or command logic, validate real diff content, invoke Continuous
Integration, read Continuous Integration logs, validate Continuous Integration output, or finalize completion.

v0.100 is v1 hardening and dogfood release for the existing v0.99 command surface. It adds chained dogfood coverage for `prepare_agent_work`, `intake_agent_result`, `admit_evidence`, blocked `reevaluate_proof`, and helper-injected `reevaluate_proof`, plus documentation locks for the v1 workflow and limits. It is not a new proof layer, not a new command mode, and not a dependency change.

v1.0-rc1 is product hardening for the existing self-development workflow. It adds `docs/releases/v1.md`, `examples/self-development-v1/`, `docs/dogfood/v1-self-development-demo.md`, and focused release-surface doc tests. v1.0-rc2 adds explicit safe local proof preview input for `reevaluate_proof` while keeping the same four command modes, package scripts, proof runtime semantics, and proof truth surfaces. v1.0-internal adds `docs/releases/v1-internal.md`, `docs/compatibility/project-development/internal-self-development-v1.md`, `docs/dogfood/runs/2026-07-08-v1-internal-first-run.md`, and a focused internal release doc test as release closure for single-maintainer internal use. v1.0-internal records the internal release marker, recurring runbook, and first dogfood run gate.

The established terminal-first proof sidecar and agent supervisor line is documented at `docs/architecture/normproof-v2-plan/` and locked by `test/docs/v2-planning-docs.test.ts` and `test/docs/internal-supervisor.test.ts`. The future stable entry is `np attach <agent-cli>`; the current internal manifest-driven entry is `src/adapters/cli-supervisor/cli.ts`. `src/adapters/cli-supervisor/internal-attach` owns manifest preflight and session startup, `session-lifecycle` owns exclusive leases, durable restoration, and controlled child shutdown, and `verification-control` owns adapter-only numeric aliases. `src/runtime/agent-task` owns task packet construction and task record storage; checkpoint, verification, gate, repair, and delivery runtime modules own their validated process records and delivery decisions. The implemented terminal supervisor supports status, explicit task and repair packet delivery, checkpoint, allowlisted verification capture, gate evaluation, repair packet storage, and exit. Its hardening includes physical path containment, exact manifest binding, ordinary run-directory validation, exclusive run ownership, deterministic record ordering, reattach restoration, pre-write validation, gate-time workspace freshness, controlled storage failures, a hard byte ceiling, verification pointer integrity, and fail-closed cross-record binding. `verdict.json` and `ledger.json` remain proof-owned truth artifacts. Task records, session state, leases, checkpoints, observations, verification results, gate results, repair packets, delivery attempts and results, hashes, and meta files are process records, not proof evidence or proof truth, and the supervisor does not write proof artifacts. Canonical JSON remains packet truth; deterministic projections are child-facing text and delivery records prove only child-input write outcomes. Controlled packet delivery is closed: every send confirms durable lease ownership including host match; delivery history is rebound to canonical packets; ownership cleanup waits for active control settlement; unknown writes quarantine the current child to status and exit only; the stdin observer remains active until final child settlement; and late stream errors cannot crash the supervisor or rewrite settled outcomes. The settlement interval is finite and validated, committed tests lock no-write-after-release behavior, and projection fixtures bind through real canonical storage. Unknown is not sent, failed, acknowledgement, execution, or proof. Packets are not sent automatically and are not automatically executed; repair packet constraints permit explicit delivery but prohibit automatic execution; stale or superseded repair packets fail closed. Repair result intake, single reconciliation, automatic repair, completion-claim handling, evidence admission, self-directed execution, proof preview, and final proof remain unimplemented. Delivery sessions are recorded at `docs/dogfood/runs/2026-07-11-controlled-packet-delivery.md` and `docs/dogfood/runs/2026-07-11-delivery-lifecycle-settlement.md`; they are not an external release or final proof.

Internal supervisor lifecycle hardening is complete. Read-only manifest preflight precedes exclusive ownership, and the lease is acquired before task or other run mutations. Lease creation is complete-before-visible and records the child process id after spawn. Confirmed child settlement is required before ownership cleanup; `termination_unconfirmed` retains ownership and fails, while ownership cleanup failure becomes the final failed session. Safe manual recovery requires positive absence checks for both owner and child. Explicit task and repair packet delivery is implemented for the internal line-oriented supervisor. Process-tree ownership remains limited to the direct child, and authoritative children must not leave detached workspace-mutating descendants. Full terminal control remains unsupported. The next capability direction is repair result intake and post-work reconciliation. Session state, leases, delivery records, child output, and cleanup results remain process records, not proof evidence or proof truth.

metadata cannot validate real diff, execute command, validate command output, invoke Continuous
Integration, read Continuous Integration logs, or validate Continuous Integration output. metadata cannot write ledger, close obligations, or finalize completion. verdict.json and ledger.json stay the proof truth surfaces.
report.md, run-trace.jsonl, context-bundle.json, norm-review-result.json,
feedback-to-norm-proposal.json, and sidecar-result.json stay non-truth projection, diagnostic,
audit, advisory, or command-envelope artifacts.

v0.95 keeps JSON packet is truth and prompt text is deterministic projection only. v0.96 Agent Result Intake plus Post-work Observation Reconciliation consumes v0.95 packet and prompt projection metadata plus structured agent result metadata and post-work observed metadata. Agent result is a claim until reconciled with observed metadata; prompt hash, changed paths, evidence return ids, and verification claims must align with packet fields. Missing post-work observation keeps the reconciliation out of later admission readiness. v0.96 is not proof evidence binding, ledger writing, obligation
closure, command execution, agent execution, evidence admission, real command output validation, real diff validation, real Continuous
Integration invocation, real Continuous Integration log reading, real Continuous Integration output validation, or a production active runtime loop. v0.97 uses v0.96 `proofAdmissionReady` only as a gate and emits admitted evidence pointer metadata from reconciled post-work selected-read accepted items. v0.97 is not proof evidence binding, RunInputs mutation, ledger writing, obligation closure, proof re-evaluation, command execution, agent execution, real command output validation, real diff validation, real Continuous Integration invocation, real Continuous Integration log reading, real Continuous Integration output validation, or a production active runtime loop. v0.98 consumes v0.97 admitted pointer metadata to create a controlled RunInputs augmentation preview without mutating baseline RunInputs. v0.98 verdict previews come from existing proof evaluation, and v0.98 ledger previews come from the existing ledger builder. v0.98 is not ledger patching, verdict.json writing, ledger.json writing, proof artifact writing, adapter obligation closure, command execution, agent execution, real command output validation, real diff validation, real Continuous Integration invocation, real Continuous Integration log reading, real Continuous Integration output validation, or a production active runtime loop. v0.99 packages v0.94 through v0.98 surfaces behind explicit `prepare_agent_work`, `intake_agent_result`, `admit_evidence`, and `reevaluate_proof` step modes. v0.99 reads one compact JSON input and emits deterministic JSON command output. v0.99 does not add proof logic, execute an agent, execute commands, write proof artifacts, patch ledger, close obligations by command logic, mutate baseline RunInputs, validate command output, validate real diffs, invoke Continuous Integration, or start a production active runtime loop. v1.0-rc2 local preview input reads only listed safe evidence files through the existing proof runtime reader interface. selected-read metadata, selected-read hash metadata, candidate metadata, feedback metadata, dry-run metadata, approval-gate metadata, shadow binding metadata, shadow ledger binding metadata, sidecar shadow binding artifact metadata, guarded loop entry metadata, guarded project-development public command output, runtime admission envelope metadata, agent work packet metadata, prompt projection metadata, agent result intake metadata, post-work reconciliation metadata, admission set metadata, admitted pointer metadata, controlled proof re-evaluation preview metadata, self-development workflow command metadata, public command output metadata, observed metadata, and hashes are not proof evidence.

Architecture Cleanup Stage 1 starts project-development feedback contract architecture cleanup. It
adds `docs/compatibility/project-development/project-development-feedback-module-map.md`, adds the domain barrel
`src/contracts/proof/project-development-feedback/index.ts`, and keeps the old v0.85, v0.92, and
v0.93 contract `index.ts` paths as compatibility barrels. This cleanup preserves public exports,
JSON shapes, validator behavior, parser behavior, builder behavior, audit behavior, package scripts,
artifact names, proof semantics, and benchmark meaning.
Architecture Cleanup Stage 2 extracts the v0.85, v0.92, and v0.93 internal contract responsibilities
into their split `types.ts`, `constants.ts`, `parsers.ts`, `builders.ts`, `audits.ts`, and `validators.ts`
files while preserving the same public barrels, JSON shapes, behavior, proof truth, and benchmark meaning.
Architecture Cleanup Stage 3 starts project-development feedback adapter orchestrator cleanup for
the v0.86 feedback loop adapter and v0.92 guarded loop entry adapter. It splits input,
observed-metadata, stages, repairs, blocked-reasons, and result assembly into internal files while
preserving the same public adapter entries, output shapes, single-observation behavior, proof truth,
and benchmark meaning.
The project-development feedback contract root has one explicit Stage 1 flat-count exception for
the domain barrel while later bounded-area grouping is still pending.

## File Naming And Split Rules

- New source and test files must be necessary, short, lowercase kebab-case, and domain-neutral.
- Public artifact names keep their existing names even when internal source names are shortened.
- The preferred maximum flat count is 8 top-level files per source or test directory after that
  directory's planned cleanup version.
- A directory should split when it exceeds the preferred flat count, mixes stable domains, or causes
  unrelated files to change together.
- Splits must follow stable domain ownership, not temporary implementation mechanics.
- Cleanup must not change runtime semantics, proof semantics, artifact semantics, benchmark totals,
  or generated artifact meaning.
- Tests should mirror stable source structure after source grouping has settled.
- No source flat exception remains after v0.36.4. Any future source flat exception must be
  explicitly justified here and protected by structure guard tests.
- Future work must not re-flatten contracts, engine, adapter, or test groups.
- Future feature files must enter the correct stable group instead of a grouped root.
- New top-level `src` or `test` directories are forbidden in v0.36.0 unless `STRUCTURE.md` and the
  structure guard tests are updated in the same change with an explicit ownership reason.

## Cleanup Order

1. `v0.36.0`: document structure rules, record current flat areas, and add lightweight guards.
2. `v0.36.1`: completed contracts grouping by stable domain without changing contract shapes or public JSON.
3. `v0.36.2`: completed engine grouping by stable responsibility without changing outputs; `src/engine` root contains only the stable entry file.
4. `v0.36.3`: completed runtime, adapters, and core boundary cleanup while preserving ownership and proof truth.
5. `v0.36.4`: completed pi-shadow adapter grouping, engine test grouping, benchmark runner and assertion grouping, proof input compatibility lock, and final structure lock.

## v0.66 Controlled Scaffold Structure Cleanup

v0.66 controlled scaffold structure cleanup is complete.

The v0.60 through v0.65 controlled scaffold chain is:

- v0.60 controlled active integration scaffold.
- v0.61 controlled scaffold intake.
- v0.62 controlled scaffold runtime run.
- v0.63 controlled scaffold host resume projection.
- v0.64 controlled scaffold dry run packet.
- v0.65 controlled scaffold review summary.

Final controlled scaffold structure target:

- contracts own stable DTO shapes and version constants.
- policy owns resume projection decisions only.
- runtime owns in-memory orchestration only.
- adapters own host-facing packaging only.
- fixtures are thin data builders only.

Completed v0.66 cleanup order:

1. `v0.66.0 structure inventory and boundary plan`: completed structure inventory and boundary planning without moving implementation code.
2. `v0.66.1 contract shape extraction`: completed contract shape extraction for stable DTO shapes and version constants.
3. `v0.66.2 adapter import boundary cleanup`: completed controlled scaffold adapter import boundary cleanup.
4. `v0.66.3 runtime adapter exception removal`: completed controlled scaffold runtime adapter exception removal.
5. `v0.66.4 controlled scaffold test fixture consolidation`: completed controlled scaffold test fixture consolidation.
6. `v0.66.5 final structure lock`: completed the final structure lock with boundary tests.

runtime no longer imports adapters after v0.66.3.
behavior, public artifact names, benchmark totals, and proof-surface exclusions remain preserved.
software benchmark totals stay 6/2/3/1.
cross-domain benchmark totals stay 23/4/18/1.

## Current Structure Inventory

| Area | Current issue | Cleanup risk | Planned version | Allowed cleanup type | Forbidden cleanup type |
| --- | --- | --- | --- | --- | --- |
| `src/contracts` | v0.36.1 groups contract files into `base`, `proof`, `artifacts`, `sidecar`, `evaluation`, and `advisory`; root contains only the stable public barrel. | Later import cleanup can accidentally alter JSON shapes, validators, artifact names, or compatibility defaults. | `v0.36.1 complete` | Keep grouped ownership stable, keep explicit barrel exports, and preserve validators byte-for-byte unless a test-backed contract change is approved later. | Re-flattening contracts, adding duplicate public contract owners, changing sidecar input or result contracts, RunInputs, artifact names, validation semantics, context bundle proof behavior, or public JSON shapes. |
| `src/engine` | v0.36.2 groups engine files into `task`, `gates`, `artifacts`, `proof`, `audit`, `evaluation`, and `advisory`; v0.36.3 splits proof closure modules under `src/engine/proof/closures`; root contains only the stable entry file. | Later import cleanup can accidentally blur proof semantics, closure semantics, generated artifact semantics, or benchmark metrics. | `v0.36.2 complete`, `v0.36.3 proof exception resolved` | Keep grouped ownership stable, keep explicit exports, and preserve engine outputs unless a test-backed contract change is approved later. | Re-flattening engine files, changing closure rules, Gate Engine status semantics, Task IR semantics, Artifact Requirement Compiler semantics, NormReviewResult behavior, Audit Replay behavior, Benchmark Metrics behavior, Feedback-to-Norm Proposal behavior, or benchmark totals. |
| `src/core` | v0.36.3 keeps core host-agnostic by removing manifest, policy, and grouped engine-internal imports from core; proof input shapes consumed by core live under `src/core/proof`. | Future convenience imports can couple proof mechanics to host configuration, policy output, or engine file layout. | `v0.36.3 complete` | Keep core limited to proof state, evidence binding, proof gaps, ledgers, verdict derivation, summaries, contracts, and utilities. | Importing runtime, adapters, benchmark code, manifest, policy, or grouped engine internals; adding sidecar path knowledge or CLI behavior to core. |
| `src/runtime` | v0.36.3 keeps runtime as orchestration that composes contracts, core, engine, manifest, policy, and utilities. | Runtime can become a dumping area for adapter file policy or artifact-specific builders. | `v0.36.3 complete` | Keep runtime focused on run flow, artifact writing through caller-provided writers, report composition, and contract validation. | Importing adapters, owning CLI behavior, deciding host-specific file policy, or replacing engine and contract builders. |
| `src/adapters` | v0.36.4 groups pi-shadow into `cli`, `capture`, `check`, `fixtures`, and `validation`; virtual-host check execution uses the stable runtime flow. | Adapters can bypass runtime and accidentally decide proof truth or close obligations directly. | `v0.36.4 complete` | Keep filesystem access, command execution, run-directory layout, host normalization, and CLI glue in adapters. | Computing verdict semantics directly, closing obligations, or bypassing stable runtime orchestration to call proof internals when runtime owns the flow. |
| `test/engine` | v0.36.4 groups engine tests into `advisory`, `artifacts`, `audit`, `evaluation`, `gates`, `proof`, and `task`. | Test movement can hide weakened coverage or make domain proof regressions harder to find. | `v0.36.4 complete` | Keep test groups mirrored to stable `src/engine` ownership and keep proof input compatibility covered. | Deleting, weakening, or narrowing proof behavior tests; changing fixtures to force passing verdicts; changing generated artifact meaning. |
| `test/runtime` | Runtime tests remain flat because current sidecar, check-run, context bundle, and CLI tests are few and cohesive. | Runtime test grouping can accidentally normalize artifact path changes or proof-source changes. | `v0.36.4 complete` | Keep current files unless a future split reduces churn and mirrors a stable runtime group. | Renaming public artifacts, treating reports or context bundles as proof sources, changing verdict, ledger, proof gap, or trace behavior. |
| `test/benchmark` | v0.36.4 separates `runners`, `assertions`, `cases`, and generated output paths while preserving public benchmark summaries and reports. | Benchmark cleanup can change totals, generated output meaning, or assertion scope while looking like layout work. | `v0.36.4 complete` | Keep runner code under `runners`, benchmark tests under `assertions`, case fixtures under `cases`, and generated outputs at the locked public paths. | Changing benchmark verdict totals, generated artifact meaning, benchmark assertions, sidecar contract expectations, or generated output names. |

## Final Ownership Lock

Final `src` ownership:

- `src/contracts`: shared contracts, artifact path constants, validators, and DTO shape checks.
- `src/core`: host-agnostic proof state, evidence binding, proof gaps, ledgers, verdict aggregation, and summaries.
- `src/engine`: obligation evaluation, norm execution, gates, Task IR, artifact requirement compilation, review, audit, benchmark metrics, and advisory proposal builders.
- `src/runtime`: orchestration across contracts, core, engine, manifest, policy, and utilities.
- `src/adapters`: filesystem, CLI, host, and external-state glue, with pi-shadow grouped by CLI, capture, check, fixture, and validation responsibility.
- `src/manifest`: task manifest and profile loading.
- `src/policy`: enforcement and repair policy decisions.
- `src/legacy`: compatibility only.
- `src/utils`: narrow helpers with no product semantics.

Final `test` ownership:

- `test/contracts`: contract and artifact path regression coverage.
- `test/core`: proof state, evidence, ledgers, summaries, and architecture-boundary coverage.
- `test/engine`: advisory, artifact, audit, evaluation, gate, proof, and task coverage mirroring `src/engine`.
- `test/runtime`: runtime orchestration, sidecar, context bundle, report, and artifact write coverage.
- `test/adapters`: adapter and host glue coverage.
- `test/policy`: enforcement and repair policy coverage.
- `test/manifest`: manifest, profile, and fixture regeneration coverage.
- `test/benchmark`: runner, assertion, case, and generated-output coverage.
- `test/fixtures`: tracked fixture baselines.
- `test/legacy` and `test/utils`: compatibility and helper coverage.

## v0.36 Cleanup Boundaries

### v0.36.1 Contracts Grouping

Completion state: `src/contracts` is grouped into stable responsibility directories:

- `base`: primitive contract types, compact text, schema validation, DTO helpers, evidence helpers, and host-neutral interface validators.
- `proof`: claim map, citation map, gate, Task IR, and artifact requirement contracts.
- `artifacts`: artifact validation, context bundle, NormReviewResult, trace, and Trace Store contracts.
- `sidecar`: sidecar input, output, and artifact path contracts.
- `evaluation`: benchmark metrics contracts.
- `advisory`: Feedback-to-Norm Proposal contracts.
- `norm-sources`: Norm Source Pack contracts (Source Card, Norm Atom, source-to-gate map, source authority S0-S4).

May change:

- Maintain contract grouping by stable domain.
- Keep exports explicit and easy to audit.
- Move tests only as needed to mirror stable contract groups.

Must not change:

- Contract shapes.
- Validators or validation errors.
- Public artifact JSON.
- RunInputs.
- Sidecar input contract.
- Sidecar result contract.
- Context bundle proof behavior.

### v0.36.2 Engine Grouping

Completion state: `src/engine` is grouped by stable responsibility:

- `task`: Task IR builder and directly related task-shaping logic.
- `gates`: Gate Engine and gate evaluation logic.
- `artifacts`: Artifact Requirement Compiler and NormReviewResult builder.
- `proof`: norm engine, compiled obligations, and closure logic.
- `audit`: Audit Replay.
- `evaluation`: Benchmark Metrics builder.
- `advisory`: Feedback-to-Norm Proposal builder.

Engine root contains only the stable `index.ts` entry file.
Proof closure modules live under `src/engine/proof/closures`, resolving the previous proof flat exception.
v0.36.1 contracts grouping remains complete.
v0.36.3 runtime, adapters, and core boundary cleanup is complete.
v0.36.4 final structure lock is complete.

May change:

- Maintain grouped builders, engines, closures, review, replay, metrics, and proposal code by responsibility.
- Keep import paths and exports explicit.
- Move engine tests only when the source grouping is stable enough to mirror.

Must not change:

- Engine outputs.
- Proof semantics.
- Artifact semantics.
- Closure rule semantics.
- Gate Engine status semantics.
- Task IR semantics.
- Artifact Requirement Compiler semantics.
- NormReviewResult behavior.
- Trace Store behavior.
- Audit Replay behavior.
- Benchmark Metrics behavior.
- Feedback-to-Norm Proposal behavior.

### v0.36.3 Runtime, Adapters, And Core Boundary Cleanup

Completion state:

- Runtime role is orchestration across contracts, core, engine, manifest, policy, and utilities.
- Adapters role is external entry, file handling, command handling, CLI handling, and host glue.
- Core role is host-agnostic proof state and proof mechanics.
- Core no longer imports manifest, policy, benchmark code, or grouped engine internals.
- The virtual-host adapter delegates check execution to the stable runtime flow instead of proof internals.
- The `src/engine/proof` flat exception is resolved by moving closure modules under `src/engine/proof/closures`.
- v0.36.1 contracts grouping remains complete.
- v0.36.2 engine grouping remains complete.
- v0.36.4 final structure lock is complete.

May change:

- Clarify boundaries between runtime orchestration, adapter glue, and core proof logic.
- Keep runtime as run orchestration.
- Keep adapters as external entry, filesystem, host, and CLI glue.
- Add small boundary tests when a boundary is made clearer.

Must not change:

- Core dependencies on runtime, adapters, or benchmark code.
- Adapter responsibility: adapters must not decide proof truth.
- Verdict semantics.
- Ledger semantics.
- Proof gap semantics.
- Evidence registry semantics.
- Evidence binding semantics.
- Trace Store behavior.
- Generated artifact meaning.

### v0.36.4 Tests, Benchmark, Exports, Names, And Final Structure Lock

May change:

- Make tests mirror stable source structure.
- Split benchmark runner, cases, generated outputs, and assertions into distinct responsibilities.
- Limit exports to explicit stable surfaces.
- Shorten internal source names only when directory context preserves meaning.
- Lock the final structure with guard tests.

Must not change:

- Public artifact filenames.
- Benchmark totals.
- Generated benchmark output meaning.
- Norm pack semantics.
- Proof truth.
- Artifact truth.
- Existing regression coverage.

## Forbidden Semantic Changes

v0.36 cleanup must not change:

- RunInputs.
- Sidecar input contract.
- Sidecar result contract.
- Verdict semantics.
- Proof ledger semantics.
- Proof gap semantics.
- Closure rule semantics.
- Evidence registry semantics.
- Evidence binding semantics.
- Norm pack semantics.
- Gate Engine status semantics.
- Task IR semantics.
- Artifact Requirement Compiler semantics.
- Context bundle proof behavior.
- NormReviewResult behavior.
- Trace Store behavior.
- Audit Replay behavior.
- Benchmark Metrics behavior.
- Feedback-to-Norm Proposal behavior.
- Benchmark verdict totals.
- Generated artifact meaning.
