# Current Implementation System Map

This document maps the current implementation. It is not a feature version, does not assign a new version number, and does not authorize behavior changes. It records what exists now, where each part is owned, and which nearby ideas are explicitly not implemented.

Current behavior is sourced from `README.md`, `STRUCTURE.md`, `GOAL.md`, the project-development capability map, current contracts, runtime code, adapters, norm packs, norm sources, fixtures, and focused tests.

Status vocabulary used below:

- `proof-runtime`: current runtime or engine behavior that contributes to terminal proof truth.
- `contract-level`: DTO shape, version constant, parser, validator, or barrel export behavior.
- `metadata-only`: compact metadata that is useful for review or planning but has no proof-runtime effect.
- `test-harness`: deterministic test helper or replay harness, not production active execution.
- `source-pack`: source cards, norm atoms, and source-to-gate maps.
- `proposal-only`: candidate alignment or future pack design that does not change current behavior.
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

feedback metadata is not proof evidence. controlled scaffold metadata is not proof evidence. source-pack metadata is not proof evidence. alignment metadata is not proof evidence. context budget metadata is not proof evidence. dogfood v2 metadata is not proof evidence.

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
- `test/contracts/norm-source-contracts.test.ts`
- `test/contracts/software-development-source-pack.test.ts`
- `test/contracts/project-development-profile-source-alignment.test.ts`
- `test/contracts/project-development-feedback-capability-map.test.ts`

Benchmark totals are locked by tracked summaries and focused tests:

- software benchmark: `6/2/3/1`
- cross-domain benchmark: `23/4/18/1`

Documentation and contract tests that check these totals read tracked summary JSON files. They must not read ignored generated benchmark artifacts and must not run benchmark runners as hidden setup.

## What Is Explicitly Not Implemented

These are current `not-implemented` areas:

- production active runtime loop
- real host resume protocol
- real command execution adapter
- real file scanning adapter
- real file reading adapter
- real diff validation adapter
- real Continuous Integration invocation
- runtime verifier for controlled scaffold
- feedback metadata as proof evidence
- controlled scaffold metadata as proof evidence
- source-pack metadata as proof evidence
- alignment metadata as proof evidence
- dogfood v2 metadata as proof evidence
- context budget metadata as proof evidence
- full database-development source pack
- full academic-research source pack
- full reverse-research source pack

The existing `pi-shadow` and sidecar-file adapters are the current sidecar proof-kernel adapter path for run directories, evidence pointers, artifact output, capture, and validation. They do not make the project-development feedback chain into a production active runtime loop. The "real command/file/diff/Continuous Integration" gaps above refer to the project-development feedback and controlled scaffold active chain.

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
