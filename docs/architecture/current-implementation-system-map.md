# Current Implementation System Map

This document maps the current implementation. It is not a feature version, does not assign a new version number, and does not authorize behavior changes. It records what exists now, where each part is owned, and which nearby ideas are explicitly not implemented.

Current behavior is sourced from `README.md`, `STRUCTURE.md`, `GOAL.md`, current contracts, runtime
code, adapters, norm packs, norm sources, fixtures, and focused tests. The project-development
capability map at `docs/architecture/project-development-feedback-capability-map.md` is retained
as a compatibility documentation-lock surface; it does not define a second current architecture.
The compatibility module map and v1 runbook are navigated from `docs/compatibility/`.

Status vocabulary used below:

- `proof-runtime`: current runtime or engine behavior that contributes to terminal proof truth.
- `adapter`: external-state or file-system-facing integration layer that gathers inputs or writes artifacts without deciding terminal proof truth.
- `contract-level`: DTO shape, version constant, parser, validator, or barrel export behavior.
- `adapter-level`: implemented adapter behavior that observes a narrow external state boundary without expanding proof evidence binding.
- `metadata-only`: compact metadata that is useful for review or planning but has no proof-runtime effect.
- `test-harness`: deterministic test helper or replay harness, not production active execution.
- `source-pack`: source cards, norm atoms, and source-to-gate maps.
- `proposal-only`: candidate alignment or future pack design that does not change current behavior.
- `policy`: enforcement, repair, or resume projection decision layer that does not own external state.
- `documentation-lock`: documented structure or capability boundary guarded by tests.
- `not-implemented`: named capability that does not exist in the current implementation.

## Project Identity

NormProof is a Norm Engineering Runtime. The current public implementation is a detachable sidecar proof kernel plus review benchmarks. It evaluates whether a host completion claim is proven by explicit evidence; it does not perform the host task.

The central rule is: host claim is not proof. A final answer can show that the host answered, but blocking obligations cannot be satisfied by host final answer alone when deterministic or task-source evidence is required.

Primary current layers:

| Layer | Current role | Level |
| --- | --- | --- |
| `src/contracts` | Shared DTO contracts, artifact path constants, validators, and public exports. | contract-level |
| `src/core` | Host-agnostic evidence registry, evidence binding, proof gaps, ledgers, verdict aggregation, and summaries. | proof-runtime |
| `src/engine` | Norm execution, gate evaluation, Task IR, artifact requirement compilation, review result builders, audit replay, benchmark metrics, and advisory proposal builders. | proof-runtime |
| `src/runtime` | Orchestration for check runs, sidecar runs, context bundles, reports, and controlled scaffold in-memory runtime projection. | proof-runtime or metadata-only by module |
| `src/adapters` | CLI, filesystem, run-directory, capture, validation, virtual host, and project-development metadata packaging glue. | proof-runtime for sidecar adapter paths; metadata-only for project-development packaging |
| `src/policy` | Enforcement, repair policy decisions, and controlled scaffold resume projection. | proof-runtime for enforcement policy; metadata-only for controlled scaffold resume |
| `norm-packs` | Executable domain norm profiles used by the proof engine. | proof-runtime |
| `norm-sources` | Source-card packs and proposal metadata. | source-pack or proposal-only |
| `test` | Executable contracts, regression protection, benchmark assertions, and fixture baselines. | test-harness |

## Proof Truth Surfaces

The current proof truth surfaces are `verdict.json` and `ledger.json`.

- `verdict.json` is the terminal machine verdict.
- `ledger.json` is the proof accounting artifact, with evidence registry, evidence bindings, proof gaps, obligation accounting, derivation, and schema contract validation.
- `report.md` is a human projection of the verdict and ledger.
- `run-trace.jsonl` is bounded diagnostics.
- `context-bundle.json` is compact downstream context; it is not a proof source.
- `norm-review-result.json` is an audit artifact; it may contain Gate Run Record, Task Workspace, and Context Selection metadata, but it is not proof evidence.
- `feedback-to-norm-proposal.json` is advisory output and does not mutate norm packs or close obligations.
- `sidecar-result.json` is the sidecar command result envelope, not proof evidence.

`src/core/proof-ledger.ts`, `src/core/evidence-registry.ts`, `src/core/evidence-binding.ts`, `src/core/proof-gaps.ts`, and `src/core/verdict-aggregator.ts` own the proof accounting mechanics. `src/contracts/artifacts/artifact-contracts.ts` validates public artifact shapes and locked artifact names.

project-development feedback metadata is not proof evidence. selected-read metadata is not proof evidence. selected-read hash metadata is not proof evidence. candidate metadata is not proof evidence. feedback metadata is not proof evidence. dry-run metadata is not proof evidence. approval-gate metadata is not proof evidence. shadow binding metadata is not proof evidence. shadow ledger binding metadata is not proof evidence. sidecar shadow binding artifact metadata is not proof evidence. guarded loop entry metadata is not proof evidence. guarded command entry output is not proof evidence. admission set metadata is not proof evidence. admitted pointer metadata is not proof evidence. controlled proof re-evaluation preview metadata is not proof evidence. self-development workflow command metadata is not proof evidence. public command output metadata is not proof evidence. hash metadata is not proof evidence. controlled scaffold metadata is not proof evidence. source-pack metadata is not proof evidence. alignment metadata is not proof evidence. context budget metadata is not proof evidence. dogfood v2 metadata is not proof evidence. bridge plan metadata is not proof evidence. pointer descriptor metadata is not proof evidence. metadata verifier output is not proof evidence. context bundle metadata is not proof evidence. norm-review-result metadata is not proof evidence. feedback-to-norm-proposal metadata is not proof evidence. sidecar-result metadata is not proof evidence. metadata verifier cannot finalize completion.

## Core Sidecar Proof Kernel

The core sidecar proof kernel is `proof-runtime`.

Main current files:

- `src/runtime/check-run.ts`
- `src/runtime/sidecar-check-run.ts`
- `src/engine/proof/norm-engine.ts`
- `src/engine/proof/compiled-obligations.ts`
- `src/engine/proof/closures/*`
- `src/core/proof-ledger.ts`
- `src/core/evidence-binding.ts`
- `src/core/evidence-registry.ts`
- `src/core/proof-gaps.ts`
- `src/core/open-obligations-summary.ts`

The runtime composes manifests, norm profile loading, compiled obligations, proof closure rules, enforcement, ledger construction, open obligation summary, report generation, validation metadata, and compact context bundle generation. Proof closure rules bind evidence pointers and loaded evidence content only when a proof rule needs content. Failed content reads remain explicit failure states or proof gaps.

The current proof kernel also protects evidence authority boundaries. Host final answer evidence may be recorded, but the proof engine does not accept it as a replacement for deterministic evidence when the compiled obligation requires stronger authority.

## Run Input And Sidecar Boundaries

`RunInputs` lives in `src/contracts/base/types.ts`.

RunInputs remains frozen to runId, taskText, taskAllowsMutation, and evidences.

The public sidecar input contract in `src/contracts/sidecar/sidecar-contracts.ts` is broader than `RunInputs` because it includes host-neutral command input fields such as task manifest metadata, run metadata, enforcement mode, mutation allowance, completion claim status, and generation time. It still does not accept raw evidence text, report body, command output, final answer body, or adapter-local state as proof input.

The sidecar output includes:

- `verdict`
- `ledger`
- `enforcement`
- `openObligationsSummary`
- `artifactPaths`
- `validationMetadata`
- `contextCostTelemetry`
- `hostClaim`
- `errors`

Stable public artifact paths remain:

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

## Task Manifest Workflow

The task manifest workflow is current adapter-owned input behavior plus proof-runtime consumption.

Owning files:

- `src/manifest/task-manifest.ts`
- `src/adapters/pi-shadow/cli/init-run.ts`
- `src/runtime/check-run.ts`
- `src/contracts/artifacts/artifact-contracts.ts`
- `test/manifest/task-manifest.test.ts`

The `task.json manifest workflow` keeps run configuration in the run directory instead of relying only on flags. The manifest records task id, mode, goal, workspace, mutation allowance, verification commands, path constraints, and enforcement mode. Manifest parsing is contract-like input validation; it does not decide terminal proof truth.

The `manifest-based run initialization` path is `npm run run:init`. It creates a run directory with task text, `task.json`, and run metadata. The runtime later reads that manifest as A1-style run configuration, compiles obligations from the selected norm profile, and still derives proof from evidence pointers, verdict, and ledger.

Current supported workflow shapes include:

- `no-mutation workflow`: mutation is disallowed; changed-file evidence is used to prove no new file mutation when required.
- `controlled mutation workflow`: mutation is allowed by manifest or flag, but changed files, diff, verification command, and verification exit-code evidence remain required for proof.
- `legacy workflow support`: older run directories without a full manifest can still be checked through compatibility paths and flags, but this does not expand `RunInputs`.

## Command Line And File-run Workflow

The command line workflow is adapter-owned. It is current product behavior, but adapters do not decide terminal truth.

Current package scripts name the public command surfaces:

- `npm run run:init`
- `npm run capture:before`
- `npm run capture:after`
- `npm run verify`
- `npm run verify:manifest`
- `npm run dev`
- `npm run sidecar:run`
- `npm run repair:plan`
- `npm run validate:artifacts`
- `npm run summary:open`

The `file-run workflow` has two current paths:

- `pi-shadow` run-directory workflow: initialize a run directory, capture before state, let the host or human perform work, capture after state, capture verification, then run check.
- sidecar file command path: pass a sidecar input JSON file and output directory to the host-neutral sidecar-file adapter.

`process exit code is not proof verdict`. Exit code `0` means the command ran and produced a valid sidecar proof result, including `proven`, `not_proven`, or `failed`. Exit code `1` means invalid input, invalid contract shape, missing/unreadable input, output write failure, or unexpected runtime error. Exit code `2` means blocking enforcement explicitly blocked. `verdict.json` and `ledger.json` remain proof truth.

## Capture And Verification Adapters

Capture and verification adapters are adapter-owned input and output behavior for the current sidecar proof path.

Owning files:

- `src/adapters/pi-shadow/capture/capture.ts`
- `src/adapters/pi-shadow/capture/verification-capture.ts`
- `src/adapters/pi-shadow/cli/verify.ts`
- `src/adapters/pi-shadow/cli/verify-manifest.ts`
- `src/adapters/pi-shadow/check/check-run.ts`

The `before capture` path records starting git state and changed-file related evidence. The `after capture` path records ending git state and changed-file/diff related evidence. These adapters gather deterministic evidence pointers and files for later proof evaluation, but they do not close obligations.

The `verification capture` path records verification command, command text, exit code, output, and verification run metadata as evidence files. Current proof rules may inspect command and exit-code evidence, while raw command output remains bounded evidence content and must not be copied into compact sidecar result or context bundle output.

The `check run` path reads run-directory inputs, builds evidence pointers with presence, byte size, content-loaded flags, and read errors, calls runtime check flow, and writes public artifacts. It delegates proof semantics to runtime, core, engine, policy, and contract validators.

## Sidecar File Command Path

The sidecar file command path is host-neutral adapter behavior.

Owning files:

- `src/adapters/sidecar-file/cli.ts`
- `src/contracts/sidecar/sidecar-contracts.ts`
- `src/contracts/sidecar/sidecar-result-contracts.ts`
- `src/runtime/sidecar-check-run.ts`
- `test/runtime/sidecar-cli.test.ts`

The command reads a sidecar input JSON file, validates the sidecar contract, resolves evidence pointers relative to the input file directory, runs `runSidecarCheck`, validates output, and writes artifacts to the requested output directory.

`sidecar input validation` rejects unknown or invalid fields before runtime execution. `sidecar output validation` checks verdict, ledger, enforcement, open obligations, artifact paths, validation metadata, telemetry, host claim accounting, and errors.

Evidence paths are containment checked. `evidence pointer containment` means a sidecar evidence path must resolve under the input file directory. `denied path behavior` preserves denial as an evidence read failure or proof gap; it is not converted to empty content.

`lazy evidence content loading` remains scoped to proof rules. Evidence pointers carry metadata first. Content is loaded only when a closure or validator needs text inspection, and failed reads remain explicit.

## Evidence Authority Model

Evidence authority levels are part of the current contract surface:

| Authority | Meaning in current implementation |
| --- | --- |
| `A0` | Deterministic local, tool, filesystem, verifier, or schema evidence. |
| `A1` | Original task, manifest, trusted run configuration, or strong structured task-source evidence. |
| `A2` | Explicit human approval, policy override, or governance decision. |
| `A3` | Model analysis, summaries, explanations, notes, or repair suggestions. |
| `A4` | Host final answer, host self-claim, or completion narrative. |

`src/core/evidence-binding.ts` ranks authority for binding. `src/engine/gates/gate-engine.ts` also enforces authority-specific gate behavior, including A2 requirements for blocking human review. `test/core/norm-profile.test.ts`, `test/core/proof-ledger.test.ts`, and gate tests protect these boundaries.

Blocking obligations that require deterministic or tool evidence must be backed by `A0` or `A1` evidence unless the profile explicitly defines a different authority. A3 and A4 may explain or summarize, but they do not replace stronger evidence.

## Context Bundle Implementation

The context bundle implementation is compact context behavior, not proof truth.

Owning files:

- `src/contracts/artifacts/context-bundle-contracts.ts`
- `src/runtime/context-bundle.ts`
- `test/runtime/context-bundle.test.ts`
- `test/runtime/sidecar-check-run.test.ts`

The context bundle is generated after verdict, ledger, enforcement, open-obligations summary, report, and trace artifacts exist. It projects terminal status, terminal blocking gaps, open and failed obligation cards, proof gap cards, evidence cards, claim cards, omitted context notes, next action request, and cost telemetry into compact form.

`context bundle blocking-only mode` is the default external bundle mode. It keeps terminal blockers, evidence related to blockers, next action request, and omission notes. `context bundle full-cards mode` remains available when callers need every compact card.

`raw content exclusion in context bundle` is enforced by the contract: raw carrier fields are rejected, compact strings are sanitized and capped, and evidence cards use pointer metadata rather than raw bodies. `context-bundle.json` is not a proof source for terminal verdicts.

## Review Norm Packs

Review norm packs are current proof-runtime declarations plus review-only closure behavior.

Owning files:

- `norm-packs/data-analysis-review-v0/profile.json`
- `norm-packs/data-analysis-review-v0/README.md`
- `norm-packs/paper-writing-review-v0/profile.json`
- `norm-packs/paper-writing-review-v0/README.md`
- `src/engine/proof/closures/data-analysis-review.ts`
- `src/engine/proof/closures/paper-writing-review.ts`
- `test/engine/proof/data-analysis-review.test.ts`
- `test/engine/proof/paper-writing-review.test.ts`

`data-analysis-review-v0 review-only behavior` checks whether data analysis completion claims are backed by explicit evidence pointers and compact review artifacts. It does not perform analysis, calculate new results, generate conclusions, or use model opinion as proof.

`paper-writing-review-v0 review-only behavior` checks explicit evidence pointers and compact metadata for writing review. It does not write papers, perform external literature search, judge scientific truth, judge writing quality, or decide acceptance.

Both review packs use compact metadata and evidence pointers. Raw report bodies, command output, diff content, final-answer bodies, paper bodies, and raw dataset rows must not be copied into compact sidecar result or context bundle outputs.

## Claim And Citation Metadata Contracts

Claim and citation metadata contracts are `contract-level`.

Owning files:

- `src/contracts/proof/claim-map-contracts.ts`
- `src/contracts/proof/citation-map-contracts.ts`
- `test/contracts/claim-map-contracts.test.ts`
- `test/contracts/citation-map-contracts.test.ts`

The `claim map compact contract` currently uses version `1`. It validates compact claims with ids, compact text, claim type, domain, required evidence ids, provided evidence ids, and support status. It rejects raw-content carrier fields and unsupported versions.

The `citation map compact contract` currently uses version `1`. It validates compact citation ids and their claim id links. Citation metadata is useful for review linking, but citation lists alone do not prove claim support.

## Generic Claim Binding Behavior

Generic claim binding behavior is `proof-runtime` support for review packs.

Owning files:

- `src/core/claim-binding.ts`
- `src/core/proof-ledger.ts`
- `src/runtime/context-bundle.ts`
- `test/core/claim-binding.test.ts`

`generic claim binding behavior` maps claim-map required evidence ids to evidence pointers and produces claim binding records and claim-related proof gaps. Claim text is not proof. `supportStatus` is not proof without required evidence ids. Context bundle claim cards and next-action requested claim ids are compact projections of this binding state, not proof evidence.

## Norm Review And Advisory Artifacts

Norm review and advisory artifacts are diagnostics and advisory artifacts, not proof truth.

Owning files:

- `src/engine/artifacts/norm-review-result.ts`
- `src/contracts/artifacts/norm-review-result-contracts.ts`
- `src/engine/advisory/feedback-to-norm-proposal-builder.ts`
- `src/contracts/advisory/feedback-to-norm-proposal-contracts.ts`
- `test/engine/artifacts/norm-review-result.test.ts`
- `test/engine/advisory/feedback-to-norm-proposal.test.ts`

The `norm-review-result audit artifact` records task IR summary, gate summary, artifact requirement summary, proof summary, trace event ids, and optional compact workspace/context selection metadata. It is written as `norm-review-result.json` through sidecar output paths and is not proof evidence.

The `feedback-to-norm-proposal advisory artifact` records candidate norm changes and rejected signals from proof gaps or feedback signals. It requires human approval before any real norm change and does not mutate norm packs.

## Enforcement Repair And Open Obligations

Enforcement, repair, and open obligations are policy and diagnostic projections from proof truth.

Owning files:

- `src/policy/enforcement-policy.ts`
- `src/policy/repair-plan.ts`
- `src/core/open-obligations-summary.ts`
- `src/adapters/pi-shadow/cli/repair-plan.ts`
- `src/adapters/pi-shadow/cli/open-obligations-summary-cli.ts`
- `test/policy/enforcement-policy.test.ts`
- `test/policy/repair-plan.test.ts`
- `test/core/open-obligations-summary.test.ts`

`enforcement result diagnostic output` records source verdict, mode, whether blocking would happen, whether blocking did happen, open blocking obligations, proof gap summary, and exit-code policy. It can affect process exit behavior, but it is not the proof verdict.

`repair request next-action behavior` comes from proof gaps, repair plan generation, and context bundle next action projection. It asks for concrete missing evidence or rerun behavior without treating the repair request as proof.

`open-obligations-summary diagnostic output` records open blocking obligation count, next evidence needed, top proof gaps, repair item summaries, enforcement mode, and artifact paths. It is a diagnostic artifact, not terminal proof truth.

## Context Cost Telemetry And Artifact Validation

Context cost telemetry and artifact validation are deterministic accounting and contract validation output.

Owning files:

- `src/runtime/sidecar-check-run.ts`
- `src/contracts/sidecar/sidecar-contracts.ts`
- `src/contracts/artifacts/artifact-contracts.ts`
- `src/adapters/pi-shadow/validation/validate-artifacts.ts`
- `test/contracts/sidecar-contracts.test.ts`
- `test/contracts/artifact-contracts.test.ts`
- `test/runtime/sidecar-check-run.test.ts`

`context cost telemetry approximate deterministic accounting` is derived from task text bytes, evidence pointer metadata bytes, declared evidence content bytes, proof artifact write sizes, obligation counts, and proof gap counts. It records report, ledger, and context bundle artifact byte fields. Telemetry does not read raw evidence content and does not change the terminal verdict.

`artifact validation metadata contract validation output` records validation results for public artifacts such as ledger, enforcement, open obligations, repair plan, task manifest, and verification runs. Validation metadata is a contract-health record. It does not replace verdict or ledger truth.

## Host Feedback Loop Implementation

The host feedback loop is currently `contract-level`, `metadata-only`, and `test-harness`, not a production active runtime loop.

`src/contracts/proof/host-feedback-contracts.ts` owns:

- `HostStepRequest`
- `GateFeedbackPacket`
- `GateFeedbackItem`
- `RepairInstruction`
- `LoopStateSnapshot`
- `HostResumePolicy`

The contract validates compact identifiers, timestamps, statuses, evidence summaries, repair instructions, loop state, and resume policy. It rejects unknown fields and raw-content sentinels. Its output is a host-facing control signal, not terminal proof truth.

Current test coverage:

- `test/contracts/host-feedback-contracts.test.ts`
- `test/contracts/project-development-feedback-packet-fixture.test.ts`
- `test/contracts/project-development-feedback-packet-builder.test.ts`
- `test/contracts/project-development-feedback-exchange-harness.test.ts`
- `test/contracts/project-development-feedback-loop-harness.test.ts`

## Project-development Feedback Profile

`ProjectDevelopmentFeedbackProfile` is `contract-level` metadata.

Owning files:

- `src/contracts/proof/project-development-feedback-profile-contracts.ts`
- `norm-packs/project-development-v0/feedback-profile.json`
- `test/contracts/project-development-feedback-profile.test.ts`

Current profile facts:

- `profileId`: `project-development-feedback-v0`
- `profileVersion`: `0.45`
- `status`: `profile_only`
- `hostFeedbackContractVersion`: `0.44.1`
- `noRuntimeProofBehavior`: `true`
- `currentBenchmarkTotalsUnchanged`: `true`

The profile declares compact project-development obligations, compact evidence requirements, and feedback templates. Every current obligation has `currentEnforcement` set to `none`. Every evidence requirement is compact-only and has `rawContentAllowed: false`.

The profile does not add active project-development enforcement, does not write ledger evidence, and does not change sidecar proof behavior.

## Packet Builder

`ProjectDevelopmentFeedbackPacketBuilder` is `metadata-only`.

Owning files:

- `src/contracts/proof/project-development-feedback/packet-builder.ts`
- `test/contracts/project-development-feedback-packet-builder.test.ts`

The builder turns a `HostStepRequest`, selected feedback templates, and the project-development feedback profile into a validated `GateFeedbackPacket`. It builds compact feedback items, repair instructions, loop state, and resume policy. It preserves `noRuntimeProofBehavior`.

The builder does not execute commands, load evidence content, update proof gaps, close obligations, or write public artifacts.

## Exchange Harness

`ProjectDevelopmentFeedbackExchangeHarness` is `test-harness`.

Owning files:

- `src/contracts/proof/project-development-feedback/exchange-harness.ts`
- `test/contracts/project-development-feedback-exchange-harness.test.ts`

It models a deterministic two-step exchange:

1. An initial request is missing required compact evidence.
2. The harness returns a repair packet.
3. A repaired request supplies compact evidence pointers.
4. The harness returns a continue packet when obligations are clear.

It is useful as contract regression coverage. It is not production active runtime loop behavior and its output is not proof evidence.

## Loop Harness

`ProjectDevelopmentFeedbackLoopHarness` is `test-harness`.

Owning files:

- `src/contracts/proof/project-development-feedback/loop-harness.ts`
- `test/contracts/project-development-feedback-loop-harness.test.ts`

It models a bounded multi-step feedback loop for missing typecheck, test, and benchmark evidence. It produces repair-required packets until required compact evidence is supplied, then produces a continue-allowed packet. It does not persist active loop state outside the test harness and does not change the proof kernel.

## Adapter Boundary Contracts

The project-development adapter boundary contracts are `contract-level`.

Owning files:

- `src/contracts/proof/project-development-feedback/adapter-boundary-contracts.ts`
- `test/contracts/project-development-feedback-adapter-boundary-contracts.test.ts`
- `test/fixtures/project-development-feedback/adapter-boundary/*`

Current DTOs:

- `HostFeedbackSession`
- `HostFeedbackStepSubmission`
- `HostFeedbackStepResult`
- `HostFeedbackRetrySubmission`

These contracts validate compact session, submission, step result, retry, and evidence pointer metadata. They do not define a real host protocol and do not read external state.

## Evidence Handoff Contracts

`EvidenceHandoffBundle` is `contract-level`.

Owning files:

- `src/contracts/proof/project-development-feedback/evidence-handoff-contracts.ts`
- `test/contracts/project-development-feedback-evidence-handoff-contracts.test.ts`
- `test/fixtures/project-development-feedback/evidence-handoff/*`

The handoff contract records compact evidence item metadata and can evaluate whether required evidence ids are present in a bundle. That satisfaction check is a contract-level reference check over compact ids. It is not an evidence reader and does not prove task completion by itself.

## Adapter Shell Harness

`ProjectDevelopmentFeedbackAdapterShell` is `test-harness`.

Owning files:

- `src/contracts/proof/project-development-feedback/adapter-shell-harness.ts`
- `test/contracts/project-development-feedback-adapter-shell-harness.test.ts`

The shell harness composes adapter boundary submissions, loop harness output, and evidence handoff validation into a deterministic compact scenario. It produces step results and handoff validation records, while preserving `noRuntimeProofBehavior`.

It is not a real command execution adapter and does not own terminal proof truth.

## Self-development Dogfood Scenario

`ProjectDevelopmentDogfoodScenario` is `test-harness`.

Owning files:

- `src/contracts/proof/project-development-feedback/self-development-dogfood-scenario.ts`
- `test/contracts/project-development-feedback-self-development-dogfood-scenario.test.ts`
- `test/fixtures/project-development-feedback/self-development-dogfood/*`

The v1 dogfood scenario reuses the adapter shell harness and profile fixtures to model a three-step compact feedback path:

1. Typecheck, test, and benchmark evidence are missing.
2. Typecheck evidence is supplied, while test and benchmark evidence remain missing.
3. Test and benchmark evidence are supplied and the loop reaches `continue_allowed`.

The scenario result is compact metadata. It does not mutate source, does not write public proof artifacts, and does not change benchmark totals.

## Active Integration Decision And Design Chain

The active integration chain is currently `metadata-only` plus `test-harness`.

Current pieces:

| Piece | Owning file | Level |
| --- | --- | --- |
| `ProjectDevelopmentActiveIntegrationDecisionGate` | `src/contracts/proof/project-development-feedback/active-integration-decision-gate.ts` | metadata-only |
| `ProjectDevelopmentActiveIntegrationDesignProposal` | `src/contracts/proof/project-development-feedback/active-integration-design-proposal/index.ts` | metadata-only |
| `ProjectDevelopmentHostAdapterInvocationContract` | `src/contracts/proof/project-development-feedback/host-adapter-invocation-contracts/index.ts` | contract-level |
| `ProjectDevelopmentActiveIntegrationReplayHarness` | `src/contracts/proof/project-development-feedback/active-integration-replay-harness/index.ts` | test-harness |
| `ProjectDevelopmentRuntimeSafetyReadinessGate` | `src/contracts/proof/project-development-feedback/runtime-safety-readiness-gate/index.ts` | metadata-only |

The decision gate checks whether prerequisite documentation, benchmark totals, dogfood scenario status, boundary checks, and proof-surface checks are ready before design work. The design proposal records scope, compact adapter I/O, forbidden runtime actions, proof-surface policy, human approval policy, and ordered stages. The host adapter invocation contract validates compact capability, invocation, observation batch, and submission mapping metadata. The replay harness deterministically replays declared compact events. The runtime safety readiness gate checks readiness flags and stable benchmark totals before controlled scaffold projection.

This chain is not a production active runtime loop. Its metadata is not proof evidence and does not change current proof-runtime behavior.

## Controlled Scaffold Chain

The controlled scaffold chain is `metadata-only` with separated ownership.

Current pieces:

| Piece | Owning file | Level |
| --- | --- | --- |
| `ProjectDevelopmentControlledActiveIntegrationScaffold` | `src/contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.ts` | metadata-only |
| `ControlledScaffoldIntake` | `src/contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.ts`, `src/adapters/project-development-feedback/controlled-scaffold-intake/index.ts` | metadata-only |
| `ControlledScaffoldRuntimeRun` | `src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.ts`, `src/runtime/project-development-feedback/controlled-scaffold-run.ts` | metadata-only |
| `ControlledScaffoldResume` | `src/contracts/proof/project-development-feedback/controlled-scaffold-resume-contracts/index.ts`, `src/policy/project-development-feedback/controlled-scaffold-resume.ts` | metadata-only |
| `ControlledScaffoldDryRunPacket` | `src/contracts/proof/project-development-feedback/controlled-scaffold-dry-run-packet-contracts/index.ts`, `src/adapters/project-development-feedback/controlled-scaffold-dry-run-packet/index.ts` | metadata-only |
| `ControlledScaffoldReviewSummary` | `src/contracts/proof/project-development-feedback/controlled-scaffold-review-summary-contracts/index.ts`, `src/adapters/project-development-feedback/controlled-scaffold-review-summary/index.ts` | metadata-only |

`STRUCTURE.md` locks this ownership:

- contracts own stable DTO shapes and version constants.
- policy owns resume projection decisions only.
- runtime owns in-memory orchestration only.
- adapters own host-facing packaging only.
- fixtures are thin data builders only.

Current resume behavior:

- `no_resume_needed` applies when the runtime scaffold is ready and instructions are empty.
- `resume_ready` applies only when a blocked runtime result can produce at least one compact instruction.
- A blocked runtime result with no source gate ids returns `blocked` with `resume_instruction_available`.

Controlled scaffold tests also guard that runtime and policy source do not access project files, do not execute commands, and do not mention public proof artifact output names.

## Project-development Metadata And Observed-state Chain v0.72-v0.90

The v0.72 through v0.82 chain is the broader project-development feedback metadata chain. The v0.77 through v0.90 current technical solution starts at the read-only inventory contract boundary. v0.83 through v0.87 form a limited real observed-state chain: requested path metadata observation, selected evidence reading, binding candidate classification, host-facing feedback loop, and binding dry run. v0.88 adds the non-binding proof-owned binding approval gate, v0.89 adds shadow binding record and builder metadata, and v0.90 adds shadow ledger binding integration preview metadata. v0.83 is the first minimal real observed-state milestone after v0.82, v0.84 adds selected evidence reading after v0.83 inventory acceptance, v0.85 adds a proof-owned evidence binding candidate rule over compact upstream metadata, v0.86 adds a minimal active host feedback loop over v0.83-v0.85 metadata, v0.87 adds a proof-owned binding dry run over v0.85 candidate metadata and v0.86 feedback metadata, v0.88 consumes v0.87 dry-run result and audit metadata, v0.86 feedback metadata, and v0.85 candidate metadata to produce approval gate decisions, v0.89 consumes v0.88 approval-gate metadata to produce shadow-only binding records, and v0.90 consumes v0.89 shadow binding metadata to produce ledger-adjacent preview metadata. The chain is `contract-level`, `metadata-only`, `test-harness`, and `adapter-level`; it is not production active runtime loop behavior, it is not proof-owned evidence binding, and it is not proof evidence.

| Capability | Version | Owning files | Level | Current boundary |
| --- | --- | --- | --- | --- |
| `ProjectDevelopmentHostResumeProtocolContract` | `0.72` | `src/contracts/proof/project-development-feedback/host-resume-protocol-contracts/index.ts`, `test/contracts/project-development-feedback-host-resume-protocol-contracts.test.ts` | contract-level | Validates compact resume session, instruction, response, and projected result metadata. It is not production host resume runtime integration. |
| `ProjectDevelopmentHostResumeResponseConsistencyAudit` | `0.73` | `src/contracts/proof/project-development-feedback/host-resume-protocol-contracts/index.ts`, `test/contracts/project-development-feedback-host-resume-protocol-contracts.test.ts` | contract-level | Audits response status and item-status consistency without becoming a runtime verifier. |
| `ProjectDevelopmentHostObservationIntakeContract` | `0.73` | `src/contracts/proof/project-development-feedback/host-observation-intake-contracts/index.ts`, `test/contracts/project-development-feedback-host-observation-intake-contracts.test.ts` | contract-level | Validates compact host-declared observations and evidence ids. It does not execute commands, scan files, read files, validate diffs, or invoke Continuous Integration. |
| `ProjectDevelopmentHostObservationIntakeConsistencyAudit` | `0.74` | `src/contracts/proof/project-development-feedback/host-observation-intake-contracts/index.ts`, `test/contracts/project-development-feedback-host-observation-intake-contracts.test.ts` | contract-level | Audits observation status and item-status consistency without rejecting normal metadata states. |
| `ProjectDevelopmentWorkspaceObservationDesignContract` | `0.74` | `src/contracts/proof/project-development-feedback/workspace-observation-design-contracts/index.ts`, `test/contracts/project-development-feedback-workspace-observation-design-contracts.test.ts` | contract-level | Defines compact policy, request, inventory item, and dry-run result metadata. It does not read workspace state. |
| `ProjectDevelopmentWorkspaceObservationDryRunAudit` | `0.74` | `src/contracts/proof/project-development-feedback/workspace-observation-design-contracts/index.ts`, `test/contracts/project-development-feedback-workspace-observation-design-contracts.test.ts` | metadata-only | Checks declared inventory metadata against declared policy and request metadata. It is not a real workspace adapter. |
| `ProjectDevelopmentEvidenceAdapterBridgePlanContract` | `0.75` | `src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.ts`, `test/contracts/project-development-feedback-evidence-adapter-bridge-plan-contracts.test.ts` | contract-level | Validates compact proposed evidence pointer plan metadata. It does not bind proof evidence. |
| `ProjectDevelopmentEvidenceAdapterBridgePlanBuilder` | `0.75` | `src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.ts`, `test/contracts/project-development-feedback-evidence-adapter-bridge-plan-contracts.test.ts` | metadata-only | Projects host observation and workspace dry-run metadata into future evidence pointer plans. Ready items still require future sidecar evidence before proof binding. |
| `ProjectDevelopmentEvidenceAdapterBridgePlanAudit` | `0.75` | `src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.ts`, `test/contracts/project-development-feedback-evidence-adapter-bridge-plan-contracts.test.ts` | metadata-only | Checks bridge plan consistency and authority compatibility before any future proof-owned evidence handoff. |
| `ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAudit` | `0.76` | `src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.ts`, `test/contracts/project-development-feedback-evidence-adapter-bridge-plan-contracts.test.ts` | metadata-only | Checks pointer descriptor role, pointer kind, and target-link metadata. Pointer descriptor metadata is not proof evidence. |
| `ControlledScaffoldMetadataVerifier` | `0.76` | `src/contracts/proof/project-development-feedback/controlled-scaffold-metadata-verifier-contracts/index.ts`, `test/contracts/project-development-feedback-controlled-scaffold-metadata-verifier-contracts.test.ts` | metadata-only | Verifies compact metadata links across resume, observation, workspace dry-run, bridge, and pointer descriptor metadata. `finalCanFinalize` remains false. |
| `ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterContract` | `0.77` | `src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.ts`, `test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-contracts.test.ts` | contract-level | Defines compact read-only inventory policy, request, declared item, and result metadata. It does not scan directories, read file bodies, execute commands, validate diffs, invoke Continuous Integration, or write proof artifacts. |
| `ProjectDevelopmentReadOnlyWorkspaceInventorySafetyAudit` | `0.77` | `src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.ts`, `test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-contracts.test.ts` | metadata-only | Checks declared inventory metadata against declared policy and request metadata. It is not a proof-runtime verifier, metadata cannot close obligations, and metadata cannot finalize completion. |
| `ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterDryRunHarness` | `0.78` | `src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-harness/index.ts`, `test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-harness.test.ts` | metadata-only | Projects compact v0.77 inventory metadata through workspace observation, bridge readiness, pointer descriptor, and metadata verifier status. It does not scan directories, read file bodies, execute commands, validate diffs, invoke Continuous Integration, write proof artifacts, close obligations, or finalize completion. |
| `ProjectDevelopmentProofOwnedEvidencePointerHandoffContract` | `0.79` | `src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts` | contract-level | Defines compact request, item, result, and audit metadata for future proof-owned pointer binding. It does not bind evidence, write ledger, close obligations, or finalize completion. |
| `ProjectDevelopmentProofOwnedEvidencePointerHandoffBuilder` | `0.79` | `src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts` | metadata-only | Projects ready v0.78 harness and bridge metadata into `ready_for_proof_owner`, waiting, blocked, or failed handoff metadata. `canBindToProof`, `canWriteLedger`, and `canCloseObligations` remain false. |
| `ProjectDevelopmentProofOwnedEvidencePointerHandoffAudit` | `0.79` | `src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts` | metadata-only | Checks handoff ids, target evidence ids, projection links, bridge item links, authority, compactness, and proof-owned boundary flags. Audit metadata is not proof evidence. |
| `ProjectDevelopmentProofOwnedEvidencePointerHandoffUpstreamConsistencyAudit` | `0.80` | `src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts` | metadata-only | Checks v0.79 handoff request and result metadata against v0.78 harness, v0.77 safety audit, v0.75 bridge, v0.76 pointer descriptor audit, and metadata verifier metadata. It is not a proof binding layer. |
| `ProjectDevelopmentDeterministicDiffEvidencePolicyContract` | `0.80` | `src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.ts`, `test/contracts/project-development-feedback-deterministic-diff-evidence-policy-contracts.test.ts` | contract-level | Defines compact future diff evidence policy and pointer descriptor metadata. It does not parse real diffs, validate real diff content, bind proof evidence, write ledger, close obligations, or finalize completion. |
| `ProjectDevelopmentDeterministicDiffEvidenceReadinessBuilder` | `0.80` | `src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.ts`, `test/contracts/project-development-feedback-deterministic-diff-evidence-policy-contracts.test.ts` | metadata-only | Projects v0.79 handoff metadata into `ready_for_policy`, waiting, blocked, or failed diff readiness metadata. `canValidateRealDiff`, `canBindToProof`, `canWriteLedger`, and `canCloseObligations` remain false. |
| `ProjectDevelopmentDeterministicDiffEvidencePolicyAudit` | `0.80` | `src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.ts`, `test/contracts/project-development-feedback-deterministic-diff-evidence-policy-contracts.test.ts` | metadata-only | Checks compact diff readiness links, required state evidence ids, path policy metadata, authority, pointer kind, and boundary flags. Audit metadata is not proof evidence and metadata cannot validate real diff. |
| `ProjectDevelopmentVerificationCommandObservationPolicyContract` | `0.81` | `src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.ts`, `test/contracts/project-development-feedback-verification-command-observation-policy-contracts.test.ts` | contract-level | Defines compact future command observation policy and status pointer metadata. It does not execute commands, validate command output, bind proof evidence, write ledger, close obligations, or finalize completion. |
| `ProjectDevelopmentVerificationCommandObservationReadinessBuilder` | `0.81` | `src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.ts`, `test/contracts/project-development-feedback-verification-command-observation-policy-contracts.test.ts` | metadata-only | Projects v0.80 diff readiness metadata into `ready_for_policy`, waiting, blocked, or failed command observation readiness metadata. `canExecuteCommand`, `canValidateCommandOutput`, `canBindToProof`, `canWriteLedger`, and `canCloseObligations` remain false. |
| `ProjectDevelopmentVerificationCommandObservationPolicyAudit` | `0.81` | `src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.ts`, `test/contracts/project-development-feedback-verification-command-observation-policy-contracts.test.ts` | metadata-only | Checks compact command observation links, declared command ids, command text evidence ids, exit-code evidence ids, status evidence ids, output pointer ids, command class metadata, authority, pointer kind, and boundary flags. Audit metadata is not proof evidence, metadata cannot execute command, and metadata cannot validate command output. |
| `ProjectDevelopmentContinuousIntegrationStatusPointerPolicyContract` | `0.82` | `src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.ts`, `test/contracts/project-development-feedback-continuous-integration-status-pointer-policy-contracts.test.ts` | contract-level | Defines compact future Continuous Integration status pointer policy metadata. It does not invoke Continuous Integration, read Continuous Integration logs, validate Continuous Integration output, bind proof evidence, write ledger, close obligations, or finalize completion. |
| `ProjectDevelopmentContinuousIntegrationStatusReadinessBuilder` | `0.82` | `src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.ts`, `test/contracts/project-development-feedback-continuous-integration-status-pointer-policy-contracts.test.ts` | metadata-only | Projects v0.81 command observation readiness metadata into `ready_for_policy`, waiting, blocked, or failed Continuous Integration status readiness metadata. `canInvokeContinuousIntegration`, `canReadContinuousIntegrationLog`, `canValidateContinuousIntegrationOutput`, `canBindToProof`, `canWriteLedger`, and `canCloseObligations` remain false. |
| `ProjectDevelopmentContinuousIntegrationStatusPolicyAudit` | `0.82` | `src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.ts`, `test/contracts/project-development-feedback-continuous-integration-status-pointer-policy-contracts.test.ts` | metadata-only | Checks compact status pointer links, provider id, run id, job id, check name, required evidence ids, log pointer metadata, artifact pointer metadata, authority, pointer kind, metadata flags, and boundary flags. Audit metadata is not proof evidence, metadata cannot invoke Continuous Integration, metadata cannot read Continuous Integration logs, and metadata cannot validate Continuous Integration output. |
| `ProjectDevelopmentReadOnlyWorkspaceInventoryAdapter` | `0.83` | `src/adapters/project-development-feedback/read-only-workspace-inventory-adapter/index.ts`, `test/adapters/project-development-feedback-read-only-workspace-inventory-adapter.test.ts`, `test/fixtures/project-development-feedback/read-only-workspace-inventory/*` | adapter-level | Observes real requested path-level workspace metadata and returns a v0.77-valid inventory result. It does not read file bodies, parse diffs, execute commands, invoke Continuous Integration, bind proof evidence, write ledger, close obligations, or finalize completion. |
| `ProjectDevelopmentSelectedEvidenceReaderAdapter` | `0.84` | `src/adapters/project-development-feedback/selected-evidence-reader-adapter/index.ts`, `test/adapters/project-development-feedback-selected-evidence-reader-adapter.test.ts`, `test/fixtures/project-development-feedback/selected-evidence-reader/*` | adapter-level | Consumes a v0.83 inventory result and reads only explicitly selected, policy-allowed, inventory-backed, size-bounded, path-contained evidence files. It does not perform bulk file reading, does not read directories, does not return raw content, does not bind proof evidence, does not write ledger, does not close obligations, and cannot finalize completion. |
| `ProjectDevelopmentProofOwnedEvidenceBindingCandidateRule` | `0.85` | `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-evidence-binding-candidate-contracts.test.ts` | contract-level | Consumes v0.79 handoff metadata, v0.80 diff readiness metadata, v0.81 command observation readiness metadata, v0.82 Continuous Integration status readiness metadata, v0.83 inventory metadata, and v0.84 selected-read metadata to produce binding review candidate metadata. Candidate metadata is not proof evidence. `canBindNow`, `canWriteLedger`, `canCloseObligations`, `rawContentAllowed`, and `selectedReadHashIsProof` remain false. |
| `ProjectDevelopmentMinimalActiveHostFeedbackLoop` | `0.86` | `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/index.ts`, `test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts`, `test/fixtures/project-development-feedback/minimal-active-host-feedback-loop/*` | adapter-level | Calls the v0.83 inventory adapter, v0.84 selected evidence reader, and v0.85 candidate builder and audit to return compact `continue_allowed`, `repair_required`, `blocked`, or `failed` feedback. Stage 3 splits its adapter internals into input, observed metadata, stage id, repair, status, and result files without changing output shape. Feedback metadata is not proof evidence. `finalizationAllowed`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, and `rawContentAllowed` stay false. |
| `ProjectDevelopmentProofOwnedBindingDryRun` | `0.87` | `src/contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-binding-dry-run-contracts.test.ts` | contract-level | Consumes v0.85 candidate metadata and v0.86 feedback metadata to produce compact dry-run accept or reject metadata for a future proof-owned binding approval gate. Dry-run metadata is not proof evidence. `dryRunOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, and `rawContentAllowed` stay locked false. |
| `ProjectDevelopmentProofOwnedBindingApprovalGate` | `0.88` | `src/contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-binding-approval-gate-contracts.test.ts` | contract-level | Consumes v0.87 dry-run result and audit metadata, v0.86 feedback metadata, and v0.85 candidate metadata to produce compact approval decisions before shadow binding record and builder work. Approval-gate metadata is not proof evidence. `approvalGateOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, and `rawContentAllowed` stay locked false. |
| `ProjectDevelopmentProofOwnedShadowBindingRecord` | `0.89` | `src/contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-shadow-binding-record-contracts.test.ts` | contract-level | Consumes v0.88 approval-gate metadata, v0.87 dry-run metadata, v0.86 feedback metadata, and v0.85 candidate metadata to produce compact shadow binding records. Shadow binding metadata is not proof evidence. `shadowOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `rawContentIncluded`, `rawContentAllowed`, and `selectedReadHashIsProof` stay locked false. |
| `ProjectDevelopmentShadowBindingBuilder` | `0.89` | `src/adapters/project-development-feedback/shadow-binding-builder/index.ts`, `test/adapters/project-development-feedback-shadow-binding-builder.test.ts` | adapter-level | Builds and validates v0.89 shadow binding results and audits from compact approval, dry-run, feedback, and candidate metadata. It does not write proof artifacts, execute commands, invoke Continuous Integration, validate real diffs, bind proof evidence, write ledger, close obligations, or finalize completion. |
| `ProjectDevelopmentShadowLedgerBindingIntegration` | `0.90` | `src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.ts`, `test/contracts/project-development-feedback-shadow-ledger-binding-integration-contracts.test.ts` | contract-level | Consumes v0.89 shadow binding metadata and compact obligation projections to produce ledger-adjacent preview metadata. Shadow ledger binding metadata is not proof evidence. `shadowLedgerOnly`, `ledgerPreviewOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. |
| `ProjectDevelopmentShadowLedgerBindingIntegrationAdapter` | `0.90` | `src/adapters/project-development-feedback/shadow-ledger-binding-integration/index.ts`, `test/adapters/project-development-feedback-shadow-ledger-binding-integration.test.ts` | adapter-level | Builds and validates v0.90 shadow ledger binding result and audit metadata from compact shadow binding, approval, candidate, feedback, and obligation projection metadata only. It does not write proof artifacts, execute commands, invoke Continuous Integration, validate real diffs, bind proof evidence, write ledger, close obligations, or finalize completion. |
| `ProjectDevelopmentSidecarShadowBindingArtifactOutput` | `0.91` | `src/contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.ts`, `src/adapters/project-development-feedback/sidecar-shadow-binding-artifact-output/index.ts`, `test/contracts/project-development-feedback-sidecar-shadow-binding-artifact-contracts.test.ts`, `test/adapters/project-development-feedback-sidecar-shadow-binding-artifact-output.test.ts` | adapter-level | Packages v0.89 shadow binding result and audit metadata plus v0.90 shadow ledger binding result and audit metadata into `project-development-binding-shadow.json` object and deterministic JSON text only, with `artifactCreatedAt` on the artifact surface and adapter output. `artifactOnly`, `sidecarVisible`, `proofEvidence`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. It does not write proof artifacts, expose a public command entry, execute commands, invoke Continuous Integration, validate real diffs, bind proof evidence, write ledger, close obligations, or finalize completion. |
| `ProjectDevelopmentGuardedProjectDevelopmentLoopEntry` | `0.92` | `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.ts`, `src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.ts`, `test/contracts/project-development-feedback-guarded-project-development-loop-entry-contracts.test.ts`, `test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts` | adapter-level | Orchestrates v0.83 inventory, v0.84 selected evidence read, v0.85 candidate, v0.86 feedback, v0.87 dry run, v0.88 approval, v0.89 shadow binding, v0.90 shadow ledger binding, and v0.91 sidecar artifact output into compact guarded continue, repair, blocked, or failed metadata. Stage 3 splits its adapter internals into input, observed metadata, stages, repairs, blocked reasons, and result assembly files without changing public entry behavior. `guardedEntryOnly`, `adapterLevelOnly`, `publicCommandEntry`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. It does not write proof artifacts, expose a public command entry, execute commands, invoke Continuous Integration, validate real diffs, bind proof evidence, write ledger, close obligations, or finalize completion. |
| `ProjectDevelopmentGuardedProjectDevelopmentCommandEntry` | `0.93` | `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.ts`, `src/adapters/project-development-feedback/guarded-project-development-command-entry/index.ts`, `test/contracts/project-development-feedback-guarded-project-development-command-entry-contracts.test.ts`, `test/adapters/project-development-feedback-guarded-project-development-command-entry.test.ts` | adapter-level | Exposes a narrow public command entry that reads compact JSON input and emits deterministic command output for the v0.92 guarded loop entry. `publicCommandEntry`, `guardedEntryOnly`, and `commandOutputOnly` stay true; `proofEvidence`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked false. Guarded command entry output is not proof evidence and does not write proof artifacts, execute commands, invoke Continuous Integration, validate real diffs, bind proof evidence, write ledger, close obligations, or finalize completion. |
| `ProjectDevelopmentRuntimeAdmissionEnvelope` | `0.94` | `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/index.ts`, `src/adapters/project-development-feedback/runtime-admission-envelope/index.ts`, `test/contracts/project-development-feedback-runtime-admission-envelope-contracts.test.ts`, `test/adapters/project-development-feedback-runtime-admission-envelope.test.ts` | adapter-level | Converts v0.93 guarded command output into stable runtime-facing admission envelope metadata with machine-readable `continue`, `repair`, `blocked`, or `failed` status, compact allowed host signals, required host actions, and denied proof signals. Runtime admission envelope metadata is ready for later agent work packet generation, but it is not proof evidence. `proofEvidence`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked false. It does not write proof artifacts, execute commands, invoke Continuous Integration, validate command output, validate real diffs, bind proof evidence, write ledger, close obligations, or finalize completion. |

Architecture Cleanup Stage 2 continues contract architecture cleanup for this chain. `docs/compatibility/project-development/project-development-feedback-module-map.md` maps the bounded contract areas, and `src/contracts/proof/project-development-feedback/index.ts` re-exports the project-development feedback contract domain surface. The v0.85 candidate, v0.92 guarded loop entry, and v0.93 guarded command entry modules now place types, stable constants, parsers, builders, audits, and validators in their split files while the old `index.ts` paths remain compatibility barrels with unchanged validators, parsers, builders, audits, JSON shapes, and proof boundaries.

Architecture Cleanup Stage 3 starts adapter orchestrator cleanup for the v0.86 feedback loop adapter and v0.92 guarded loop entry adapter. Their old `index.ts` adapter paths remain public entries while input validation, observed metadata flow, stage summaries, repair projection, blocked projection, and result assembly move into internal files with unchanged output shapes, single-observation behavior, fallback behavior, and proof boundaries.

The controlled scaffold metadata verifier can return `verified`, `partial`, `blocked`, or `failed` metadata status. None of those statuses is a terminal proof verdict. The verifier does not write `verdict.json`, does not write `ledger.json`, does not write `context-bundle.json`, does not close obligations, and cannot finalize completion.

This is the v0.77 through v0.99 current technical solution. The read-only workspace inventory adapter contract, safety audit, dry-run harness, proof-owned evidence pointer handoff contract, deterministic diff evidence policy contract, verification command observation policy contract, Continuous Integration status pointer policy contract, proof-owned evidence binding candidate rule, minimal active host feedback loop, proof-owned binding dry run, proof-owned binding approval gate, shadow binding record and builder, shadow ledger binding integration, sidecar shadow binding artifact output, guarded project-development loop entry, guarded project-development public command entry, runtime admission envelope, Agent Work Packet plus Prompt Projection, Agent Result Intake plus Post-work Observation Reconciliation, Proof-owned Evidence Admission Set, Controlled Proof Re-evaluation Integration, and Narrow Public Self-development Workflow Command add compact metadata, command output, or controlled preview boundaries after v0.76. The v0.83 adapter starts minimal real observed workspace path metadata while still returning compact v0.77 inventory metadata only. The v0.84 adapter adds selected evidence read metadata, byte counts, and SHA-256 hash metadata after v0.83 inventory gates. The v0.85 candidate rule classifies selected-read metadata as ready for future binding review, waiting, blocked, or failed metadata only. The v0.86 loop maps that candidate and audit metadata to compact host-facing continue, repair, blocked, or failed feedback. The v0.87 dry run maps v0.85 candidate metadata and v0.86 feedback metadata to compact accept or reject planning metadata. The v0.88 approval gate maps v0.87 dry-run result and audit metadata, v0.86 feedback metadata, and v0.85 candidate metadata to compact approval decisions. The v0.89 shadow binding record and builder maps v0.88 approval decisions to compact shadow-only record metadata. The v0.90 shadow ledger binding integration maps v0.89 shadow binding metadata and compact obligation projections to ledger-adjacent preview metadata. The v0.91 sidecar shadow binding artifact output packages v0.89 and v0.90 metadata into deterministic JSON text without a public command entry. The v0.92 guarded project-development loop entry orchestrates v0.83 through v0.91 metadata into guarded continue, repair, blocked, or failed adapter metadata. v0.93 adds guarded project-development public command entry output. v0.94 maps v0.93 guarded command output to runtime admission envelope metadata. v0.95 consumes v0.94 metadata to emit JSON-first agent work packet metadata plus deterministic prompt projection; JSON packet is truth, and prompt text is projection only. v0.96 consumes v0.95 packet and prompt projection metadata, structured agent result metadata, and post-work observed metadata to produce reconciliation metadata without admitting evidence. v0.97 consumes v0.96 post-work reconciliation metadata to produce admitted evidence pointer metadata from reconciled post-work selected-read accepted items for later controlled proof re-evaluation input. v0.98 consumes v0.97 admitted pointer metadata to create a controlled RunInputs augmentation preview, recompute baseline and integrated verdict previews through existing proof evaluation, build baseline and integrated ledger previews through the existing ledger builder, and compute obligation delta only from proof result comparison. v0.99 packages v0.94 through v0.98 surfaces behind explicit step modes, reads compact JSON, and emits deterministic JSON command output. v0.93 command output is not proof evidence. v0.94 runtime admission envelope metadata is not proof evidence. v0.95 agent work packet metadata, prompt text, and agent output are not proof evidence. v0.96 agent result intake metadata, post-work reconciliation metadata, observed metadata, prompt text, and agent output are not proof evidence. v0.97 admission set metadata and admitted pointer metadata are not proof evidence. v0.98 controlled proof re-evaluation preview metadata is not proof evidence and does not replace verdict.json or ledger.json proof truth surfaces. v0.99 self-development workflow command metadata and public command output metadata are not proof evidence. They do not change proof runtime behavior, sidecar shape, `RunInputs`, verdict semantics, ledger semantics, proof gaps, repair requests, context budget semantics, controlled scaffold semantics, host resume semantics, host observation semantics, workspace observation semantics, evidence bridge semantics, metadata verifier semantics, v0.77 inventory contract semantics, v0.78 harness semantics, v0.79 handoff semantics, v0.80 diff policy semantics, v0.81 command observation semantics, v0.82 Continuous Integration status pointer policy semantics, v0.83 inventory adapter semantics, v0.84 selected evidence reader adapter semantics, v0.85 candidate semantics, v0.86 feedback semantics, v0.87 dry-run semantics, v0.88 approval-gate semantics, v0.89 shadow binding semantics, v0.90 shadow ledger binding semantics, v0.91 sidecar artifact semantics, v0.92 guarded loop entry semantics, v0.93 guarded command entry semantics, v0.94 runtime admission envelope semantics, v0.95 agent work packet semantics, v0.96 agent result intake and reconciliation semantics, v0.97 admission set semantics, v0.98 controlled proof re-evaluation semantics, or v0.99 self-development workflow command semantics. Inventory metadata, safety audit metadata, harness metadata, handoff metadata, diff policy metadata, command observation metadata, Continuous Integration status metadata, v0.83 adapter metadata, v0.84 adapter metadata, selected-read metadata, v0.85 candidate metadata, v0.86 feedback metadata, v0.87 dry-run metadata, v0.88 approval-gate metadata, v0.89 shadow binding metadata, v0.90 shadow ledger binding metadata, v0.91 sidecar shadow binding artifact metadata, v0.92 guarded loop entry metadata, v0.93 guarded command entry output, v0.94 runtime admission envelope metadata, v0.95 agent work packet metadata, v0.95 prompt projection metadata, v0.96 agent result intake metadata, v0.96 post-work reconciliation metadata, v0.97 admission set metadata, v0.97 admitted pointer metadata, v0.98 controlled proof re-evaluation preview metadata, v0.99 self-development workflow command metadata, public command output metadata, repair item metadata, and hash metadata are not proof evidence. `dryRunOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, and `rawContentAllowed` stay locked. `approvalGateOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, and `rawContentAllowed` stay locked. `shadowOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `rawContentIncluded`, `rawContentAllowed`, and `selectedReadHashIsProof` stay locked. `shadowLedgerOnly`, `ledgerPreviewOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. `artifactOnly`, `sidecarVisible`, `proofEvidence`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. `guardedEntryOnly`, `adapterLevelOnly`, `publicCommandEntry`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. `publicCommandEntry`, `guardedEntryOnly`, `commandOutputOnly`, `proofEvidence`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. Runtime admission `proofEvidence`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. Agent work packet `proofEvidence`, `agentOutputIsProof`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `canExecuteAgent`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. Agent result intake `proofEvidence`, `agentOutputIsProof`, `observedMetadataIsProof`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `canExecuteAgent`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. Admission set `proofEvidence`, `agentOutputIsProof`, `observedMetadataIsProof`, `admissionSetIsProof`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `canMutateRunInputs`, `canRunProofReevaluation`, `canExecuteAgent`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. Controlled proof re-evaluation `admissionSetIsProof`, `canPatchLedger`, `canWriteLedger`, `canWriteVerdict`, `canCloseObligationsByAdapter`, `canMutateBaselineRunInputs`, `canExecuteAgent`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked. Self-development workflow command `publicCommandOnly` and `stepModeOnly` stay true; `proofEvidence`, `canExecuteAgent`, `canExecuteCommand`, `canPatchLedger`, `canWriteLedger`, `canWriteVerdict`, `canWriteProofArtifacts`, `canCloseObligationsByCommand`, `canMutateBaselineRunInputs`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, and `rawContentAllowed` stay locked false. metadata cannot validate real diff. metadata cannot execute command. metadata cannot execute agent. metadata cannot validate command output. metadata cannot invoke Continuous Integration. metadata cannot read Continuous Integration logs. metadata cannot validate Continuous Integration output. metadata cannot patch ledger. metadata cannot write proof artifacts. metadata cannot close obligations. metadata cannot finalize completion.

ProjectDevelopmentAgentWorkPacket is the v0.95 JSON-first agent work packet and deterministic prompt projection contract surface.
ProjectDevelopmentAgentResultIntake is the v0.96 structured agent result intake and post-work observation reconciliation contract surface.

metadata cannot write ledger.

ProjectDevelopmentProofOwnedEvidenceAdmissionSet is the v0.97 proof-owned evidence admission set contract surface. It emits admitted evidence pointer metadata for later controlled proof re-evaluation input only. It does not mutate `RunInputs`, bind proof evidence, write ledger, close obligations, run proof re-evaluation, execute an agent, execute commands, validate command output, validate real diffs, or invoke Continuous Integration.

ProjectDevelopmentControlledProofReevaluation is the v0.98 controlled proof re-evaluation contract and runtime-preview surface. It consumes v0.97 admitted evidence pointer metadata, builds a controlled RunInputs augmentation preview without mutating baseline `RunInputs`, calls existing proof evaluation for baseline and integrated verdict previews, calls the existing ledger builder for baseline and integrated ledger previews, and computes obligation delta only from proof result comparison. It does not patch ledger, write verdict.json, write ledger.json, write proof artifacts, close obligations by adapter logic, execute an agent, execute commands, validate command output, validate real diffs, invoke Continuous Integration, or start a production active runtime loop.

ProjectDevelopmentSelfDevelopmentWorkflowCommand is the v0.99 narrow public command contract and adapter surface. It packages v0.94 runtime admission, v0.95 agent work packet, v0.96 result reconciliation, v0.97 evidence admission metadata, and v0.98 controlled proof re-evaluation preview behind explicit step modes. It reads one compact JSON input and emits deterministic JSON command output. v1.0-rc2 adds explicit safe local proof preview input for `reevaluate_proof` without adding a command mode. v1.0-internal records the internal release marker, recurring runbook, and first dogfood run gate for single-maintainer internal use. It does not add proof logic, execute an agent, execute commands, write proof artifacts, patch ledger, close obligations by command logic, mutate baseline `RunInputs`, validate command output, validate real diffs, invoke Continuous Integration, or start a production active runtime loop.

v0.100 is v1 hardening and dogfood release for the existing v0.99 command surface. The self-development workflow dogfood fixture covers prepare_agent_work, intake_agent_result, admit_evidence, blocked reevaluate_proof, helper-injected reevaluate_proof, and local preview reevaluate_proof. This release-hardening coverage keeps command output metadata, preview metadata, and dogfood metadata outside proof evidence.

v1.0-rc2 is product hardening for the existing self-development workflow. The release marker, self-development examples, dogfood demo, README quickstart, and release-surface doc test make the v1 path runnable and auditable. The rc2 local preview path keeps the same four command modes, package scripts, proof runtime semantics, and proof truth surfaces. Admission remains metadata for controlled preview input only; command output and controlled preview output remain metadata; `verdict.json` and `ledger.json` remain proof truth surfaces. v1.0-internal closes this surface for single-maintainer internal use with an internal release marker, runbook, first dogfood run record, internal release doc test, and local preview symlink escape safety test while keeping v1.0-rc2 behavior unchanged.

## Context Budget And Compact Delta Policy

The context budget and compact delta policy is `contract-level`.

Owning files:

- `src/contracts/proof/project-development-feedback/context-budget-policy-contracts/index.ts`
- `src/contracts/proof/project-development-feedback/context-budget-contracts/index.ts`
- `test/contracts/project-development-feedback-context-budget-contracts.test.ts`

Current facts:

- Version constant: `PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION` is `0.68`.
- `ProjectDevelopmentFeedbackContextPacket` contains stable context references, delta summaries, omitted context notes, policy metadata, `rawContentAllowed: false`, and `noRuntimeProofBehavior: true`.
- The builder creates compact packets from existing feedback packets.

Context budget metadata is not proof evidence. It helps keep feedback context compact and stable, but it does not satisfy obligations, alter verdicts, or write ledger bindings.

## Norm Source Contracts

`NormSourcePack` is `source-pack` contract behavior.

Owning files:

- `src/contracts/norm-sources/norm-source-contracts.ts`
- `test/contracts/norm-source-contracts.test.ts`

The contract validates source cards, norm atoms, source-to-gate map entries, source authority levels, source quality, and proposal metadata such as the data-analysis review v1 proposal. It is a metadata system for norm provenance and future alignment work.

Norm source contracts do not read files, run checks, close proof gaps, or change verdict behavior.

## Data-analysis Source Pack

The data-analysis source pack is `source-pack`.

Owning files:

- `norm-sources/data-analysis-v0/source-pack.json`
- `norm-sources/data-analysis-v0/gap-analysis.json`
- `norm-sources/data-analysis-v0/review-v1-proposal.json`
- `src/contracts/norm-sources/norm-source-contracts.ts`
- `test/contracts/norm-source-contracts.test.ts`

The source pack version is `0.42.1`. It contains source cards and norm atoms for data-analysis process, data quality, metadata, provenance, validation, leakage, metric fit, and claim traceability. `review-v1-proposal.json` is `proposal-only` and has `noRuntimeProofBehavior: true`.

The executable current data-analysis proof behavior remains in current norm packs and proof closure logic, including `norm-packs/data-analysis/v0/profile.json`, `norm-packs/data-analysis-review-v0/profile.json`, and `src/engine/proof/closures/data-analysis-review.ts`.

The v1 proposal does not change current data-analysis-review-v0 behavior or benchmark totals.

## Software-development Source Pack

The software-development source pack is `source-pack`.

Owning files:

- `norm-sources/software-development-v0/source-pack.json`
- `norm-sources/software-development-v0/gap-analysis.md`
- `test/contracts/software-development-source-pack.test.ts`

The source pack version is `0.42.1`. It contains source cards from formal standards and tool documentation, plus norm atoms for task goal declaration, scope boundaries, changed files, contract impact, architecture boundary checks, verification planning, typecheck, tests, benchmarks, Continuous Integration evidence, security impact, proof-surface impact, public artifact impact, known notes, and commit readiness.

Software-development source-pack metadata is not proof evidence. It declares provenance and candidate norm atoms for future work, but current proof behavior still comes from the sidecar proof kernel and existing norm packs.

## Project-development Profile Source Alignment

`ProjectDevelopmentProfileSourceAlignmentProposal` is `proposal-only`.

Owning files:

- `src/contracts/proof/project-development-feedback/profile-source-alignment-contracts/index.ts`
- `norm-sources/software-development-v0/project-development-profile-source-alignment.json`
- `test/contracts/project-development-profile-source-alignment.test.ts`

Current facts:

- `alignmentVersion`: `0.70`
- `sourcePackVersion`: `0.42.1`
- `profileId`: `project-development-feedback-v0`
- `profileVersion`: `0.45`
- `status`: `proposal_only`
- `noRuntimeProofBehavior`: `true`

The alignment maps software-development source atoms to current project-development feedback profile obligations, evidence requirements, and feedback templates. Some source atoms are covered, some are partial, and some are explicit gaps.

Alignment metadata is not proof evidence. It does not change current profile behavior or proof-runtime behavior.

## Alignment Link Audit

`ProjectDevelopmentProfileSourceAlignmentAuditResult` is `contract-level`.

Owning files:

- `src/contracts/proof/project-development-feedback/profile-source-alignment-contracts/index.ts`
- `test/contracts/project-development-profile-source-alignment.test.ts`

The audit accepts already parsed objects:

- `ProjectDevelopmentProfileSourceAlignmentProposal`
- `NormSourcePack`
- `ProjectDevelopmentFeedbackProfile`

It checks source atom ids, source ids, profile obligation ids, evidence requirement ids, and feedback template ids. Normal missing links return `status: "failed"` with missing id arrays. Invalid input shapes still fail through existing validators.

The audit is pure link validation. It does not call runtime, policy, adapters, or public artifact writers. It preserves `currentBehaviorUnchanged`, `proofSurfaceBehaviorUnchanged`, and `noRuntimeProofBehavior`.

## Source-backed Dogfood Scenario V2

`ProjectDevelopmentSourceBackedDogfoodScenarioV2` is `test-harness`.

Owning files:

- `src/contracts/proof/project-development-feedback/self-development-dogfood-scenario.ts`
- `test/contracts/project-development-feedback-self-development-dogfood-scenario.test.ts`

The v2 scenario combines:

- software-development source pack
- profile source alignment proposal
- alignment link audit
- existing dogfood scenario v1
- existing `GateFeedbackPacket` flow
- evidence handoff ideas
- context budget packet projection

It returns compact result metadata:

- scenario version
- source pack version
- alignment version
- alignment audit version
- context budget version
- step statuses
- context delta kinds
- final can-finalize status
- satisfied and remaining evidence ids
- current/proof behavior unchanged flags

Dogfood v2 metadata is not proof evidence. It is a source-backed contract scenario, not active self-modifying execution and not a runtime verifier.

## Capability Map Status

`docs/architecture/project-development-feedback-capability-map.md` is a `documentation-lock`.

It records implemented project-development feedback capabilities and explicitly not implemented capabilities in a compact table format. `test/contracts/project-development-feedback-capability-map.test.ts` guards:

- required sections
- central contract exports
- implemented status rows
- not implemented status rows
- v0.66 structure lock references
- benchmark totals
- absence of hidden benchmark runner setup in that test

The capability map remains narrower than this document. This system map adds a current repository-wide explanation that includes sidecar proof truth, source packs, alignment, dogfood v2, context budget, controlled scaffold, and benchmark guards together.

## Tests And Benchmark Guards

Current relevant tests include:

- `test/core/proof-ledger.test.ts`
- `test/core/evidence-binding.test.ts`
- `test/core/evidence-registry.test.ts`
- `test/core/verdict-aggregator.test.ts`
- `test/core/architecture-boundaries.test.ts`
- `test/runtime/sidecar-check-run.test.ts`
- `test/runtime/context-bundle.test.ts`
- `test/contracts/sidecar-contracts.test.ts`
- `test/contracts/project-development-feedback-profile.test.ts`
- `test/contracts/project-development-feedback-packet-builder.test.ts`
- `test/contracts/project-development-feedback-exchange-harness.test.ts`
- `test/contracts/project-development-feedback-loop-harness.test.ts`
- `test/contracts/project-development-feedback-adapter-boundary-contracts.test.ts`
- `test/contracts/project-development-feedback-evidence-handoff-contracts.test.ts`
- `test/contracts/project-development-feedback-adapter-shell-harness.test.ts`
- `test/contracts/project-development-feedback-self-development-dogfood-scenario.test.ts`
- `test/contracts/project-development-feedback-active-integration-decision-gate.test.ts`
- `test/contracts/project-development-feedback-active-integration-design-proposal.test.ts`
- `test/contracts/project-development-feedback-host-adapter-invocation-contracts.test.ts`
- `test/contracts/project-development-feedback-active-integration-replay-harness.test.ts`
- `test/contracts/project-development-feedback-runtime-safety-readiness-gate.test.ts`
- `test/contracts/project-development-feedback-controlled-active-integration-scaffold.test.ts`
- `test/runtime/project-development-feedback-controlled-scaffold-run.test.ts`
- `test/policy/project-development-feedback-controlled-scaffold-resume.test.ts`
- `test/adapters/project-development-feedback-controlled-scaffold-intake.test.ts`
- `test/adapters/project-development-feedback-controlled-scaffold-dry-run-packet.test.ts`
- `test/adapters/project-development-feedback-controlled-scaffold-review-summary.test.ts`
- `test/adapters/project-development-feedback-read-only-workspace-inventory-adapter.test.ts`
- `test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts`
- `test/contracts/norm-source-contracts.test.ts`
- `test/contracts/software-development-source-pack.test.ts`
- `test/contracts/project-development-profile-source-alignment.test.ts`
- `test/contracts/project-development-feedback-capability-map.test.ts`

Benchmark totals are locked by tracked summaries and focused tests:

- software benchmark: `6/2/3/1`
- cross-domain benchmark: `23/4/18/1`

Documentation and contract tests that check these totals read tracked summary JSON files. They must not read ignored generated benchmark artifacts and must not run benchmark runners as hidden setup.

## Current Project Progress

Current progress:

- proof kernel and sidecar runtime are the stable core.
- review norm packs exist for the current software, data-analysis review, and paper-writing review domains.
- project-development feedback now has v0.77 through v0.99 current technical solution coverage, including v0.99 Narrow Public Self-development Workflow Command metadata after v0.98 Controlled Proof Re-evaluation Integration preview metadata.
- v0.100 is v1 hardening and dogfood release for the existing v0.99 command surface.
- self-development workflow dogfood fixture covers prepare_agent_work, intake_agent_result, admit_evidence, blocked reevaluate_proof, helper-injected reevaluate_proof, and local preview reevaluate_proof.
- v1.0-rc2 is product hardening for explicit safe local proof preview input on the existing self-development workflow release surface.
- release marker, self-development examples, dogfood demo, README quickstart, and release-surface doc test exist for v1.0-rc2.
- v1.0-internal is release closure for single-maintainer internal use. It adds an internal release marker, internal runbook, first dogfood run record, README quickstart note, internal release doc test, and local preview symlink escape safety test without adding runtime, proof, command, package script, or dependency behavior.
- the concise English v2 plan package under `docs/architecture/normproof-v2-plan/` documents the terminal-first proof sidecar and agent supervisor, including the future stable entry `np attach <agent-cli>`. The current internal manifest-driven entry validates the physical git workspace, exclusively leases one run, initializes or validates the task record, restores a session projection from validated checkpoint, verification, gate, repair, and delivery records, and starts the child in the manifest workspace. The implemented terminal supervisor supports status, explicit task and repair packet delivery, checkpoint, allowlisted verification capture with adapter-only numeric aliases, gate evaluation, repair packet storage, and bounded controlled exit. Its process-record hardening includes exact manifest and workspace revision binding, physical path containment, ordinary run-directory validation, deterministic record ordering, pre-write validation, gate-time workspace freshness, controlled storage failures, a hard byte ceiling, bounded command output pointers, verification pointer integrity, and fail-closed cross-record checks. Canonical JSON remains packet truth; deterministic projections are child-facing text and non-proof delivery records state only child-input write outcomes. Controlled packet delivery and delivery lifecycle settlement are complete: every send confirms durable lease ownership including host match, delivery history is rebound to canonical packets, ownership cleanup waits for active control settlement, unknown delivery quarantines the current child to status and exit only, lifecycle stdin errors cannot rewrite settled outcomes, and projection bytes are compatibility-locked. Packets are not sent automatically and are not automatically executed; duplicate successful or unknown same-session sends are rejected, and stale or superseded repair packets cannot be sent. `verdict.json` and `ledger.json` remain proof-owned truth artifacts. Task, session, lease, checkpoint, observation, verification, gate, repair, delivery, hash, meta, agent-output, and dogfood data are process records, not proof evidence or proof truth, and the supervisor does not write proof artifacts. The current child interface is line-oriented and pipe-based, not a full-terminal promise, and ownership is limited to the direct child. The internal entry is not a stable external release. Repair result intake, post-work reconciliation, automatic repair, completion-claim handling, evidence admission, self-directed execution, and final proof remain unimplemented. The delivery session is recorded at `docs/dogfood/runs/2026-07-11-controlled-packet-delivery.md`.
- internal supervisor lifecycle hardening is complete. Exclusive ownership precedes every run mutation, final lease visibility is complete-before-visible, and the spawned child process id is bound to the lease. Ownership cleanup requires confirmed child settlement. `termination_unconfirmed` returns failure and retains the lease; ownership cleanup failure becomes the final failed session and CLI result. Safe manual recovery requires positive absence checks for both owner and child. Explicit task and repair packet delivery is implemented for the line-oriented supervisor. Authoritative children must not leave detached workspace-mutating descendants. Session state, leases, delivery records, child output, and cleanup results remain process records, not proof evidence or proof truth.
- the v0.83 through v0.87 limited real observed-state chain covers requested path metadata observation, selected evidence reading, binding candidate classification, host-facing feedback loop, and binding dry run; v0.88 adds the non-binding approval gate, v0.89 adds shadow binding record and builder metadata, v0.90 adds shadow ledger binding integration preview metadata, v0.91 adds sidecar-visible shadow binding artifact metadata, v0.92 adds guarded adapter-level loop entry metadata, v0.93 adds guarded public command output, v0.94 adds runtime admission envelope metadata, v0.95 adds JSON-first agent work packet metadata plus deterministic prompt projection, v0.96 adds structured agent result intake plus post-work observation reconciliation, v0.97 adds proof-owned evidence admission set metadata, v0.98 adds controlled proof re-evaluation preview metadata, and v0.99 adds explicit self-development workflow command step-mode metadata while still not providing proof-owned evidence binding.
- the chain from host feedback contracts through packet builder, exchange harness, loop harness, adapter boundary, evidence handoff, adapter shell, dogfood scenarios, source packs, alignment, host resume, host observation, workspace dry-run, evidence bridge, pointer descriptor audit, controlled scaffold metadata verifier, read-only inventory metadata, dry-run harness metadata, handoff metadata, diff policy metadata, command observation metadata, Continuous Integration status metadata, v0.83 requested-path workspace metadata, v0.84 selected-read metadata, selected-read hash metadata, v0.85 candidate metadata, v0.86 feedback metadata, v0.87 dry-run metadata, v0.88 approval-gate metadata, v0.89 shadow binding metadata, v0.90 shadow ledger binding metadata, v0.91 sidecar shadow binding artifact metadata, v0.92 guarded loop entry metadata, v0.93 guarded command entry output, v0.94 runtime admission envelope metadata, v0.95 agent work packet metadata, v0.95 prompt projection metadata, v0.96 agent result intake metadata, v0.96 post-work reconciliation metadata, v0.97 admission set metadata, v0.97 admitted pointer metadata, v0.98 controlled proof re-evaluation preview metadata, v0.99 self-development workflow command metadata, public command output metadata, and hash metadata remains non-proof metadata unless a future proof-owned binding contract changes that boundary.
- benchmark totals remain stable at software `6/2/3/1` and cross-domain `23/4/18/1`.

Still not implemented:

- production host resume runtime integration is not implemented.
- proof-runtime controlled scaffold verifier is not implemented.
- production active runtime loop is not implemented.
- proof-owned evidence binding is not implemented.
- ledger writing from project-development feedback is not implemented.
- obligation closure from project-development feedback is not implemented.
- real command execution adapter is not implemented.
- real command output validation is not implemented.
- real file scanning adapter is not implemented.
- real file reading adapter is not implemented.
- real diff validation adapter is not implemented.
- real Continuous Integration invocation is not implemented.
- real Continuous Integration log reading is not implemented.
- real Continuous Integration output validation is not implemented.
- feedback metadata as proof evidence is not implemented.
- selected-read hash metadata as proof evidence is not implemented.
- candidate metadata as proof evidence is not implemented.
- controlled scaffold metadata as proof evidence is not implemented.
- dry-run metadata as proof evidence is not implemented.
- source-pack metadata as proof evidence is not implemented.
- alignment metadata as proof evidence is not implemented.
- dogfood v2 metadata as proof evidence is not implemented.
- context budget metadata as proof evidence is not implemented.
- metadata verifier output as proof evidence is not implemented.
- metadata verifier completion finalization is not implemented.
- full database-development source pack is not implemented.
- full academic-research source pack is not implemented.
- full reverse-research source pack is not implemented.

## Next Direction

After v1.0-internal release closure, v2.0 through v2.6 implemented the terminal-first proof sidecar and agent supervisor documented in `docs/architecture/normproof-v2-plan/`. The future stable entry remains `np attach <agent-cli>`; the narrower internal manifest-driven entry now has closed controlled packet delivery: lifecycle stdin protection persists until final child settlement, ownership cleanup waits for active control work, unconfirmed operation settlement retains ownership, projection fixtures bind through canonical delivery storage, and the internal settlement interval is finite and validated. The implemented supervisor stops at task and repair delivery plus checkpoint, allowlisted verification, gate, and optional repair process records. Repair result intake and single reconciliation are the next capability direction. Automatic repair, repair loops, completion-claim handling, evidence admission, proof preview, self-directed execution, and final proof remain unimplemented. Further work must preserve the local preview boundary and keep `verdict.json` and `ledger.json` as the unchanged proof truth surfaces.

Direction constraints:

- keep v0.96 packet, prompt, result intake, observation reconciliation, observed metadata, v0.97 admission set metadata, admitted pointer metadata, v0.98 controlled proof re-evaluation preview metadata, v0.99 self-development workflow command metadata, local preview output, and public command output metadata as compact metadata, command output, or preview input only.
- v0.97 `proofAdmissionReady` is a gate, not admission by itself.
- v0.97 admission set metadata, v0.98 projected evidence input metadata, and v0.99 command output metadata must remain separate from proof evidence binding, ledger patching, ledger writing, proof artifact writing, adapter or command obligation closure, and baseline RunInputs mutation.
- packet, prompt, result intake, observation reconciliation, admission set, admitted pointer metadata, projected evidence input metadata, controlled proof re-evaluation preview metadata, self-development workflow command metadata, local preview output, and public command output metadata are not proof evidence.
- not real Continuous Integration invocation.
- not real Continuous Integration log reading.
- not real Continuous Integration output validation.
- not command execution.
- not real command output validation.
- not real diff validation.
- not proof evidence binding.
- not proof-runtime evidence admission.
- not baseline RunInputs mutation.
- not ledger patching or ledger writing.
- not production proof re-evaluation that writes proof artifacts.
- keep selected-read hash metadata separate from proof evidence until a future approved proof-owned binding rule consumes evidence pointers.
- no bulk file reading.
- no proof artifact writing.
- no obligation closure.
- future general file reading adapter only after proof-owned binding boundaries are locked.
- future command execution adapter only after verification command observation policy has an approved proof-owned consumer.
- future diff validation adapter only after deterministic diff evidence policy has an approved proof-owned consumer.
- future Continuous Integration status adapter only after declared status pointers are isolated.
- production active runtime loop only after adapter safety, proof-owned handoff, and candidate metadata boundaries stay non-proof.

## What Is Explicitly Not Implemented

These are current `not-implemented` areas:

- production host resume runtime integration
- proof-runtime controlled scaffold verifier
- production active runtime loop
- proof-owned evidence binding
- ledger writing
- obligation closure
- ledger writing from project-development feedback
- obligation closure from project-development feedback
- real command execution adapter
- real command output validation
- real file scanning adapter
- real file reading adapter
- real diff validation adapter
- real Continuous Integration invocation
- real Continuous Integration log reading
- real Continuous Integration output validation
- feedback metadata as proof evidence
- selected-read hash metadata as proof evidence
- candidate metadata as proof evidence
- controlled scaffold metadata as proof evidence
- dry-run metadata as proof evidence
- source-pack metadata as proof evidence
- alignment metadata as proof evidence
- dogfood v2 metadata as proof evidence
- context budget metadata as proof evidence
- metadata verifier output as proof evidence
- metadata verifier completion finalization
- full database-development source pack
- full academic-research source pack
- full reverse-research source pack

The existing `pi-shadow` and sidecar-file adapters are the current sidecar proof-kernel adapter path for run directories, evidence pointers, artifact output, capture, and validation. They do not make the project-development feedback chain into a production active runtime loop. The host-resume gap above is production runtime integration, not the v0.72 contract-level resume protocol. The controlled scaffold verifier gap above is proof-runtime verification, not the v0.76 metadata-only verifier. The "real command/file/diff/Continuous Integration" gaps above refer to the project-development feedback and controlled scaffold active chain.

## Safe Next-use Rules

- Use `verdict.json` and `ledger.json` as proof truth surfaces.
- Keep report, trace, context bundle, review result, proposal output, sidecar result, feedback packets, source packs, alignment, context budget, dogfood, and controlled scaffold outputs out of proof evidence bindings unless a future approved contract changes that boundary.
- Keep `RunInputs` frozen.
- Do not change sidecar input or result shape as part of documentation work.
- Do not change public artifact paths.
- Do not change verdict, ledger, proof gap, repair request, or benchmark semantics as part of documentation work.
- Keep contracts from importing core, runtime, policy, adapters, or benchmark code.
- Keep policy from importing runtime or adapters.
- Keep runtime from importing adapters.
- Use source packs and alignment audits as metadata for future planning, not as obligation-closing evidence.
- Use project-development feedback harnesses for deterministic contract tests, not as production active execution.
- Treat benchmark totals as current baselines: software `6/2/3/1`, cross-domain `23/4/18/1`.
