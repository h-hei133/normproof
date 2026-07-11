import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  type ControlledScaffoldDryRunPacketInput,
  type ControlledScaffoldIntakeInput,
  type ControlledScaffoldResumeInput,
  type ControlledScaffoldReviewSummaryInput,
  type ControlledScaffoldRuntimeRunResult,
  type EvidenceHandoffBundle,
  type GateFeedbackItem,
  type GateFeedbackPacket,
  type HostFeedbackRetrySubmission,
  type HostFeedbackSession,
  type HostFeedbackStepResult,
  type HostFeedbackStepSubmission,
  type HostObservationIntakeEnvelope,
  type HostObservationIntakeConsistencyAuditResult,
  type HostObservationLinkAuditResult,
  type HostResumeProtocolResult,
  type HostResumeResponseConsistencyAuditResult,
  type HostResumeResponseEnvelope,
  type HostResumeSessionEnvelope,
  type HostResumePolicy,
  type HostStepRequest,
  type LoopStateSnapshot,
  type NormSourcePack,
  type ProjectDevelopmentActiveIntegrationDecisionResult,
  type ProjectDevelopmentActiveIntegrationDesignProposalResult,
  type ProjectDevelopmentControlledActiveIntegrationScaffoldResult,
  type ProjectDevelopmentFeedbackContextPacket,
  type ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  type ProjectDevelopmentEvidenceAdapterBridgeInput,
  type ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  type ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor,
  type ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult,
  type ProjectDevelopmentControlledScaffoldMetadataVerifierInput,
  type ProjectDevelopmentControlledScaffoldMetadataVerifierIssue,
  type ProjectDevelopmentControlledScaffoldMetadataVerifierResult,
  type ProjectDevelopmentFeedbackProfile,
  type ProjectDevelopmentProfileSourceAlignmentAuditResult,
  type ProjectDevelopmentProfileSourceAlignmentProposal,
  type ProjectDevelopmentSourceBackedDogfoodScenarioV2Result,
  type ProjectDevelopmentHostAdapterInvocationResult,
  type ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult,
  type AdmittedEvidencePointer,
  type DeterministicDiffEvidencePolicy,
  type DeterministicDiffPointerDescriptor,
  type DeterministicDiffReadinessResult,
  type DeterministicDiffPolicyAuditResult,
  type VerificationCommandObservationPolicy,
  type VerificationCommandObservationDescriptor,
  type VerificationCommandReadinessResult,
  type VerificationCommandPolicyAuditResult,
  type ContinuousIntegrationStatusPointerPolicy,
  type ContinuousIntegrationStatusPointerDescriptor,
  type ContinuousIntegrationStatusReadinessResult,
  type ContinuousIntegrationStatusPolicyAuditResult,
  type ReadOnlyWorkspaceInventoryAdapterPolicy,
  type ReadOnlyWorkspaceInventoryAdapterRequest,
  type ReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryItem,
  type ReadOnlyWorkspaceInventorySafetyAuditResult,
  type ProjectDevelopmentRuntimeSafetyReadinessResult,
  type ShadowLedgerBindingAuditResult,
  type ShadowLedgerBindingPolicy,
  type ShadowLedgerBindingResult,
  type ShadowObligationProjection,
  type SidecarShadowBindingArtifact,
  type SidecarShadowBindingArtifactAuditResult,
  type SidecarShadowBindingArtifactPolicy,
  type SidecarShadowBindingArtifactSummary,
  type GuardedLoopEntryAudit,
  type GuardedLoopEntryPolicy,
  type GuardedLoopEntryResult,
  type GuardedLoopEntryStageSummary,
  type GuardedCommandEntryAudit,
  type GuardedCommandEntryInput,
  type GuardedCommandEntryOutput,
  type GuardedCommandEntryOutputSummary,
  type GuardedCommandEntryPolicy,
  type RepairInstruction,
  type WorkspaceObservationDryRunResult,
  type WorkspaceObservationInventoryItem,
  type WorkspaceObservationPolicy,
  type WorkspaceObservationRequest,
  type ProofOwnedEvidenceAdmissionAudit,
  type ProofOwnedEvidenceAdmissionInput,
  type ProofOwnedEvidenceAdmissionPolicy,
  type ProofOwnedEvidenceAdmissionSet,
  type RejectedEvidenceAdmissionItem
} from "../../src/contracts/index.js";

const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const THIS_TEST_PATH = "test/contracts/project-development-feedback-capability-map.test.ts";
const STRUCTURE_PATH = "STRUCTURE.md";
const ARCHITECTURE_BOUNDARY_TEST_PATH = "test/core/architecture-boundaries.test.ts";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";

type HasExport<T> = T;
type _HostStepRequestExport = HasExport<HostStepRequest>;
type _GateFeedbackPacketExport = HasExport<GateFeedbackPacket>;
type _GateFeedbackItemExport = HasExport<GateFeedbackItem>;
type _RepairInstructionExport = HasExport<RepairInstruction>;
type _LoopStateSnapshotExport = HasExport<LoopStateSnapshot>;
type _HostResumePolicyExport = HasExport<HostResumePolicy>;
type _ProjectDevelopmentFeedbackProfileExport = HasExport<ProjectDevelopmentFeedbackProfile>;
type _ProjectDevelopmentProfileSourceAlignmentProposalExport = HasExport<ProjectDevelopmentProfileSourceAlignmentProposal>;
type _ProjectDevelopmentProfileSourceAlignmentAuditResultExport = HasExport<ProjectDevelopmentProfileSourceAlignmentAuditResult>;
type _ProjectDevelopmentFeedbackContextPacketExport = HasExport<ProjectDevelopmentFeedbackContextPacket>;
type _ProjectDevelopmentEvidenceAdapterBridgeInputExport = HasExport<ProjectDevelopmentEvidenceAdapterBridgeInput>;
type _ProjectDevelopmentEvidenceAdapterBridgePlanResultExport = HasExport<ProjectDevelopmentEvidenceAdapterBridgePlanResult>;
type _ProjectDevelopmentEvidenceAdapterBridgeAuditResultExport = HasExport<ProjectDevelopmentEvidenceAdapterBridgeAuditResult>;
type _ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorExport = HasExport<ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor>;
type _ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResultExport =
  HasExport<ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult>;
type _ProjectDevelopmentControlledScaffoldMetadataVerifierInputExport =
  HasExport<ProjectDevelopmentControlledScaffoldMetadataVerifierInput>;
type _ProjectDevelopmentControlledScaffoldMetadataVerifierIssueExport =
  HasExport<ProjectDevelopmentControlledScaffoldMetadataVerifierIssue>;
type _ProjectDevelopmentControlledScaffoldMetadataVerifierResultExport =
  HasExport<ProjectDevelopmentControlledScaffoldMetadataVerifierResult>;
type _ReadOnlyWorkspaceInventoryAdapterPolicyExport = HasExport<ReadOnlyWorkspaceInventoryAdapterPolicy>;
type _ReadOnlyWorkspaceInventoryAdapterRequestExport = HasExport<ReadOnlyWorkspaceInventoryAdapterRequest>;
type _ReadOnlyWorkspaceInventoryItemExport = HasExport<ReadOnlyWorkspaceInventoryItem>;
type _ReadOnlyWorkspaceInventoryAdapterResultExport = HasExport<ReadOnlyWorkspaceInventoryAdapterResult>;
type _ReadOnlyWorkspaceInventorySafetyAuditResultExport = HasExport<ReadOnlyWorkspaceInventorySafetyAuditResult>;
type _HostFeedbackSessionExport = HasExport<HostFeedbackSession>;
type _HostFeedbackStepSubmissionExport = HasExport<HostFeedbackStepSubmission>;
type _HostFeedbackStepResultExport = HasExport<HostFeedbackStepResult>;
type _HostFeedbackRetrySubmissionExport = HasExport<HostFeedbackRetrySubmission>;
type _HostResumeSessionEnvelopeExport = HasExport<HostResumeSessionEnvelope>;
type _HostResumeResponseEnvelopeExport = HasExport<HostResumeResponseEnvelope>;
type _HostResumeProtocolResultExport = HasExport<HostResumeProtocolResult>;
type _HostResumeResponseConsistencyAuditResultExport = HasExport<HostResumeResponseConsistencyAuditResult>;
type _HostObservationIntakeEnvelopeExport = HasExport<HostObservationIntakeEnvelope>;
type _HostObservationLinkAuditResultExport = HasExport<HostObservationLinkAuditResult>;
type _HostObservationIntakeConsistencyAuditResultExport = HasExport<HostObservationIntakeConsistencyAuditResult>;
type _WorkspaceObservationPolicyExport = HasExport<WorkspaceObservationPolicy>;
type _WorkspaceObservationRequestExport = HasExport<WorkspaceObservationRequest>;
type _WorkspaceObservationInventoryItemExport = HasExport<WorkspaceObservationInventoryItem>;
type _WorkspaceObservationDryRunResultExport = HasExport<WorkspaceObservationDryRunResult>;
type _EvidenceHandoffBundleExport = HasExport<EvidenceHandoffBundle>;
type _ProjectDevelopmentSourceBackedDogfoodScenarioV2ResultExport = HasExport<ProjectDevelopmentSourceBackedDogfoodScenarioV2Result>;
type _ProjectDevelopmentActiveIntegrationDecisionResultExport = HasExport<ProjectDevelopmentActiveIntegrationDecisionResult>;
type _ProjectDevelopmentActiveIntegrationDesignProposalResultExport =
  HasExport<ProjectDevelopmentActiveIntegrationDesignProposalResult>;
type _ProjectDevelopmentHostAdapterInvocationResultExport = HasExport<ProjectDevelopmentHostAdapterInvocationResult>;
type _ProjectDevelopmentRuntimeSafetyReadinessResultExport = HasExport<ProjectDevelopmentRuntimeSafetyReadinessResult>;
type _ShadowLedgerBindingPolicyExport = HasExport<ShadowLedgerBindingPolicy>;
type _ShadowObligationProjectionExport = HasExport<ShadowObligationProjection>;
type _ShadowLedgerBindingResultExport = HasExport<ShadowLedgerBindingResult>;
type _ShadowLedgerBindingAuditResultExport = HasExport<ShadowLedgerBindingAuditResult>;
type _SidecarShadowBindingArtifactPolicyExport = HasExport<SidecarShadowBindingArtifactPolicy>;
type _SidecarShadowBindingArtifactSummaryExport = HasExport<SidecarShadowBindingArtifactSummary>;
type _SidecarShadowBindingArtifactExport = HasExport<SidecarShadowBindingArtifact>;
type _SidecarShadowBindingArtifactAuditResultExport = HasExport<SidecarShadowBindingArtifactAuditResult>;
type _GuardedLoopEntryPolicyExport = HasExport<GuardedLoopEntryPolicy>;
type _GuardedLoopEntryStageSummaryExport = HasExport<GuardedLoopEntryStageSummary>;
type _GuardedLoopEntryResultExport = HasExport<GuardedLoopEntryResult>;
type _GuardedLoopEntryAuditExport = HasExport<GuardedLoopEntryAudit>;
type _GuardedCommandEntryPolicyExport = HasExport<GuardedCommandEntryPolicy>;
type _GuardedCommandEntryInputExport = HasExport<GuardedCommandEntryInput>;
type _GuardedCommandEntryOutputSummaryExport = HasExport<GuardedCommandEntryOutputSummary>;
type _GuardedCommandEntryOutputExport = HasExport<GuardedCommandEntryOutput>;
type _GuardedCommandEntryAuditExport = HasExport<GuardedCommandEntryAudit>;
type _ProjectDevelopmentControlledActiveIntegrationScaffoldResultExport =
  HasExport<ProjectDevelopmentControlledActiveIntegrationScaffoldResult>;
type _ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResultExport = HasExport<ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult>;
type _ProofOwnedEvidenceAdmissionPolicyExport = HasExport<ProofOwnedEvidenceAdmissionPolicy>;
type _ProofOwnedEvidenceAdmissionInputExport = HasExport<ProofOwnedEvidenceAdmissionInput>;
type _ProofOwnedEvidenceAdmissionSetExport = HasExport<ProofOwnedEvidenceAdmissionSet>;
type _AdmittedEvidencePointerExport = HasExport<AdmittedEvidencePointer>;
type _RejectedEvidenceAdmissionItemExport = HasExport<RejectedEvidenceAdmissionItem>;
type _ProofOwnedEvidenceAdmissionAuditExport = HasExport<ProofOwnedEvidenceAdmissionAudit>;
type _DeterministicDiffEvidencePolicyExport = HasExport<DeterministicDiffEvidencePolicy>;
type _DeterministicDiffPointerDescriptorExport = HasExport<DeterministicDiffPointerDescriptor>;
type _DeterministicDiffReadinessResultExport = HasExport<DeterministicDiffReadinessResult>;
type _DeterministicDiffPolicyAuditResultExport = HasExport<DeterministicDiffPolicyAuditResult>;
type _VerificationCommandObservationPolicyExport = HasExport<VerificationCommandObservationPolicy>;
type _VerificationCommandObservationDescriptorExport = HasExport<VerificationCommandObservationDescriptor>;
type _VerificationCommandReadinessResultExport = HasExport<VerificationCommandReadinessResult>;
type _VerificationCommandPolicyAuditResultExport = HasExport<VerificationCommandPolicyAuditResult>;
type _ContinuousIntegrationStatusPointerPolicyExport = HasExport<ContinuousIntegrationStatusPointerPolicy>;
type _ContinuousIntegrationStatusPointerDescriptorExport = HasExport<ContinuousIntegrationStatusPointerDescriptor>;
type _ContinuousIntegrationStatusReadinessResultExport = HasExport<ContinuousIntegrationStatusReadinessResult>;
type _ContinuousIntegrationStatusPolicyAuditResultExport = HasExport<ContinuousIntegrationStatusPolicyAuditResult>;
type _ControlledScaffoldIntakeInputExport = HasExport<ControlledScaffoldIntakeInput>;
type _ControlledScaffoldRuntimeRunResultExport = HasExport<ControlledScaffoldRuntimeRunResult>;
type _ControlledScaffoldResumeInputExport = HasExport<ControlledScaffoldResumeInput>;
type _ControlledScaffoldDryRunPacketInputExport = HasExport<ControlledScaffoldDryRunPacketInput>;
type _ControlledScaffoldReviewSummaryInputExport = HasExport<ControlledScaffoldReviewSummaryInput>;
type _NormSourcePackExport = HasExport<NormSourcePack>;

const REQUIRED_SECTIONS = [
  "Proof Kernel Capabilities",
  "Project-development Feedback Contract Capabilities",
  "Project-development Feedback Profile Capabilities",
  "Context Budget Policy Capability",
  "Packet Builder Capability",
  "Exchange Harness Capability",
  "Loop Harness Capability",
  "Adapter Boundary Capability",
  "Evidence Handoff Capability",
  "Adapter Shell Capability",
  "Self-development Dogfood Capability",
  "Active Integration Decision Capability",
  "Active Integration Design Proposal Capability",
  "Host Adapter Invocation Capability",
  "Host Resume Protocol Capability",
  "Active Integration Replay Capability",
  "Runtime Safety Readiness Capability",
  "Controlled Scaffold Capability Chain",
  "Controlled Scaffold Structure Lock",
  "Norm Source Capability",
  "Next Technical Direction",
  "Explicitly Not Implemented Capabilities"
] as const;

const IMPLEMENTED_CAPABILITIES = [
  "HostStepRequest",
  "GateFeedbackPacket",
  "GateFeedbackItem",
  "RepairInstruction",
  "LoopStateSnapshot",
  "HostResumePolicy",
  "ProjectDevelopmentFeedbackProfile",
  "ContextBudgetPolicy",
  "ProjectDevelopmentFeedbackContextPacket",
  "explicit Key-Value Cache friendly context policy",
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
  "ProjectDevelopmentSourceBackedDogfoodScenarioV2",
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
  "ProjectDevelopmentActiveIntegrationReplayHarness",
  "ProjectDevelopmentRuntimeSafetyReadinessGate",
  "ProjectDevelopmentControlledActiveIntegrationScaffold",
  "ControlledScaffoldMetadataVerifier",
  "read-only workspace inventory adapter contract",
  "read-only workspace inventory adapter safety audit",
  "read-only workspace inventory adapter dry-run harness",
  "minimal real read-only workspace inventory adapter",
  "selected evidence reader adapter",
  "proof-owned evidence binding candidate rule",
  "minimal active host feedback loop",
  "proof-owned binding dry run",
  "proof-owned binding approval gate",
  "proof-owned shadow binding record",
  "shadow binding builder",
  "shadow ledger binding integration",
  "sidecar shadow binding artifact output",
  "guarded project-development loop entry",
  "guarded project-development public command entry",
  "Proof-owned Evidence Admission Set",
  "Controlled Proof Re-evaluation Integration",
  "Narrow Public Self-development Workflow Command",
  "v1 self-development workflow",
  "proof-owned evidence pointer handoff contract",
  "proof-owned evidence pointer handoff builder",
  "proof-owned evidence pointer handoff audit",
  "proof-owned evidence pointer handoff upstream consistency audit",
  "deterministic diff evidence policy contract",
  "deterministic diff evidence readiness builder",
  "deterministic diff evidence policy audit",
  "verification command observation policy contract",
  "verification command observation readiness builder",
  "verification command observation policy audit",
  "Continuous Integration status pointer policy contract",
  "Continuous Integration status readiness builder",
  "Continuous Integration status policy audit",
  "ControlledScaffoldIntake",
  "ControlledScaffoldRuntimeRun",
  "ControlledScaffoldResume",
  "ControlledScaffoldDryRunPacket",
  "ControlledScaffoldReviewSummary",
  "software-development source pack",
  "project-development profile source alignment",
  "project-development profile source alignment link audit"
] as const;

const NOT_IMPLEMENTED_CAPABILITIES = [
  "production host resume runtime integration",
  "proof-runtime controlled scaffold verifier",
  "production active runtime loop",
  "proof-owned evidence binding",
  "ledger writing",
  "obligation closure",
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

const ALLOWED_LEVELS = [
  "proof-runtime",
  "adapter-level",
  "contract-level",
  "test-harness",
  "metadata-only",
  "source-pack",
  "documentation-lock",
  "not-implemented"
] as const;

const FORBIDDEN_WORDING = [
  [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
  [114, 111, 117, 116, 101],
  [21442, 32771],
  [23398, 20064],
  [20854, 20182, 20179, 24211, 21517],
  [114, 101, 97, 108, 32, 104, 111, 115, 116, 32, 114, 101, 115, 117, 109, 101, 32, 112, 114, 111, 116, 111, 99, 111, 108],
  [114, 117, 110, 116, 105, 109, 101, 32, 118, 101, 114, 105, 102, 105, 101, 114, 32, 102, 111, 114, 32, 99, 111, 110, 116, 114, 111, 108, 108, 101, 100, 32, 115, 99, 97, 102, 102, 111, 108, 100]
].map((codePoints) => String.fromCodePoint(...codePoints));

const RAW_CONTENT_SENTINELS = [
  [82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76],
  [72, 79, 83, 84, 95, 70, 73, 78, 65, 76, 95, 65, 78, 83, 87, 69, 82, 95, 83, 69, 78, 84, 73, 78, 69, 76],
  [82, 65, 87, 95, 70, 73, 76, 69, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76],
  [82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 82, 79, 87, 83, 95, 83, 69, 78, 84, 73, 78, 69, 76],
  [82, 65, 87, 95, 80, 65, 80, 69, 82, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76]
].map((codePoints) => String.fromCodePoint(...codePoints));

const FORBIDDEN_TEST_SETUP_PATTERNS = [
  ["test", "benchmark", "generated"].join("/"),
  ["benchmark", "runners"].join("/"),
  ["runSoftware", "SidecarBenchmark"].join(""),
  ["runCross", "DomainBenchmark"].join("")
] as const;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${escapeRegExp(capabilityName)}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

describe("project-development feedback capability map", () => {
  it("documents every required capability map section with the compact table contract", async () => {
    const map = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const tableHeader =
      "| Capability name | Owning files | Current level | Implemented status | Not implemented scope | Proof-surface boundary | Next-safe-use note |";

    for (const section of REQUIRED_SECTIONS) {
      expect(map).toContain(`## ${section}`);
    }
    expect(map).toContain(tableHeader);

    for (const level of ALLOWED_LEVELS) {
      expect(map).toContain(`| ${level} |`);
    }
  });

  it("marks existing project-development feedback capabilities as implemented", async () => {
    const map = await readFile(CAPABILITY_MAP_PATH, "utf8");

    for (const capability of IMPLEMENTED_CAPABILITIES) {
      expectCapabilityStatus(map, capability, "implemented");
    }
    expect(map).toContain("available with stated limits");
    expect(map).toContain("v1.0-rc2 is product hardening for explicit safe local proof preview input");
    expect(map).toContain("v1.0-internal is release closure for single-maintainer internal use");
    expect(map).toContain("internal marker, runbook, examples, dogfood demo, first-run record, README quickstart, release-surface doc tests");
    expect(map).toContain("four explicit modes");
    expect(map).toContain("command-line reevaluate_proof remains blocked when proof runtime helpers and local preview input are both missing");
    expect(map).toContain("admission, command output metadata, dogfood metadata, and v0.98 preview metadata stay outside proof evidence");
    expect(map).toContain("local preview output");
  });

  it("marks explicit duplicate-work targets as not implemented", async () => {
    const map = await readFile(CAPABILITY_MAP_PATH, "utf8");

    for (const capability of NOT_IMPLEMENTED_CAPABILITIES) {
      expectCapabilityStatus(map, capability, "not implemented");
    }
    expect(map).toContain("no file body reading");
    expect(map).toContain("no proof artifact writing");
    expect(map).toContain("no obligation closure");
    expect(map).toContain("Metadata verifier output is not proof evidence and cannot finalize completion");
    expect(map).toContain("Continuous Integration status pointer policy contract");
    expect(map).toContain("not real Continuous Integration invocation");
    expect(map).toContain("not real Continuous Integration log reading");
    expect(map).toContain("not real Continuous Integration output validation");
    expect(map).toContain("not command execution");
    expect(map).toContain("not real command output validation");
    expect(map).toContain("proof-owned evidence binding");
    expect(map).toContain("not ledger patching");
    expect(map).toContain("proof-owned binding dry run");
    expect(map).toContain("proof-owned shadow binding record");
    expect(map).toContain("shadow ledger binding integration");
    expect(map).toContain("guarded project-development loop entry");
    expect(map).toContain("selected-read hash metadata as proof evidence");
    expect(map).toContain("candidate metadata as proof evidence");
    expect(map).toContain("dry-run metadata as proof evidence");
  });

  it("keeps capability map text free of reserved wording and raw content sentinels", async () => {
    const map = await readFile(CAPABILITY_MAP_PATH, "utf8");

    for (const forbidden of FORBIDDEN_WORDING) {
      expect(map.includes(forbidden), `${CAPABILITY_MAP_PATH} must not contain reserved wording`).toBe(false);
    }
    for (const sentinel of RAW_CONTENT_SENTINELS) {
      expect(map.includes(sentinel), `${CAPABILITY_MAP_PATH} must not contain raw content sentinel text`).toBe(false);
    }
  });

  it("keeps key existing capability exports available from the central contract surface", () => {
    const expectedValueExports = [
      "validateHostStepRequest",
      "validateGateFeedbackPacket",
      "validateProjectDevelopmentFeedbackProfile",
      "validateProjectDevelopmentProfileSourceAlignment",
      "parseProjectDevelopmentProfileSourceAlignmentText",
      "auditProjectDevelopmentProfileSourceAlignmentLinks",
      "validateProjectDevelopmentFeedbackContextPacket",
      "buildProjectDevelopmentFeedbackContextPacket",
      "buildProjectDevelopmentFeedbackPacket",
      "runProjectDevelopmentFeedbackExchange",
      "runProjectDevelopmentFeedbackLoop",
      "validateHostFeedbackSession",
      "validateHostFeedbackStepSubmission",
      "validateHostFeedbackStepResult",
      "validateHostFeedbackRetrySubmission",
      "validateEvidenceHandoffBundle",
      "runProjectDevelopmentFeedbackAdapterShell",
      "runProjectDevelopmentDogfoodScenario",
      "runProjectDevelopmentSourceBackedDogfoodScenarioV2",
      "runProjectDevelopmentActiveIntegrationDecisionGate",
      "buildProjectDevelopmentActiveIntegrationDesignProposal",
      "validateProjectDevelopmentHostAdapterInvocation",
      "validateHostResumeSessionEnvelope",
      "validateHostResumeInstructionEnvelope",
      "validateHostResumeResponseEnvelope",
      "projectHostResumeProtocolResult",
      "auditHostResumeResponseConsistency",
      "validateHostObservationItem",
      "validateHostObservationIntakeEnvelope",
      "parseHostObservationIntakeEnvelopeText",
      "auditHostObservationIntakeLinks",
      "auditHostObservationIntakeConsistency",
      "validateWorkspaceObservationPolicy",
      "validateWorkspaceObservationRequest",
      "validateWorkspaceObservationInventoryItem",
      "validateWorkspaceObservationDryRunResult",
      "parseWorkspaceObservationPolicyText",
      "parseWorkspaceObservationRequestText",
      "auditWorkspaceObservationDryRun",
      "validateProjectDevelopmentEvidenceAdapterBridgePlanInput",
      "validateProjectDevelopmentEvidenceAdapterBridgePlanItem",
      "validateProjectDevelopmentEvidenceAdapterBridgePlanResult",
      "validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult",
      "parseProjectDevelopmentEvidenceAdapterBridgePlanInputText",
      "parseProjectDevelopmentEvidenceAdapterBridgePlanResultText",
      "parseProjectDevelopmentEvidenceAdapterBridgePlanAuditResultText",
      "buildProjectDevelopmentEvidenceAdapterBridgePlan",
      "auditProjectDevelopmentEvidenceAdapterBridgePlan",
      "validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor",
      "validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult",
      "auditProjectDevelopmentEvidenceAdapterBridgePointerDescriptors",
      "validateProjectDevelopmentControlledScaffoldMetadataVerifierInput",
      "validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue",
      "validateProjectDevelopmentControlledScaffoldMetadataVerifierResult",
      "parseProjectDevelopmentControlledScaffoldMetadataVerifierInputText",
      "parseProjectDevelopmentControlledScaffoldMetadataVerifierResultText",
      "verifyProjectDevelopmentControlledScaffoldMetadata",
      "validateReadOnlyWorkspaceInventoryAdapterPolicy",
      "validateReadOnlyWorkspaceInventoryAdapterRequest",
      "validateReadOnlyWorkspaceInventoryItem",
      "validateReadOnlyWorkspaceInventoryAdapterResult",
      "validateReadOnlyWorkspaceInventorySafetyAuditResult",
      "parseReadOnlyWorkspaceInventoryAdapterPolicyText",
      "parseReadOnlyWorkspaceInventoryAdapterRequestText",
      "parseReadOnlyWorkspaceInventoryAdapterResultText",
      "parseReadOnlyWorkspaceInventorySafetyAuditResultText",
      "auditReadOnlyWorkspaceInventoryAdapterSafety",
      "validateProofOwnedEvidenceBindingCandidatePolicy",
      "validateProofOwnedEvidenceBindingCandidateDescriptor",
      "validateProofOwnedEvidenceBindingCandidateResult",
      "validateProofOwnedEvidenceBindingCandidateAuditResult",
      "parseProofOwnedEvidenceBindingCandidatePolicyText",
      "parseProofOwnedEvidenceBindingCandidateDescriptorText",
      "parseProofOwnedEvidenceBindingCandidateResultText",
      "parseProofOwnedEvidenceBindingCandidateAuditResultText",
      "buildProofOwnedEvidenceBindingCandidateResult",
      "auditProofOwnedEvidenceBindingCandidates",
      "validateProofOwnedBindingDryRunPolicy",
      "validateProofOwnedBindingDryRunItem",
      "validateProofOwnedBindingDryRunResult",
      "validateProofOwnedBindingDryRunAuditResult",
      "validateProofOwnedBindingDryRunFeedbackLoopResultShape",
      "parseProofOwnedBindingDryRunPolicyText",
      "parseProofOwnedBindingDryRunItemText",
      "parseProofOwnedBindingDryRunResultText",
      "parseProofOwnedBindingDryRunAuditResultText",
      "buildProofOwnedBindingDryRunResult",
      "auditProofOwnedBindingDryRun",
      "validateProofOwnedEvidenceAdmissionPolicy",
      "validateProofOwnedEvidenceAdmissionInput",
      "validateProofOwnedEvidenceAdmissionSet",
      "validateAdmittedEvidencePointer",
      "validateRejectedEvidenceAdmissionItem",
      "validateProofOwnedEvidenceAdmissionAudit",
      "parseProofOwnedEvidenceAdmissionPolicyText",
      "parseProofOwnedEvidenceAdmissionInputText",
      "parseProofOwnedEvidenceAdmissionSetText",
      "buildProofOwnedEvidenceAdmissionSet",
      "auditProofOwnedEvidenceAdmissionSet",
      "validateControlledProofReevaluationPolicy",
      "validateControlledProofReevaluationInput",
      "validateControlledRunInputsAugmentation",
      "validateControlledProofReevaluationResult",
      "validateControlledProofReevaluationDelta",
      "validateControlledProofReevaluationAudit",
      "parseControlledProofReevaluationPolicyText",
      "parseControlledProofReevaluationInputText",
      "parseControlledProofReevaluationResultText",
      "buildControlledRunInputsAugmentation",
      "buildControlledProofReevaluationDelta",
      "auditControlledProofReevaluation",
      "validateSelfDevelopmentWorkflowCommandPolicy",
      "validateSelfDevelopmentWorkflowCommandInput",
      "validateSelfDevelopmentWorkflowCommandResult",
      "validateSelfDevelopmentWorkflowCommandAudit",
      "parseSelfDevelopmentWorkflowCommandPolicyText",
      "parseSelfDevelopmentWorkflowCommandInputText",
      "parseSelfDevelopmentWorkflowCommandResultText",
      "buildSelfDevelopmentWorkflowCommandResult",
      "auditSelfDevelopmentWorkflowCommand",
      "validateShadowLedgerBindingPolicy",
      "validateShadowObligationProjection",
      "validateShadowLedgerBindingItem",
      "validateShadowLedgerBindingResult",
      "validateShadowLedgerBindingAuditResult",
      "parseShadowLedgerBindingPolicyText",
      "parseShadowObligationProjectionText",
      "parseShadowLedgerBindingItemText",
      "parseShadowLedgerBindingResultText",
      "parseShadowLedgerBindingAuditResultText",
      "buildShadowLedgerBindingResult",
      "auditShadowLedgerBinding",
      "validateSidecarShadowBindingArtifactPolicy",
      "validateSidecarShadowBindingArtifactSummary",
      "validateSidecarShadowBindingArtifactSafety",
      "validateSidecarShadowBindingArtifact",
      "validateSidecarShadowBindingArtifactAuditResult",
      "parseSidecarShadowBindingArtifactPolicyText",
      "parseSidecarShadowBindingArtifactSummaryText",
      "parseSidecarShadowBindingArtifactText",
      "parseSidecarShadowBindingArtifactAuditResultText",
      "stringifySidecarShadowBindingArtifact",
      "buildSidecarShadowBindingArtifact",
      "auditSidecarShadowBindingArtifact",
      "validateGuardedLoopEntryPolicy",
      "validateGuardedLoopEntryStageSummary",
      "validateGuardedLoopEntryResult",
      "validateGuardedLoopEntryAudit",
      "buildGuardedLoopEntryResult",
      "auditGuardedLoopEntryResult",
      "validateGuardedCommandEntryPolicy",
      "validateGuardedCommandEntryInput",
      "validateGuardedCommandEntryOutput",
      "validateGuardedCommandEntryOutputSummary",
      "validateGuardedCommandEntryAudit",
      "buildGuardedCommandEntryOutput",
      "auditGuardedCommandEntryOutput",
      "stringifyGuardedCommandEntryOutput",
      "runProjectDevelopmentActiveIntegrationReplayHarness",
      "runProjectDevelopmentRuntimeSafetyReadinessGate",
      "runProjectDevelopmentControlledActiveIntegrationScaffold",
      "validateContinuousIntegrationStatusPointerPolicy",
      "validateContinuousIntegrationStatusPointerDescriptor",
      "validateContinuousIntegrationStatusReadinessResult",
      "validateContinuousIntegrationStatusPolicyAuditResult",
      "parseContinuousIntegrationStatusPointerPolicyText",
      "parseContinuousIntegrationStatusPointerDescriptorText",
      "parseContinuousIntegrationStatusReadinessResultText",
      "parseContinuousIntegrationStatusPolicyAuditResultText",
      "buildContinuousIntegrationStatusReadiness",
      "auditContinuousIntegrationStatusPointerPolicy",
      "validateNormSourcePack"
    ] as const;

    for (const exportName of expectedValueExports) {
      expect(centralContracts[exportName]).toBeDefined();
    }
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION).toBe("0.61");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION).toBe("0.62");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION).toBe("0.63");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION).toBe("0.64");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION).toBe("0.65");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION).toBe("0.68");
    expect(centralContracts.PROJECT_DEVELOPMENT_PROFILE_SOURCE_ALIGNMENT_VERSION).toBe("0.70");
    expect(centralContracts.PROJECT_DEVELOPMENT_PROFILE_SOURCE_ALIGNMENT_AUDIT_VERSION).toBe("0.71");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_SOURCE_BACKED_DOGFOOD_SCENARIO_V2_VERSION).toBe("0.71");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION).toBe("0.72");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_RESPONSE_CONSISTENCY_AUDIT_VERSION).toBe("0.73");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION).toBe("0.73");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_CONSISTENCY_AUDIT_VERSION).toBe("0.74");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION).toBe("0.74");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION).toBe("0.75");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION).toBe("0.75");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION).toBe("0.76");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION).toBe("0.76");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION).toBe("0.77");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION).toBe("0.82");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION).toBe("0.85");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION).toBe("0.90");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION).toBe("0.91");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION).toBe("0.92");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION).toBe("0.93");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION).toBe("0.97");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION).toBe("0.98");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION).toBe("0.99");
  });

  it("keeps the project-development feedback profile owning path corrected and present", async () => {
    const map = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const correctedProfilePath = "norm-packs/project-development-v0/feedback-profile.json";

    expect(map).toContain(correctedProfilePath);
    await expect(readFile(correctedProfilePath, "utf8")).resolves.toContain("project-development-feedback-v0");
    expect(map).not.toContain("norm-packs/project-development-feedback-v0.json");
  });

  it("keeps v0.66 structure lock and architecture-boundary guards intact", async () => {
    const structure = await readFile(STRUCTURE_PATH, "utf8");
    const architectureBoundaryTest = await readFile(ARCHITECTURE_BOUNDARY_TEST_PATH, "utf8");
    const normalizedStructure = structure.replace(/\s+/g, " ");

    expect(structure).toContain("v0.66 controlled scaffold structure cleanup is complete");
    expect(structure).toContain("Completed v0.66 cleanup order");
    expect(normalizedStructure).toContain("completed cleanup preserved behavior, public artifact names, benchmark totals, and proof-surface exclusions");
    expect(architectureBoundaryTest).toContain("controlled scaffold final structure lock");
    expect(architectureBoundaryTest).toContain("Runtime must not import adapters");
    expect(architectureBoundaryTest).toContain("Contracts must not import core");
    expect(architectureBoundaryTest).toContain("Policy must not import runtime");
  });

  it("keeps benchmark totals stable without hidden benchmark setup", async () => {
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);
    const capabilityTestSource = await readFile(THIS_TEST_PATH, "utf8");

    expect(softwareSummary.totalCaseCount).toBe(6);
    expect(softwareSummary.provenCount).toBe(2);
    expect(softwareSummary.notProvenCount).toBe(3);
    expect(softwareSummary.failedCount).toBe(1);
    expect(crossDomainSummary.totalCaseCount).toBe(23);
    expect(crossDomainSummary.provenCount).toBe(4);
    expect(crossDomainSummary.notProvenCount).toBe(18);
    expect(crossDomainSummary.failedCount).toBe(1);

    for (const pattern of FORBIDDEN_TEST_SETUP_PATTERNS) {
      expect(capabilityTestSource).not.toContain(pattern);
    }
  });
});
