import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const README_PATH = "README.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const LEGACY_DIRECTION_INDEX_PATH = "docs/architecture/normproof_direction_docs_v049/00_docs_index.md";
const THIS_TEST_PATH = "test/contracts/current-implementation-system-map.test.ts";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";

const REQUIRED_SECTIONS = [
  "Project Identity",
  "Proof Truth Surfaces",
  "Core Sidecar Proof Kernel",
  "Run Input And Sidecar Boundaries",
  "Task Manifest Workflow",
  "Command Line And File-run Workflow",
  "Capture And Verification Adapters",
  "Sidecar File Command Path",
  "Evidence Authority Model",
  "Context Bundle Implementation",
  "Review Norm Packs",
  "Claim And Citation Metadata Contracts",
  "Generic Claim Binding Behavior",
  "Norm Review And Advisory Artifacts",
  "Enforcement Repair And Open Obligations",
  "Context Cost Telemetry And Artifact Validation",
  "Host Feedback Loop Implementation",
  "Project-development Feedback Profile",
  "Packet Builder",
  "Exchange Harness",
  "Loop Harness",
  "Adapter Boundary Contracts",
  "Evidence Handoff Contracts",
  "Adapter Shell Harness",
  "Self-development Dogfood Scenario",
  "Active Integration Decision And Design Chain",
  "Controlled Scaffold Chain",
  "Project-development Metadata And Observed-state Chain v0.72-v0.90",
  "Context Budget And Compact Delta Policy",
  "Norm Source Contracts",
  "Data-analysis Source Pack",
  "Software-development Source Pack",
  "Project-development Profile Source Alignment",
  "Alignment Link Audit",
  "Source-backed Dogfood Scenario V2",
  "Capability Map Status",
  "Tests And Benchmark Guards",
  "Current Project Progress",
  "Next Direction",
  "What Is Explicitly Not Implemented",
  "Safe Next-use Rules"
] as const;

const REQUIRED_LEVELS = [
  "proof-runtime",
  "adapter",
  "adapter-level",
  "contract-level",
  "metadata-only",
  "test-harness",
  "source-pack",
  "proposal-only",
  "policy",
  "documentation-lock",
  "not-implemented"
] as const;

const REQUIRED_IMPLEMENTED_SURFACES = [
  "RunInputs",
  "verdict.json",
  "ledger.json",
  "HostStepRequest",
  "GateFeedbackPacket",
  "ProjectDevelopmentFeedbackProfile",
  "ProjectDevelopmentFeedbackPacketBuilder",
  "ProjectDevelopmentFeedbackExchangeHarness",
  "ProjectDevelopmentFeedbackLoopHarness",
  "HostFeedbackSession",
  "HostFeedbackStepSubmission",
  "HostFeedbackStepResult",
  "HostFeedbackRetrySubmission",
  "EvidenceHandoffBundle",
  "ProjectDevelopmentFeedbackAdapterShell",
  "ProjectDevelopmentDogfoodScenario",
  "ProjectDevelopmentActiveIntegrationDecisionGate",
  "ProjectDevelopmentActiveIntegrationDesignProposal",
  "ProjectDevelopmentHostAdapterInvocationContract",
  "ProjectDevelopmentHostResumeProtocolContract",
  "ProjectDevelopmentHostResumeResponseConsistencyAudit",
  "ProjectDevelopmentHostObservationIntakeContract",
  "ProjectDevelopmentHostObservationIntakeConsistencyAudit",
  "ProjectDevelopmentWorkspaceObservationDesignContract",
  "ProjectDevelopmentWorkspaceObservationDryRunAudit",
  "ProjectDevelopmentEvidenceAdapterBridgePlanContract",
  "ProjectDevelopmentEvidenceAdapterBridgePlanBuilder",
  "ProjectDevelopmentEvidenceAdapterBridgePlanAudit",
  "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAudit",
  "ControlledScaffoldMetadataVerifier",
  "ProjectDevelopmentActiveIntegrationReplayHarness",
  "ProjectDevelopmentRuntimeSafetyReadinessGate",
  "ProjectDevelopmentControlledActiveIntegrationScaffold",
  "ControlledScaffoldIntake",
  "ControlledScaffoldRuntimeRun",
  "ControlledScaffoldResume",
  "ControlledScaffoldDryRunPacket",
  "ControlledScaffoldReviewSummary",
  "ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterContract",
  "ProjectDevelopmentReadOnlyWorkspaceInventorySafetyAudit",
  "ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterDryRunHarness",
  "ProjectDevelopmentReadOnlyWorkspaceInventoryAdapter",
  "ProjectDevelopmentProofOwnedEvidencePointerHandoffContract",
  "ProjectDevelopmentProofOwnedEvidencePointerHandoffBuilder",
  "ProjectDevelopmentProofOwnedEvidencePointerHandoffAudit",
  "ProjectDevelopmentProofOwnedEvidencePointerHandoffUpstreamConsistencyAudit",
  "ProjectDevelopmentDeterministicDiffEvidencePolicyContract",
  "ProjectDevelopmentDeterministicDiffEvidenceReadinessBuilder",
  "ProjectDevelopmentDeterministicDiffEvidencePolicyAudit",
  "ProjectDevelopmentVerificationCommandObservationPolicyContract",
  "ProjectDevelopmentVerificationCommandObservationReadinessBuilder",
  "ProjectDevelopmentVerificationCommandObservationPolicyAudit",
  "ProjectDevelopmentContinuousIntegrationStatusPointerPolicyContract",
  "ProjectDevelopmentContinuousIntegrationStatusReadinessBuilder",
  "ProjectDevelopmentContinuousIntegrationStatusPolicyAudit",
  "ProjectDevelopmentSelectedEvidenceReaderAdapter",
  "ProjectDevelopmentProofOwnedEvidenceBindingCandidateRule",
  "ProjectDevelopmentMinimalActiveHostFeedbackLoop",
  "ProjectDevelopmentProofOwnedBindingDryRun",
  "ProjectDevelopmentProofOwnedBindingApprovalGate",
  "ProjectDevelopmentProofOwnedShadowBindingRecord",
  "ProjectDevelopmentShadowBindingBuilder",
  "ProjectDevelopmentShadowLedgerBindingIntegration",
  "ProjectDevelopmentShadowLedgerBindingIntegrationAdapter",
  "ProjectDevelopmentSidecarShadowBindingArtifactOutput",
  "ProjectDevelopmentGuardedProjectDevelopmentLoopEntry",
  "ProjectDevelopmentGuardedProjectDevelopmentCommandEntry",
  "ProjectDevelopmentAgentWorkPacket",
  "ProjectDevelopmentProfileSourceAlignmentProposal",
  "ProjectDevelopmentProfileSourceAlignmentAuditResult",
  "ProjectDevelopmentSourceBackedDogfoodScenarioV2"
] as const;

const NOT_IMPLEMENTED_AREAS = [
  "production host resume runtime integration",
  "proof-runtime controlled scaffold verifier",
  "production active runtime loop",
  "proof-owned evidence binding",
  "ledger writing",
  "obligation closure",
  "ledger writing from project-development feedback",
  "obligation closure from project-development feedback",
  "real command execution adapter",
  "real command output validation",
  "real file scanning adapter",
  "real file reading adapter",
  "real diff validation adapter",
  "real Continuous Integration invocation",
  "real Continuous Integration log reading",
  "real Continuous Integration output validation",
  "feedback metadata as proof evidence",
  "selected-read hash metadata as proof evidence",
  "candidate metadata as proof evidence",
  "controlled scaffold metadata as proof evidence",
  "dry-run metadata as proof evidence",
  "source-pack metadata as proof evidence",
  "alignment metadata as proof evidence",
  "dogfood v2 metadata as proof evidence",
  "context budget metadata as proof evidence",
  "metadata verifier output as proof evidence",
  "metadata verifier completion finalization",
  "full database-development source pack",
  "full academic-research source pack",
  "full reverse-research source pack"
] as const;

const METADATA_PROOF_BOUNDARIES = [
  "project-development feedback metadata is not proof evidence",
  "selected-read metadata is not proof evidence",
  "selected-read hash metadata is not proof evidence",
  "candidate metadata is not proof evidence",
  "dry-run metadata is not proof evidence",
  "approval-gate metadata is not proof evidence",
  "shadow binding metadata is not proof evidence",
  "shadow ledger binding metadata is not proof evidence",
  "sidecar shadow binding artifact metadata is not proof evidence",
  "guarded loop entry metadata is not proof evidence",
  "guarded command entry output is not proof evidence",
  "admission set metadata is not proof evidence",
  "admitted pointer metadata is not proof evidence",
  "controlled proof re-evaluation preview metadata is not proof evidence",
  "self-development workflow command metadata is not proof evidence",
  "public command output metadata is not proof evidence",
  "runtime admission envelope metadata is not proof evidence",
  "agent work packet metadata",
  "prompt projection metadata",
  "hash metadata is not proof evidence",
  "source-pack metadata is not proof evidence",
  "alignment metadata is not proof evidence",
  "dogfood v2 metadata is not proof evidence",
  "context budget metadata is not proof evidence",
  "bridge plan metadata is not proof evidence",
  "pointer descriptor metadata is not proof evidence",
  "metadata verifier output is not proof evidence",
  "feedback metadata is not proof evidence",
  "controlled scaffold metadata is not proof evidence",
  "context bundle metadata is not proof evidence",
  "norm-review-result metadata is not proof evidence",
  "feedback-to-norm-proposal metadata is not proof evidence",
  "sidecar-result metadata is not proof evidence"
] as const;

const METADATA_CHAIN_COVERAGE = [
  "v0.77 through v0.99 current technical solution",
  "limited real observed-state chain: requested path metadata observation, selected evidence reading, binding candidate classification, host-facing feedback loop, and binding dry run",
  "it is not proof-owned evidence binding",
  "v0.83 is the first minimal real observed-state milestone after v0.82",
  "v0.84 adds selected evidence reading after v0.83 inventory acceptance",
  "v0.85 adds a proof-owned evidence binding candidate rule over compact upstream metadata",
  "v0.86 adds a minimal active host feedback loop over v0.83-v0.85 metadata",
  "v0.87 adds a proof-owned binding dry run over v0.85 candidate metadata and v0.86 feedback metadata",
  "v0.88 adds the non-binding proof-owned binding approval gate",
  "v0.88 consumes v0.87 dry-run result and audit metadata, v0.86 feedback metadata, and v0.85 candidate metadata to produce approval gate decisions",
  "v0.89 adds shadow binding record and builder metadata",
  "v0.89 consumes v0.88 approval-gate metadata to produce shadow-only binding records",
  "v0.90 adds shadow ledger binding integration preview metadata",
  "v0.90 consumes v0.89 shadow binding metadata to produce ledger-adjacent preview metadata",
  "v0.91 adds sidecar-visible shadow binding artifact metadata",
  "v0.91 sidecar shadow binding artifact metadata",
  "v0.92 adds guarded adapter-level loop entry metadata",
  "v0.92 guarded project-development loop entry orchestrates v0.83 through v0.91 metadata",
  "v0.92 guarded loop entry metadata",
  "v0.93 adds guarded project-development public command entry output",
  "v0.93 command output is not proof evidence",
  "Proof-owned Evidence Admission Set",
  "ProjectDevelopmentProofOwnedEvidenceAdmissionSet",
  "Controlled Proof Re-evaluation Integration",
  "ProjectDevelopmentControlledProofReevaluation",
  "Narrow Public Self-development Workflow Command",
  "ProjectDevelopmentSelfDevelopmentWorkflowCommand",
  "ProjectDevelopmentHostResumeProtocolContract",
  "ProjectDevelopmentHostResumeResponseConsistencyAudit",
  "ProjectDevelopmentHostObservationIntakeContract",
  "ProjectDevelopmentHostObservationIntakeConsistencyAudit",
  "ProjectDevelopmentWorkspaceObservationDesignContract",
  "ProjectDevelopmentWorkspaceObservationDryRunAudit",
  "ProjectDevelopmentEvidenceAdapterBridgePlanContract",
  "ProjectDevelopmentEvidenceAdapterBridgePlanBuilder",
  "ProjectDevelopmentEvidenceAdapterBridgePlanAudit",
  "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAudit",
  "ControlledScaffoldMetadataVerifier",
  "ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterContract",
  "ProjectDevelopmentReadOnlyWorkspaceInventorySafetyAudit",
  "ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterDryRunHarness",
  "ProjectDevelopmentProofOwnedEvidencePointerHandoffContract",
  "ProjectDevelopmentProofOwnedEvidencePointerHandoffBuilder",
  "ProjectDevelopmentProofOwnedEvidencePointerHandoffAudit",
  "ProjectDevelopmentProofOwnedEvidencePointerHandoffUpstreamConsistencyAudit",
  "ProjectDevelopmentDeterministicDiffEvidencePolicyContract",
  "ProjectDevelopmentDeterministicDiffEvidenceReadinessBuilder",
  "ProjectDevelopmentDeterministicDiffEvidencePolicyAudit",
  "ProjectDevelopmentVerificationCommandObservationPolicyContract",
  "ProjectDevelopmentVerificationCommandObservationReadinessBuilder",
  "ProjectDevelopmentVerificationCommandObservationPolicyAudit",
  "ProjectDevelopmentContinuousIntegrationStatusPointerPolicyContract",
  "ProjectDevelopmentContinuousIntegrationStatusReadinessBuilder",
  "ProjectDevelopmentContinuousIntegrationStatusPolicyAudit",
  "ProjectDevelopmentReadOnlyWorkspaceInventoryAdapter",
  "ProjectDevelopmentSelectedEvidenceReaderAdapter",
  "ProjectDevelopmentProofOwnedEvidenceBindingCandidateRule",
  "ProjectDevelopmentMinimalActiveHostFeedbackLoop",
  "ProjectDevelopmentProofOwnedBindingDryRun",
  "ProjectDevelopmentProofOwnedBindingApprovalGate",
  "ProjectDevelopmentProofOwnedShadowBindingRecord",
  "ProjectDevelopmentShadowBindingBuilder",
  "ProjectDevelopmentShadowLedgerBindingIntegration",
  "ProjectDevelopmentShadowLedgerBindingIntegrationAdapter",
  "ProjectDevelopmentSidecarShadowBindingArtifactOutput",
  "ProjectDevelopmentGuardedProjectDevelopmentLoopEntry",
  "ProjectDevelopmentGuardedProjectDevelopmentCommandEntry",
  "ProjectDevelopmentRuntimeAdmissionEnvelope",
  "ProjectDevelopmentAgentWorkPacket",
  "ProjectDevelopmentAgentResultIntake",
  "v0.83 adapter metadata, v0.84 adapter metadata, selected-read metadata, v0.85 candidate metadata, v0.86 feedback metadata, v0.87 dry-run metadata, v0.88 approval-gate metadata, v0.89 shadow binding metadata, v0.90 shadow ledger binding metadata, v0.91 sidecar shadow binding artifact metadata, v0.92 guarded loop entry metadata, v0.93 guarded command entry output, v0.94 runtime admission envelope metadata, v0.95 agent work packet metadata, v0.95 prompt projection metadata, v0.96 agent result intake metadata, v0.96 post-work reconciliation metadata, v0.97 admission set metadata, v0.97 admitted pointer metadata, v0.98 controlled proof re-evaluation preview metadata, v0.99 self-development workflow command metadata, public command output metadata, repair item metadata, and hash metadata are not proof evidence",
  "dryRunOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, and `rawContentAllowed` stay locked",
  "approvalGateOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, and `rawContentAllowed` stay locked",
  "shadowOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `rawContentIncluded`, `rawContentAllowed`, and `selectedReadHashIsProof` stay locked",
  "shadowLedgerOnly`, `ledgerPreviewOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked",
  "artifactOnly`, `sidecarVisible`, `proofEvidence`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked",
  "guardedEntryOnly`, `adapterLevelOnly`, `publicCommandEntry`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked",
  "publicCommandEntry`, `guardedEntryOnly`, `commandOutputOnly`, `proofEvidence`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked",
  "Runtime admission `proofEvidence`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked",
  "Agent work packet `proofEvidence`, `agentOutputIsProof`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `canExecuteAgent`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked",
  "Agent result intake `proofEvidence`, `agentOutputIsProof`, `observedMetadataIsProof`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `canExecuteAgent`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked",
  "Admission set `proofEvidence`, `agentOutputIsProof`, `observedMetadataIsProof`, `admissionSetIsProof`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `finalizationAllowed`, `canMutateRunInputs`, `canRunProofReevaluation`, `canExecuteAgent`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked",
  "Controlled proof re-evaluation `admissionSetIsProof`, `canPatchLedger`, `canWriteLedger`, `canWriteVerdict`, `canCloseObligationsByAdapter`, `canMutateBaselineRunInputs`, `canExecuteAgent`, `canExecuteCommand`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, `rawContentAllowed`, `selectedReadHashIsProof`, and `shadowBindingIsProofEvidence` stay locked",
  "Self-development workflow command `publicCommandOnly` and `stepModeOnly` stay true; `proofEvidence`, `canExecuteAgent`, `canExecuteCommand`, `canPatchLedger`, `canWriteLedger`, `canWriteVerdict`, `canWriteProofArtifacts`, `canCloseObligationsByCommand`, `canMutateBaselineRunInputs`, `canValidateCommandOutput`, `canValidateDiff`, `canInvokeContinuousIntegration`, `rawContentIncluded`, and `rawContentAllowed` stay locked false",
  "finalCanFinalize",
  "metadata verifier cannot finalize completion",
  "metadata cannot validate real diff",
  "metadata cannot execute command",
  "metadata cannot execute agent",
  "metadata cannot validate command output",
  "metadata cannot invoke Continuous Integration",
  "metadata cannot read Continuous Integration logs",
  "metadata cannot validate Continuous Integration output",
  "metadata cannot patch ledger",
  "metadata cannot write proof artifacts",
  "metadata cannot close obligations",
  "metadata cannot finalize completion"
] as const;

const CURRENT_PROGRESS_COVERAGE = [
  "proof kernel and sidecar runtime are the stable core",
  "review norm packs exist for the current software, data-analysis review, and paper-writing review domains",
  "project-development feedback now has v0.77 through v0.99 current technical solution coverage",
  "project-development feedback now has v0.77 through v0.99 current technical solution coverage, including v0.99 Narrow Public Self-development Workflow Command metadata after v0.98 Controlled Proof Re-evaluation Integration preview metadata",
  "v0.100 is v1 hardening and dogfood release for the existing v0.99 command surface",
  "self-development workflow dogfood fixture covers prepare_agent_work, intake_agent_result, admit_evidence, blocked reevaluate_proof, helper-injected reevaluate_proof, and local preview reevaluate_proof",
  "v1.0-rc2 is product hardening for explicit safe local proof preview input on the existing self-development workflow release surface",
  "release marker, self-development examples, dogfood demo, README quickstart, and release-surface doc test exist for v1.0-rc2",
  "v1.0-internal is release closure for single-maintainer internal use",
  "the v0.83 through v0.87 limited real observed-state chain covers requested path metadata observation, selected evidence reading, binding candidate classification, host-facing feedback loop, and binding dry run; v0.88 adds the non-binding approval gate, v0.89 adds shadow binding record and builder metadata, v0.90 adds shadow ledger binding integration preview metadata, v0.91 adds sidecar-visible shadow binding artifact metadata, v0.92 adds guarded adapter-level loop entry metadata, v0.93 adds guarded public command output, v0.94 adds runtime admission envelope metadata, v0.95 adds JSON-first agent work packet metadata plus deterministic prompt projection, v0.96 adds structured agent result intake plus post-work observation reconciliation, v0.97 adds proof-owned evidence admission set metadata, v0.98 adds controlled proof re-evaluation preview metadata, and v0.99 adds explicit self-development workflow command step-mode metadata while still not providing proof-owned evidence binding",
  "benchmark totals remain stable at software `6/2/3/1` and cross-domain `23/4/18/1`",
  "production host resume runtime integration is not implemented",
  "proof-runtime controlled scaffold verifier is not implemented",
  "production active runtime loop is not implemented",
  "ledger writing from project-development feedback is not implemented",
  "obligation closure from project-development feedback is not implemented",
  "real command output validation is not implemented",
  "real Continuous Integration log reading is not implemented",
  "real Continuous Integration output validation is not implemented",
  "feedback metadata as proof evidence is not implemented",
  "selected-read hash metadata as proof evidence is not implemented",
  "candidate metadata as proof evidence is not implemented",
  "controlled scaffold metadata as proof evidence is not implemented",
  "dry-run metadata as proof evidence is not implemented",
  "source-pack metadata as proof evidence is not implemented",
  "alignment metadata as proof evidence is not implemented",
  "dogfood v2 metadata as proof evidence is not implemented",
  "context budget metadata as proof evidence is not implemented",
  "metadata verifier output as proof evidence is not implemented",
  "metadata verifier completion finalization is not implemented"
] as const;

const NEXT_DIRECTION_COVERAGE = [
  "v1.0-internal release closure",
  "local preview boundary",
  "Controlled Proof Re-evaluation Integration preview metadata",
  "packet, prompt, result intake, observation reconciliation, admission set, admitted pointer metadata, projected evidence input metadata, controlled proof re-evaluation preview metadata, self-development workflow command metadata, local preview output, and public command output metadata are not proof evidence",
  "keep v0.96 packet, prompt, result intake, observation reconciliation, observed metadata, v0.97 admission set metadata, admitted pointer metadata, v0.98 controlled proof re-evaluation preview metadata, v0.99 self-development workflow command metadata, local preview output, and public command output metadata as compact metadata, command output, or preview input only",
  "v0.97 `proofAdmissionReady` is a gate, not admission by itself",
  "v0.97 admission set metadata, v0.98 projected evidence input metadata, and v0.99 command output metadata must remain separate from proof evidence binding, ledger patching, ledger writing, proof artifact writing, adapter or command obligation closure, and baseline RunInputs mutation",
  "not real Continuous Integration invocation",
  "not real Continuous Integration log reading",
  "not real Continuous Integration output validation",
  "not command execution",
  "not real command output validation",
  "not real diff validation",
  "not proof evidence binding",
  "not proof-runtime evidence admission",
  "not baseline RunInputs mutation",
  "not ledger patching or ledger writing",
  "not production proof re-evaluation that writes proof artifacts",
  "no bulk file reading",
  "no proof artifact writing",
  "no obligation closure",
  "future general file reading adapter only after proof-owned binding boundaries are locked",
  "future command execution adapter only after verification command observation policy has an approved proof-owned consumer",
  "future diff validation adapter only after deterministic diff evidence policy has an approved proof-owned consumer",
  "future Continuous Integration status adapter only after declared status pointers are isolated",
  "production active runtime loop only after adapter safety, proof-owned handoff, and candidate metadata boundaries stay non-proof"
] as const;

const SIDECAR_RUNTIME_COVERAGE = [
  "task.json manifest workflow",
  "manifest-based run initialization",
  "before capture",
  "after capture",
  "verification capture",
  "check run",
  "legacy workflow support",
  "no-mutation workflow",
  "controlled mutation workflow",
  "command line workflow",
  "file-run workflow",
  "sidecar file command path",
  "sidecar input validation",
  "sidecar output validation",
  "process exit code is not proof verdict",
  "evidence pointer containment",
  "denied path behavior",
  "lazy evidence content loading",
  "context bundle blocking-only mode",
  "context bundle full-cards mode",
  "raw content exclusion in context bundle",
  "data-analysis-review-v0 review-only behavior",
  "paper-writing-review-v0 review-only behavior",
  "claim map compact contract",
  "citation map compact contract",
  "generic claim binding behavior",
  "norm-review-result audit artifact",
  "feedback-to-norm-proposal advisory artifact",
  "enforcement result diagnostic output",
  "repair request next-action behavior",
  "open-obligations-summary diagnostic output",
  "context cost telemetry approximate deterministic accounting",
  "artifact validation metadata contract validation output"
] as const;

const README_CURRENT_SOLUTION_COVERAGE = [
  "Current Technical Solution Snapshot",
  "detachable sidecar proof kernel plus review benchmarks",
  "proof-runtime",
  "contract-level",
  "metadata-only",
  "test-harness",
  "source-pack",
  "proposal-only",
  "adapter",
  "adapter-level",
  "policy",
  "documentation-lock",
  "v0.77 through v0.99 project-development feedback work is the current technical solution chain",
  "v0.83 through v0.87 form a limited real observed-state chain",
  "verdict.json and ledger.json remain the proof truth surfaces",
  "report.md, run-trace.jsonl, context-bundle.json, norm-review-result.json, feedback-to-norm-proposal.json, sidecar-result.json, project-development feedback metadata, selected-read metadata, candidate metadata, feedback metadata, dry-run metadata, approval-gate metadata, shadow binding metadata, shadow ledger binding metadata, sidecar shadow binding artifact metadata, guarded project-development loop entry metadata, guarded project-development public command output, runtime admission envelope metadata, agent work packet metadata, prompt projection metadata, agent result intake metadata, post-work reconciliation metadata, admission set metadata, admitted pointer metadata, controlled proof re-evaluation preview metadata, self-development workflow command metadata, public command output metadata, and hash metadata are not proof evidence",
  "RunInputs remains frozen to runId, taskText, taskAllowsMutation, and evidences",
  "Public artifact paths remain unchanged",
  "software benchmark total remains 6/2/3/1",
  "cross-domain benchmark total remains 23/4/18/1",
  "v0.84 adds selected evidence reading after v0.83 inventory acceptance",
  "v0.86 adds a minimal active host feedback loop",
  "v0.87 adds a proof-owned binding dry run",
  "v0.88 consumes v0.87 dry-run result and audit metadata",
  "v0.89 consumes v0.88 approval-gate metadata",
  "v0.90 consumes v0.89 shadow binding metadata",
  "v0.77 through v0.82 project-development feedback work is the current metadata chain",
  "proof-owned binding dry run",
  "proof-owned binding approval gate",
  "shadow binding record and builder",
  "sidecar shadow binding artifact output metadata",
  "guarded project-development loop entry metadata",
  "guarded project-development public command entry",
  "runtime admission envelope metadata",
  "agent work packet metadata",
  "prompt projection metadata",
  "self-development workflow command metadata",
  "public command output metadata",
  "v0.96 does not execute an agent",
  "validate command output",
  "validate real diff content",
  "invoke Continuous Integration",
  "production active runtime loop",
  "v1 Self-development Quickstart",
  "NormProof v1 is an agent-assisted self-development proof workflow bridge",
  "examples/self-development-v1/README.md",
  "docs/releases/v1.md",
  "docs/dogfood/v1-self-development-demo.md",
  "Admission does not make evidence proof",
  "command-line `reevaluate_proof` stays blocked when neither injected proof runtime helpers nor explicit safe `localPreviewInput` are supplied",
  "Project-development Self-development v1 Workflow",
  "`project-development:self-dev`",
  "`prepare_agent_work`",
  "`intake_agent_result`",
  "`admit_evidence`",
  "`reevaluate_proof`",
  "external agent work happens outside NormProof",
  "command-line `reevaluate_proof` remains blocked when proof runtime helpers and `localPreviewInput` are both missing",
  "The local preview path reads only files listed in `readerPolicy.allowedRelativePaths` under a safe relative `evidenceBaseDir`",
  "v0.99 command output is not proof evidence",
  "v0.98 preview metadata does not replace proof artifacts",
  "v1 Limitations",
  "no automatic agent execution",
  "no shell command execution",
  "no proof artifact writing from the self-development command",
  "no ledger patching",
  "no obligation closure by command logic",
  "no long-running background process",
  "no production active runtime loop"
] as const;

const STRUCTURE_CURRENT_SOLUTION_COVERAGE = [
  "Current Technical Solution Documentation Lock",
  "adapter-level",
  "v0.77 through v0.99 is the current technical solution chain",
  "v0.83 through v0.87 form a limited real observed-state chain",
  "v0.77 through v0.82 project-development feedback work is a metadata chain",
  "v0.85",
  "v0.86",
  "v0.87",
  "v0.88",
  "v0.89",
  "v0.90",
  "v0.91",
  "v0.92",
  "v0.93",
  "v0.94",
  "v0.95",
  "v0.96",
  "v0.97",
  "v0.98",
  "v0.99",
  "v1.0-rc2 adds explicit safe local proof preview input for `reevaluate_proof`",
  "v1.0-internal records the internal release marker, recurring runbook, and first dogfood run gate",
  "does not implement real command execution, real file scanning, real file reading, real diff validation, or real Continuous Integration invocation",
  "read Continuous Integration logs, validate Continuous Integration output",
  "metadata cannot write ledger, close obligations, or finalize completion",
  "verdict.json and ledger.json stay the proof truth surfaces",
  "proof-owned binding dry run",
  "proof-owned binding approval gate",
  "shadow binding record and builder",
  "shadow ledger binding integration",
  "sidecar shadow binding artifact output",
  "guarded loop entry metadata",
  "guarded project-development public command entry",
  "Narrow Public Self-development Workflow Command",
  "runtime admission envelope metadata",
  "agent work packet metadata",
  "prompt projection metadata",
  "agent result intake metadata",
  "post-work reconciliation metadata",
  "admission set metadata",
  "admitted pointer metadata",
  "Agent Work Packet plus Prompt Projection",
  "Agent Result Intake plus Post-work Observation Reconciliation",
  "JSON packet is truth",
  "prompt text is deterministic projection",
  "Missing post-work observation keeps the reconciliation out of later admission readiness",
  "real command output validation",
  "real Continuous Integration log reading",
  "real Continuous Integration output validation",
  "not proof evidence binding"
] as const;

const LEGACY_INDEX_CURRENT_STATUS_COVERAGE = [
  "old planning snapshot",
  "v0.77 through v0.91 current technical solution chain",
  "v0.83 through v0.87 是 limited real observed-state chain",
  "v0.84 selected evidence reader adapter",
  "v0.85 proof-owned evidence binding candidate rule",
  "v0.86 minimal active host feedback loop",
  "v0.87 proof-owned binding dry run",
  "v0.88 proof-owned binding approval gate",
  "v0.89 shadow binding record and builder",
  "v0.90 shadow ledger binding integration",
  "v0.91 sidecar shadow binding artifact output",
  "proof-owned binding dry run",
  "proof-owned binding approval gate",
  "shadow binding record and builder",
  "guarded project-development loop entry",
  "not real Continuous Integration invocation",
  "real command output validation",
  "real Continuous Integration log reading",
  "real Continuous Integration output validation",
  "not production active runtime loop"
] as const;

const RESERVED_TERM_CODE_POINTS = [
  [115, 101, 114, 118, 101, 114],
  [100, 97, 101, 109, 111, 110],
  [100, 97, 116, 97, 32, 115, 116, 111, 114, 101, 32, 115, 101, 114, 118, 105, 99, 101],
  [117, 115, 101, 114, 32, 105, 110, 116, 101, 114, 102, 97, 99, 101],
  [110, 101, 116, 119, 111, 114, 107, 32, 115, 101, 114, 118, 105, 99, 101],
  [104, 101, 97, 118, 121, 32, 100, 101, 112, 101, 110, 100, 101, 110, 99, 121],
  [114, 101, 97, 108, 32, 104, 111, 115, 116, 32, 114, 101, 115, 117, 109, 101, 32, 112, 114, 111, 116, 111, 99, 111, 108],
  [114, 117, 110, 116, 105, 109, 101, 32, 118, 101, 114, 105, 102, 105, 101, 114, 32, 102, 111, 114, 32, 99, 111, 110, 116, 114, 111, 108, 108, 101, 100, 32, 115, 99, 97, 102, 102, 111, 108, 100]
].map((codePoints) => String.fromCodePoint(...codePoints));

const FORBIDDEN_TEST_SETUP_PATTERNS = [
  ["test", "benchmark", "generated"].join("/"),
  ["benchmark", "runners"].join("/"),
  ["runSoftware", "SidecarBenchmark"].join(""),
  ["runCross", "DomainBenchmark"].join("")
] as const;

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

describe("current implementation system map", () => {
  it("documents every required current-state section", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    for (const section of REQUIRED_SECTIONS) {
      expect(map).toContain(`## ${section}`);
    }
  });

  it("names the main implemented surfaces and boundary levels", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    for (const level of REQUIRED_LEVELS) {
      expect(map).toContain(level);
    }
    for (const surface of REQUIRED_IMPLEMENTED_SURFACES) {
      expect(map).toContain(surface);
    }
  });

  it("locks proof truth and metadata-only boundaries", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    expect(map).toContain("host claim is not proof");
    expect(map).toContain("blocking obligations cannot be satisfied by host final answer alone");
    expect(map).toContain("RunInputs remains frozen to runId, taskText, taskAllowsMutation, and evidences");

    for (const boundary of METADATA_PROOF_BOUNDARIES) {
      expect(map).toContain(boundary);
    }
    expect(map).toContain("metadata verifier cannot finalize completion");
  });

  it("documents the v0.72 through v0.82 project-development metadata chain", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    for (const requiredText of METADATA_CHAIN_COVERAGE) {
      expect(map).toContain(requiredText);
    }
  });

  it("documents current progress and the safe next direction", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    for (const requiredText of CURRENT_PROGRESS_COVERAGE) {
      expect(map).toContain(requiredText);
    }
    for (const requiredText of NEXT_DIRECTION_COVERAGE) {
      expect(map).toContain(requiredText);
    }
  });

  it("documents the wider sidecar runtime cleanup coverage", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    for (const requiredText of SIDECAR_RUNTIME_COVERAGE) {
      expect(map).toContain(requiredText);
    }
  });

  it("keeps adjacent current technical solution docs aligned", async () => {
    const readme = await readFile(README_PATH, "utf8");
    const structure = await readFile(STRUCTURE_PATH, "utf8");
    const legacyIndex = await readFile(LEGACY_DIRECTION_INDEX_PATH, "utf8");

    for (const requiredText of README_CURRENT_SOLUTION_COVERAGE) {
      expect(readme).toContain(requiredText);
    }
    for (const requiredText of STRUCTURE_CURRENT_SOLUTION_COVERAGE) {
      expect(structure).toContain(requiredText);
    }
    for (const requiredText of LEGACY_INDEX_CURRENT_STATUS_COVERAGE) {
      expect(legacyIndex).toContain(requiredText);
    }
  });

  it("names explicitly not implemented areas", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");
    const sectionStart = map.indexOf("## What Is Explicitly Not Implemented");
    expect(sectionStart).toBeGreaterThanOrEqual(0);
    const notImplementedSection = map.slice(sectionStart);

    for (const area of NOT_IMPLEMENTED_AREAS) {
      expect(notImplementedSection).toContain(area);
    }
  });

  it("keeps benchmark totals stable without hidden benchmark setup", async () => {
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);
    const testSource = await readFile(THIS_TEST_PATH, "utf8");

    expect(softwareSummary).toMatchObject({ totalCaseCount: 6, provenCount: 2, notProvenCount: 3, failedCount: 1 });
    expect(crossDomainSummary).toMatchObject({ totalCaseCount: 23, provenCount: 4, notProvenCount: 18, failedCount: 1 });

    for (const pattern of FORBIDDEN_TEST_SETUP_PATTERNS) {
      expect(testSource).not.toContain(pattern);
    }
  });

  it("keeps the new document free of reserved terms", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    for (const term of RESERVED_TERM_CODE_POINTS) {
      expect(map.includes(term), `${SYSTEM_MAP_PATH} must not contain a reserved term`).toBe(false);
    }
  });
});
