# Project-development Feedback Capability Map

This compact map records the current capability surface. It is a duplicate-work guard, not a product behavior change.

Allowed current levels: `proof-runtime`, `contract-level`, `test-harness`, `metadata-only`, `source-pack`, `documentation-lock`, `not-implemented`.

## Proof Kernel Capabilities

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| Completion proof kernel | `src/core/*`, `src/engine/proof/*`, `src/runtime/check-run-flow.ts` | proof-runtime | implemented | Does not execute host work. | Evidence-owned verdicts remain separate from host claims and feedback metadata. | Reuse verdict, ledger, proof gap, and closure owners instead of rebuilding completion proof. |

## Project-development Feedback Contract Capabilities

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| HostStepRequest | `src/contracts/proof/host-feedback-contracts.ts` | contract-level | implemented | Not a host execution protocol. | Request metadata is not proof evidence. | Reuse the exported type and validator for compact host step metadata. |
| GateFeedbackPacket | `src/contracts/proof/host-feedback-contracts.ts` | contract-level | implemented | Not a runtime verifier. | Packet metadata is not proof evidence. | Reuse the exported type and validator for gate feedback payloads. |
| GateFeedbackItem | `src/contracts/proof/host-feedback-contracts.ts` | contract-level | implemented | Not a proof gap replacement. | Item metadata cannot satisfy obligations. | Reuse inside `GateFeedbackPacket` instead of inventing a new item shape. |
| RepairInstruction | `src/contracts/proof/host-feedback-contracts.ts` | contract-level | implemented | Not an automatic repair executor. | Instructions request evidence pointers only. | Reuse for repair guidance without adding execution behavior. |
| LoopStateSnapshot | `src/contracts/proof/host-feedback-contracts.ts` | contract-level | implemented | Not a persistent runtime loop state. | Snapshot metadata is not terminal truth. | Reuse for compact loop status projection. |
| HostResumePolicy | `src/contracts/proof/host-feedback-contracts.ts` | contract-level | implemented | Not production host resume runtime integration. | Resume policy metadata is advisory only. | Reuse for declared retry expectations. |

## Project-development Feedback Profile Capabilities

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentFeedbackProfile | `src/contracts/proof/project-development-feedback-profile-contracts.ts`, `norm-packs/project-development-v0/feedback-profile.json` | contract-level | implemented | Not active project-development enforcement. | Profile declarations do not replace deterministic evidence. | Reuse the current profile id, version, and validator. |

## Context Budget Policy Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ContextBudgetPolicy | `src/contracts/proof/project-development-feedback/context-budget-policy-contracts/index.ts` | contract-level | implemented | Not active project-development enforcement. | Context budget metadata does not satisfy proof obligations. | Reuse `validateProjectDevelopmentFeedbackContextPacket` for stable-reference plus compact-delta packets. |
| ProjectDevelopmentFeedbackContextPacket | `src/contracts/proof/project-development-feedback/context-budget-policy-contracts/index.ts` | contract-level | implemented | Not a runtime verifier or host executor. | Context packet fields are compact metadata only. | Reuse `buildProjectDevelopmentFeedbackContextPacket` when projecting from an existing gate feedback packet. |
| explicit Key-Value Cache friendly context policy | `src/contracts/proof/project-development-feedback/context-budget-policy-contracts/index.ts`, `test/contracts/project-development-feedback-context-budget-contracts.test.ts` | contract-level | implemented | Not proof evidence and not active project-development enforcement. | Stable context references and per-step deltas remain metadata. | Keep stable context referenced by id and send only compact delta fields per step. |

## Packet Builder Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentFeedbackPacketBuilder | `src/contracts/proof/project-development-feedback/packet-builder.ts` | metadata-only | implemented | Not a runtime verifier or host executor. | Built packets remain metadata and do not satisfy proof obligations. | Reuse `buildProjectDevelopmentFeedbackPacket` for compact packet projection. |

## Exchange Harness Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentFeedbackExchangeHarness | `src/contracts/proof/project-development-feedback/exchange-harness.ts` | test-harness | implemented | Not production active runtime loop. | Harness output is not proof evidence. | Reuse for deterministic contract tests and simulated exchange checks. |

## Loop Harness Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentFeedbackLoopHarness | `src/contracts/proof/project-development-feedback/loop-harness.ts` | test-harness | implemented | Not production active runtime loop. | Harness loop state is not terminal truth. | Reuse for bounded contract-level loop scenarios. |

## Adapter Boundary Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| HostFeedbackSession | `src/contracts/proof/project-development-feedback/adapter-boundary-contracts.ts` | contract-level | implemented | Not a host process session. | Session metadata is not proof evidence. | Reuse for host feedback boundary payloads. |
| HostFeedbackStepSubmission | `src/contracts/proof/project-development-feedback/adapter-boundary-contracts.ts` | contract-level | implemented | Not a command submission executor. | Submission metadata is not proof evidence. | Reuse for compact step submission contracts. |
| HostFeedbackStepResult | `src/contracts/proof/project-development-feedback/adapter-boundary-contracts.ts` | contract-level | implemented | Not a verifier result. | Step result metadata is not proof evidence. | Reuse for host response metadata. |
| HostFeedbackRetrySubmission | `src/contracts/proof/project-development-feedback/adapter-boundary-contracts.ts` | contract-level | implemented | Not a real retry protocol. | Retry metadata is not proof evidence. | Reuse for declared retry payloads. |

## Evidence Handoff Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| EvidenceHandoffBundle | `src/contracts/proof/project-development-feedback/evidence-handoff-contracts.ts` | contract-level | implemented | Not an evidence reader. | Bundle items reference evidence; they do not carry proof content. | Reuse for compact evidence handoff and satisfaction checks. |

## Adapter Shell Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentFeedbackAdapterShell | `src/contracts/proof/project-development-feedback/adapter-shell-harness.ts` | test-harness | implemented | Not a real command execution adapter. | Shell result metadata is not proof evidence. | Reuse for deterministic adapter-shell contract tests only. |

## Self-development Dogfood Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentDogfoodScenario | `src/contracts/proof/project-development-feedback/self-development-dogfood-scenario.ts`, `test/fixtures/project-development-feedback/self-development-dogfood/*` | test-harness | implemented | Not active self-modifying execution. | Dogfood metadata is not proof evidence. | Reuse for fixture-backed feedback scenario tests. |
| ProjectDevelopmentSourceBackedDogfoodScenarioV2 | `src/contracts/proof/project-development-feedback/self-development-dogfood-scenario.ts`, `test/contracts/project-development-feedback-self-development-dogfood-scenario.test.ts` | test-harness | implemented | Not active self-modifying execution. | Source-backed dogfood metadata is not proof evidence. | Reuse for source pack, alignment audit, feedback flow, and context delta contract tests. |

## Active Integration Decision Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentActiveIntegrationDecisionGate | `src/contracts/proof/project-development-feedback/active-integration-decision-gate.ts` | metadata-only | implemented | Not active project-development enforcement. | Decision metadata does not close proof obligations. | Reuse for readiness decision projection. |

## Active Integration Design Proposal Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentActiveIntegrationDesignProposal | `src/contracts/proof/project-development-feedback/active-integration-design-proposal/index.ts` | metadata-only | implemented | Not production integration. | Proposal metadata is not proof evidence. | Reuse for describing proposed integration design only. |

## Host Adapter Invocation Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentHostAdapterInvocationContract | `src/contracts/proof/project-development-feedback/host-adapter-invocation-contracts/index.ts` | contract-level | implemented | Not a real host adapter invocation. | Invocation metadata is not proof evidence. | Reuse the validator for observation-batch contracts. |

## Host Resume Protocol Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentHostResumeProtocolContract | `src/contracts/proof/project-development-feedback/host-resume-protocol-contracts/index.ts`, `test/contracts/project-development-feedback-host-resume-protocol-contracts.test.ts` | contract-level | implemented | Not production host resume runtime integration. | Resume protocol metadata is not proof evidence. | Reuse the validators, parsers, and pure projection for compact host resume metadata only. |
| ProjectDevelopmentHostResumeResponseConsistencyAudit | `src/contracts/proof/project-development-feedback/host-resume-protocol-contracts/index.ts`, `test/contracts/project-development-feedback-host-resume-protocol-contracts.test.ts` | contract-level | implemented | Not a runtime verifier and not a validation semantic change. | Audit metadata is not proof evidence. | Reuse the pure audit to report responseStatus and itemStatus consistency without rejecting normal contract states. |
| ProjectDevelopmentHostObservationIntakeContract | `src/contracts/proof/project-development-feedback/host-observation-intake-contracts/index.ts`, `test/contracts/project-development-feedback-host-observation-intake-contracts.test.ts` | contract-level | implemented | Not production active runtime loop execution, command execution, file scanning, file reading, diff validation, or Continuous Integration invocation. | Observation intake metadata is not proof evidence. | Reuse validators, parser, and pure link audit for compact host-declared observation metadata only. |
| ProjectDevelopmentHostObservationIntakeConsistencyAudit | `src/contracts/proof/project-development-feedback/host-observation-intake-contracts/index.ts`, `test/contracts/project-development-feedback-host-observation-intake-contracts.test.ts` | contract-level | implemented | Not a runtime verifier and not a validation semantic change. | Audit metadata is not proof evidence. | Reuse the pure audit to report observationStatus and item status consistency without rejecting normal contract states. |
| ProjectDevelopmentWorkspaceObservationDesignContract | `src/contracts/proof/project-development-feedback/workspace-observation-design-contracts/index.ts`, `test/contracts/project-development-feedback-workspace-observation-design-contracts.test.ts` | contract-level | implemented | Not real file scanning, real file reading, command execution, diff validation, or Continuous Integration invocation. | Workspace observation metadata is not proof evidence. | Reuse policy, request, inventory item, and dry-run result validators for compact declared metadata only. |
| ProjectDevelopmentWorkspaceObservationDryRunAudit | `src/contracts/proof/project-development-feedback/workspace-observation-design-contracts/index.ts`, `test/contracts/project-development-feedback-workspace-observation-design-contracts.test.ts` | metadata-only | implemented | Not a real workspace adapter and not a runtime verifier. | Dry-run metadata is not proof evidence. | Reuse the pure dry-run audit for declared inventory metadata without reading workspace state. |
| read-only workspace inventory adapter contract | `src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.ts`, `test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-contracts.test.ts` | contract-level | implemented | Not production active runtime loop execution, real file scanning, file body reading, command execution, diff validation, or Continuous Integration invocation. | Inventory metadata is not proof evidence, cannot close obligations, and cannot finalize completion. | Reuse policy, request, declared item, and result validators for compact inventory metadata only; keep no file body reading, no proof artifact writing, and no obligation closure. |
| read-only workspace inventory adapter safety audit | `src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.ts`, `test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-contracts.test.ts` | metadata-only | implemented | Not a runtime verifier and not a real workspace adapter. | Safety audit metadata is not proof evidence and does not write verdict, ledger, or context bundle artifacts. | Reuse the pure audit to check declared metadata against policy and request before a future dry-run harness. |
| read-only workspace inventory adapter dry-run harness | `src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-harness/index.ts`, `test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-harness.test.ts` | metadata-only | implemented | Not a real workspace adapter, file scanner, file reader, command executor, diff validator, Continuous Integration invoker, proof artifact writer, or proof-runtime verifier. | Harness metadata is not proof evidence, cannot close obligations, and cannot finalize completion. | Reuse the pure builder and audit to project compact v0.77 inventory metadata through workspace, bridge, pointer descriptor, and metadata verifier readiness before proof-owned evidence handoff. |
| proof-owned evidence pointer handoff contract | `src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts` | contract-level | implemented | Not proof evidence binding, ledger writing, obligation closure, or production active runtime loop execution. | Handoff metadata is not proof evidence, cannot write ledger, cannot close obligations, and cannot finalize completion. | Reuse the request, item, result, and audit validators for compact handoff metadata only. |
| proof-owned evidence pointer handoff builder | `src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts` | metadata-only | implemented | Not a proof binding layer, real adapter, file reader, command executor, diff validator, Continuous Integration invoker, or proof artifact writer. | Built handoff results keep `canBindToProof`, `canWriteLedger`, and `canCloseObligations` false. | Reuse to project v0.78 readiness into proposed future proof-owned handoff metadata. |
| proof-owned evidence pointer handoff audit | `src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts` | metadata-only | implemented | Not a runtime verifier and not a proof binding layer. | Audit metadata is not proof evidence and cannot finalize completion. | Reuse to check handoff links, target evidence ids, authority, and proof-owned boundary flags. |
| proof-owned evidence pointer handoff upstream consistency audit | `src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts`, `test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts` | metadata-only | implemented | Not a validation semantic change, proof binding layer, real adapter, diff validator, or proof artifact writer. | Upstream audit metadata is not proof evidence and cannot finalize completion. | Reuse to check v0.79 handoff metadata against v0.78, v0.77, v0.75, and v0.76 upstream metadata. |
| deterministic diff evidence policy contract | `src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.ts`, `test/contracts/project-development-feedback-deterministic-diff-evidence-policy-contracts.test.ts` | contract-level | implemented | Not real diff validation, file scanning, file reading, command execution, Continuous Integration invocation, proof binding, or proof artifact writing. | Diff policy metadata is not proof evidence, cannot validate real diff, cannot write ledger, cannot close obligations, and cannot finalize completion. | Reuse policy and descriptor validators for compact future diff evidence readiness metadata only. |
| deterministic diff evidence readiness builder | `src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.ts`, `test/contracts/project-development-feedback-deterministic-diff-evidence-policy-contracts.test.ts` | metadata-only | implemented | Not a real diff parser, real diff validator, proof binding layer, ledger writer, or adapter. | Readiness metadata keeps `canValidateRealDiff`, `canBindToProof`, `canWriteLedger`, and `canCloseObligations` false. | Reuse to project v0.79 handoff metadata into future diff policy readiness metadata. |
| deterministic diff evidence policy audit | `src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.ts`, `test/contracts/project-development-feedback-deterministic-diff-evidence-policy-contracts.test.ts` | metadata-only | implemented | Not a runtime verifier, proof binding layer, real diff validator, or proof artifact writer. | Policy audit metadata is not proof evidence and cannot finalize completion. | Reuse to check compact diff readiness links, state evidence ids, path policy metadata, authority, pointer kind, and boundary flags. |
| verification command observation policy contract | `src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.ts`, `test/contracts/project-development-feedback-verification-command-observation-policy-contracts.test.ts` | contract-level | implemented | Not real command execution, real command output validation, file scanning, file reading, diff validation, Continuous Integration invocation, proof binding, or proof artifact writing. | Command observation metadata is not proof evidence, cannot execute command, cannot validate command output, cannot write ledger, cannot close obligations, and cannot finalize completion. | Reuse policy and descriptor validators for compact future command observation readiness metadata only. |
| verification command observation readiness builder | `src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.ts`, `test/contracts/project-development-feedback-verification-command-observation-policy-contracts.test.ts` | metadata-only | implemented | Not a command executor, output validator, proof binding layer, ledger writer, or adapter. | Readiness metadata keeps `canExecuteCommand`, `canValidateCommandOutput`, `canBindToProof`, `canWriteLedger`, and `canCloseObligations` false. | Reuse to project v0.80 diff readiness metadata into future command observation readiness metadata. |
| verification command observation policy audit | `src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.ts`, `test/contracts/project-development-feedback-verification-command-observation-policy-contracts.test.ts` | metadata-only | implemented | Not a runtime verifier, proof binding layer, command executor, command output validator, or proof artifact writer. | Policy audit metadata is not proof evidence and cannot finalize completion. | Reuse to check compact command observation links, evidence ids, command class metadata, authority, pointer kind, and boundary flags. |
| Continuous Integration status pointer policy contract | `src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.ts`, `test/contracts/project-development-feedback-continuous-integration-status-pointer-policy-contracts.test.ts` | contract-level | implemented | Not real Continuous Integration invocation, command execution, command output validation, file scanning, file reading, diff validation, proof binding, or proof artifact writing. | Continuous Integration status metadata is not proof evidence, cannot invoke Continuous Integration, cannot read Continuous Integration logs, cannot validate Continuous Integration output, cannot write ledger, cannot close obligations, and cannot finalize completion. | Reuse policy and descriptor validators for compact future Continuous Integration status readiness metadata only. |
| Continuous Integration status readiness builder | `src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.ts`, `test/contracts/project-development-feedback-continuous-integration-status-pointer-policy-contracts.test.ts` | metadata-only | implemented | Not a Continuous Integration invoker, log reader, output validator, proof binding layer, ledger writer, or adapter. | Readiness metadata keeps `canInvokeContinuousIntegration`, `canReadContinuousIntegrationLog`, `canValidateContinuousIntegrationOutput`, `canBindToProof`, `canWriteLedger`, and `canCloseObligations` false. | Reuse to project v0.81 command observation readiness metadata into future Continuous Integration status readiness metadata. |
| Continuous Integration status policy audit | `src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.ts`, `test/contracts/project-development-feedback-continuous-integration-status-pointer-policy-contracts.test.ts` | metadata-only | implemented | Not a runtime verifier, proof binding layer, Continuous Integration invoker, log reader, output validator, or proof artifact writer. | Policy audit metadata is not proof evidence and cannot finalize completion. | Reuse to check compact status pointer links, provider id, run id, job id, check name, evidence ids, authority, pointer kind, metadata flags, and boundary flags. |
| ProjectDevelopmentEvidenceAdapterBridgePlanContract | `src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.ts`, `test/contracts/project-development-feedback-evidence-adapter-bridge-plan-contracts.test.ts` | contract-level | implemented | Not production active runtime loop execution, command execution, file scanning, file reading, diff validation, Continuous Integration invocation, or runtime verification. | Bridge plan metadata is not proof evidence and does not close obligations. | Reuse validators and parsers for compact proposed evidence pointer plan metadata only. |
| ProjectDevelopmentEvidenceAdapterBridgePlanBuilder | `src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.ts`, `test/contracts/project-development-feedback-evidence-adapter-bridge-plan-contracts.test.ts` | metadata-only | implemented | Not a real evidence adapter, command executor, file scanner, file reader, diff validator, Continuous Integration invoker, or proof artifact writer. | Built bridge plans are pointer plans only and do not write verdict, ledger, or context bundle artifacts. | Reuse the pure builder to project host observation and workspace dry-run metadata into proposed future evidence pointer plans. |
| ProjectDevelopmentEvidenceAdapterBridgePlanAudit | `src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.ts`, `test/contracts/project-development-feedback-evidence-adapter-bridge-plan-contracts.test.ts` | metadata-only | implemented | Not a runtime verifier and not a proof binding layer. | Bridge audit metadata is not proof evidence and does not satisfy obligations. | Reuse the pure audit to check compact bridge plan consistency before any future proof-owned evidence handoff. |
| ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAudit | `src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.ts`, `test/contracts/project-development-feedback-evidence-adapter-bridge-plan-contracts.test.ts` | metadata-only | implemented | Not a real evidence adapter and not proof-runtime verification. | Pointer descriptor metadata is not proof evidence and does not satisfy obligations. | Reuse the pure audit to check compact pointer role metadata for bridge items before any future evidence handoff. |

## Active Integration Replay Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentActiveIntegrationReplayHarness | `src/contracts/proof/project-development-feedback/active-integration-replay-harness/index.ts` | test-harness | implemented | Not active loop execution. | Replay metadata is not proof evidence. | Reuse for deterministic replay of declared events. |

## Runtime Safety Readiness Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentRuntimeSafetyReadinessGate | `src/contracts/proof/project-development-feedback/runtime-safety-readiness-gate/index.ts` | metadata-only | implemented | Not a runtime verifier. | Readiness metadata is not proof evidence. | Reuse for safety readiness projection before any active integration work. |

## Controlled Scaffold Capability Chain

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| ProjectDevelopmentControlledActiveIntegrationScaffold | `src/contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.ts` | metadata-only | implemented | Not production runtime integration. | Scaffold metadata is not proof evidence. | Reuse the scaffold contract and harness for controlled projection only. |
| ControlledScaffoldMetadataVerifier | `src/contracts/proof/project-development-feedback/controlled-scaffold-metadata-verifier-contracts/index.ts`, `test/contracts/project-development-feedback-controlled-scaffold-metadata-verifier-contracts.test.ts` | metadata-only | implemented | Not a proof-runtime controlled scaffold verifier, not real task completion verification, and not proof artifact writing. | Metadata verifier output is not proof evidence and cannot finalize completion. | Reuse the pure verifier to check compact scaffold, resume, observation, workspace, bridge, and pointer descriptor metadata consistency. |
| ControlledScaffoldIntake | `src/contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.ts`, `src/adapters/project-development-feedback/controlled-scaffold-intake/index.ts` | metadata-only | implemented | Not real file scanning adapter. | Intake metadata is not proof evidence. | Reuse current intake shape and version. |
| ControlledScaffoldRuntimeRun | `src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.ts`, `src/runtime/project-development-feedback/controlled-scaffold-run.ts` | metadata-only | implemented | Not production active runtime loop. | Runtime-run metadata is not proof evidence. | Reuse in-memory controlled scaffold orchestration only. |
| ControlledScaffoldResume | `src/contracts/proof/project-development-feedback/controlled-scaffold-resume-contracts/index.ts`, `src/policy/project-development-feedback/controlled-scaffold-resume.ts` | metadata-only | implemented | Not production host resume runtime integration. | Resume metadata is not proof evidence. | Reuse policy-owned resume projection only. |
| ControlledScaffoldDryRunPacket | `src/contracts/proof/project-development-feedback/controlled-scaffold-dry-run-packet-contracts/index.ts`, `src/adapters/project-development-feedback/controlled-scaffold-dry-run-packet/index.ts` | metadata-only | implemented | Not public proof artifact output. | Packet metadata is not proof evidence. | Reuse host-facing packaging only. |
| ControlledScaffoldReviewSummary | `src/contracts/proof/project-development-feedback/controlled-scaffold-review-summary-contracts/index.ts`, `src/adapters/project-development-feedback/controlled-scaffold-review-summary/index.ts` | metadata-only | implemented | Not terminal verdict projection. | Review summary metadata is not proof evidence. | Reuse host-facing summary packaging only. |

## Controlled Scaffold Structure Lock

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| v0.66 controlled scaffold final structure lock | `STRUCTURE.md`, `test/core/architecture-boundaries.test.ts`, `test/structure.test.ts` | documentation-lock | implemented | Not a new capability implementation. | Structure documentation does not alter proof behavior. | Preserve contracts, policy, runtime, adapters, and fixture ownership. |

## Norm Source Capability

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| NormSourcePack | `src/contracts/norm-sources/norm-source-contracts.ts`, `test/contracts/norm-source-contracts.test.ts` | source-pack | implemented | Not full domain source packs beyond current contracts. | Source-pack metadata declares norm sources; it does not satisfy evidence obligations by itself. | Reuse source cards, norm atoms, and source-to-gate map contracts. |
| software-development source pack | `norm-sources/software-development-v0/source-pack.json`, `norm-sources/software-development-v0/gap-analysis.md`, `test/contracts/software-development-source-pack.test.ts` | source-pack | implemented | Not project-development feedback enforcement. | Source-pack metadata is not proof evidence and does not change profile behavior. | Reuse the existing NormSourcePack contract for source-backed software-development atoms. |
| project-development profile source alignment | `src/contracts/proof/project-development-feedback/profile-source-alignment-contracts/index.ts`, `norm-sources/software-development-v0/project-development-profile-source-alignment.json`, `test/contracts/project-development-profile-source-alignment.test.ts` | contract-level | implemented | Not project-development feedback enforcement. | Alignment metadata is not proof evidence and does not change profile behavior. | Reuse the proposal to compare source atoms with current profile metadata before future profile work. |
| project-development profile source alignment link audit | `src/contracts/proof/project-development-feedback/profile-source-alignment-contracts/index.ts`, `test/contracts/project-development-profile-source-alignment.test.ts` | contract-level | implemented | Not project-development feedback enforcement. | Audit metadata is not proof evidence and does not change profile behavior. | Reuse to check source atom, source id, obligation, evidence, and template links on parsed objects. |

## Next Technical Direction

Next technical direction: proof-owned evidence binding readiness rule. This is not proof evidence binding, not ledger writing, not obligation closure, not proof completion, not real Continuous Integration invocation, and not command execution. It should consume v0.82 Continuous Integration status readiness metadata only as compact metadata while keeping proof evidence binding behind a future approved proof-owned rule.

## Explicitly Not Implemented Capabilities

| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |
| --- | --- | --- | --- | --- | --- | --- |
| production host resume runtime integration | none | not-implemented | not implemented | No production host resume runtime integration exists. | No proof-surface role. | Reuse compact resume metadata only until runtime ownership expands. |
| proof-runtime controlled scaffold verifier | none | not-implemented | not implemented | No proof-runtime controlled scaffold verifier exists. | No proof-surface role. | Use the metadata-only verifier for compact consistency checks only; it cannot finalize completion. |
| production active runtime loop | none | not-implemented | not implemented | No production active runtime loop exists. | No proof-surface role. | Build only after an approved contract expands runtime ownership. |
| real command execution adapter | none | not-implemented | not implemented | No real command execution adapter exists for project-development feedback. | No proof-surface role. | Do not treat adapter-shell harnesses as command execution. |
| real file scanning adapter | none | not-implemented | not implemented | No real file scanning adapter exists for project-development feedback. | No proof-surface role. | Keep file state outside controlled scaffold metadata. |
| real file reading adapter | none | not-implemented | not implemented | No real file reading adapter exists for project-development feedback. | No proof-surface role. | Evidence content loading remains owned by existing proof paths. |
| real diff validation adapter | none | not-implemented | not implemented | No real diff validation adapter exists for project-development feedback. | No proof-surface role. | Keep diff truth in deterministic evidence and existing verifiers. |
| real Continuous Integration invocation | none | not-implemented | not implemented | No real Continuous Integration invocation exists. | No proof-surface role. | Keep verification evidence as pointers unless a future contract changes. |
| feedback metadata as proof evidence | none | not-implemented | not implemented | Feedback metadata must not satisfy obligations. | Feedback metadata is excluded from proof evidence. | Bind proof only through evidence pointers and owned proof logic. |
| controlled scaffold metadata as proof evidence | none | not-implemented | not implemented | Controlled scaffold metadata must not satisfy obligations. | Controlled scaffold metadata is excluded from proof evidence. | Keep scaffold outputs out of ledger evidence bindings. |
| source-pack metadata as proof evidence | none | not-implemented | not implemented | Source-pack metadata must not satisfy obligations. | Source-pack metadata is excluded from proof evidence. | Use source packs for provenance and future norm planning only. |
| alignment metadata as proof evidence | none | not-implemented | not implemented | Alignment metadata must not satisfy obligations. | Alignment metadata is excluded from proof evidence. | Use alignment audits for link checks only. |
| dogfood v2 metadata as proof evidence | none | not-implemented | not implemented | Dogfood v2 metadata must not satisfy obligations. | Dogfood v2 metadata is excluded from proof evidence. | Use source-backed dogfood v2 as a test harness only. |
| context budget metadata as proof evidence | none | not-implemented | not implemented | Context budget metadata must not satisfy obligations. | Context budget metadata is excluded from proof evidence. | Use context budget metadata for compact context planning only. |
| metadata verifier output as proof evidence | none | not-implemented | not implemented | Metadata verifier output must not satisfy obligations. | Metadata verifier output is excluded from proof evidence. | Bind proof only through evidence pointers and owned proof logic. |
| metadata verifier completion finalization | none | not-implemented | not implemented | Metadata verifier output cannot finalize completion. | No proof-surface role. | Keep completion finalization in verdict and ledger truth. |
| full database-development source pack | none | not-implemented | not implemented | No full database-development source pack exists. | No proof-surface role. | Extend norm source contracts before adding a pack. |
| full academic-research source pack | none | not-implemented | not implemented | No full academic-research source pack exists. | No proof-surface role. | Extend norm source contracts before adding a pack. |
| full reverse-research source pack | none | not-implemented | not implemented | No full reverse-research source pack exists. | No proof-surface role. | Extend norm source contracts before adding a pack. |
