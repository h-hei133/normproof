import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
  VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
  type VerificationCommandObservationDescriptor,
  type VerificationCommandPolicyAuditResult,
  type VerificationCommandReadinessResult
} from "../../src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.js";
import {
  CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
  auditContinuousIntegrationStatusPointerPolicy,
  buildContinuousIntegrationStatusReadiness,
  parseContinuousIntegrationStatusPointerDescriptorText,
  parseContinuousIntegrationStatusPointerPolicyText,
  parseContinuousIntegrationStatusPolicyAuditResultText,
  parseContinuousIntegrationStatusReadinessResultText,
  validateContinuousIntegrationStatusPointerDescriptor,
  validateContinuousIntegrationStatusPointerPolicy,
  validateContinuousIntegrationStatusPolicyAuditResult,
  validateContinuousIntegrationStatusReadinessResult,
  type ContinuousIntegrationStatusPointerDescriptor,
  type ContinuousIntegrationStatusPointerPolicy,
  type ContinuousIntegrationStatusPolicyAuditResult,
  type ContinuousIntegrationStatusReadinessResult
} from "../../src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.js";

type HasExport<T> = T;
type _PolicyExport = HasExport<ContinuousIntegrationStatusPointerPolicy>;
type _DescriptorExport = HasExport<ContinuousIntegrationStatusPointerDescriptor>;
type _ReadinessExport = HasExport<ContinuousIntegrationStatusReadinessResult>;
type _AuditExport = HasExport<ContinuousIntegrationStatusPolicyAuditResult>;

const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const SOURCE_PATH =
  "src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.ts";
const THIS_TEST_PATH = "test/contracts/project-development-feedback-continuous-integration-status-pointer-policy-contracts.test.ts";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

function policy(overrides: Partial<ContinuousIntegrationStatusPointerPolicy> = {}): ContinuousIntegrationStatusPointerPolicy {
  return {
    contract: CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
    policyId: "ci_status_policy_v082",
    runId: "run_v082",
    sessionId: "session_v082",
    loopId: "loop_v082",
    commandReadinessResultId: "command_policy_v081_readiness",
    allowedProviderIds: ["github_actions"],
    deniedProviderIds: [],
    allowedCheckNames: ["npm_test"],
    deniedCheckNames: [],
    requiredProviderId: "github_actions",
    requiredCiRunId: "ci_run_001",
    requiredCiJobId: "ci_job_test",
    requiredCheckName: "npm_test",
    requiredStatusEvidenceId: "ci_status_evidence",
    requiredConclusionEvidenceId: "ci_conclusion_evidence",
    requiredCommitShaEvidenceId: "ci_commit_sha_evidence",
    requiredBranchEvidenceId: "ci_branch_evidence",
    requiredLogPointerId: "ci_log_pointer",
    requiredArtifactPointerId: "ci_artifact_pointer",
    maxStatusPointerCount: 20,
    rawLogAllowed: false,
    rawArtifactAllowed: false,
    hostSummaryAllowedAsProof: false,
    proofOwnerRequired: true,
    ciInvocationAllowed: false,
    commandExecutionAllowed: false,
    ledgerWriteAllowed: false,
    obligationClosureAllowed: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function commandDescriptor(overrides: Partial<VerificationCommandObservationDescriptor> = {}): VerificationCommandObservationDescriptor {
  return {
    descriptorId: "command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index",
    sourceDiffDescriptorId: "diff_descriptor_handoff_item_bridge_item_src_index",
    sourceHandoffItemId: "handoff_item_bridge_item_src_index",
    declaredCommandId: "declared_command_test",
    commandTextEvidenceId: "command_text_evidence",
    exitCodeEvidenceId: "exit_code_evidence",
    statusEvidenceId: "status_evidence",
    outputPointerId: "output_pointer_test",
    commandClass: "test",
    commandObservationStatus: "observed",
    commandReadinessStatus: "ready_for_policy",
    blockedReason: "none",
    expectedAuthority: "A0",
    pointerKind: "verification_exit_code_status",
    rawContentAllowed: false,
    ...overrides
  };
}

function commandReadiness(overrides: Partial<VerificationCommandReadinessResult> = {}): VerificationCommandReadinessResult {
  const descriptors = overrides.descriptors ?? [commandDescriptor()];
  const readyDescriptorIds = descriptors
    .filter((entry) => entry.commandReadinessStatus === "ready_for_policy")
    .map((entry) => entry.descriptorId);
  const waitingDescriptorIds = descriptors
    .filter((entry) => entry.commandReadinessStatus === "waiting_for_evidence")
    .map((entry) => entry.descriptorId);
  const blockedDescriptorIds = descriptors
    .filter((entry) => entry.commandReadinessStatus === "blocked_by_policy")
    .map((entry) => entry.descriptorId);
  const failedDescriptorIds = descriptors
    .filter((entry) => entry.commandReadinessStatus === "failed_metadata_check")
    .map((entry) => entry.descriptorId);

  return {
    contract: VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
    readinessResultId: "command_policy_v081_readiness",
    policyId: "command_policy_v081",
    diffReadinessResultId: "diff_policy_v080_readiness",
    status: "ready",
    canExecuteCommand: false,
    canValidateCommandOutput: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides,
    descriptors,
    readyDescriptorIds,
    waitingDescriptorIds,
    blockedDescriptorIds,
    failedDescriptorIds,
    declaredCommandIds: descriptors.map((entry) => entry.declaredCommandId),
    commandTextEvidenceIds: descriptors.map((entry) => entry.commandTextEvidenceId),
    exitCodeEvidenceIds: descriptors.map((entry) => entry.exitCodeEvidenceId),
    statusEvidenceIds: descriptors.map((entry) => entry.statusEvidenceId),
    outputPointerIds: descriptors.map((entry) => entry.outputPointerId)
  };
}

function commandAudit(overrides: Partial<VerificationCommandPolicyAuditResult> = {}): VerificationCommandPolicyAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
    status: "passed",
    readinessResultId: "command_policy_v081_readiness",
    policyId: "command_policy_v081",
    checkedDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
    checkedOutputPointerIds: ["output_pointer_test"],
    missingDeclaredCommandIds: [],
    missingCommandTextEvidenceIds: [],
    missingExitCodeEvidenceIds: [],
    missingStatusEvidenceIds: [],
    missingOutputPointerIds: [],
    deniedCommandClassIds: [],
    unknownCommandClassIds: [],
    authorityMismatchDescriptorIds: [],
    unsupportedPointerKindDescriptorIds: [],
    duplicateOutputPointerIds: [],
    invalidBoundaryFlagIds: [],
    unsafeMetadataIds: [],
    notes: ["command_observation_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function descriptor(
  overrides: Partial<ContinuousIntegrationStatusPointerDescriptor> = {}
): ContinuousIntegrationStatusPointerDescriptor {
  return {
    descriptorId: "ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index",
    sourceCommandDescriptorId: "command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index",
    sourceCommandReadinessResultId: "command_policy_v081_readiness",
    providerId: "github_actions",
    ciRunId: "ci_run_001",
    ciJobId: "ci_job_test",
    checkName: "npm_test",
    statusEvidenceId: "ci_status_evidence",
    conclusionEvidenceId: "ci_conclusion_evidence",
    commitShaEvidenceId: "ci_commit_sha_evidence",
    branchEvidenceId: "ci_branch_evidence",
    logPointerId: "ci_log_pointer",
    artifactPointerId: "ci_artifact_pointer",
    ciStatusKind: "observed",
    ciReadinessStatus: "ready_for_policy",
    blockedReason: "none",
    expectedAuthority: "A0",
    pointerKind: "ci_conclusion_pointer",
    rawContentAllowed: false,
    ...overrides
  };
}

function readiness(overrides: Partial<ContinuousIntegrationStatusReadinessResult> = {}): ContinuousIntegrationStatusReadinessResult {
  return {
    contract: CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
    readinessResultId: "ci_status_policy_v082_readiness",
    policyId: "ci_status_policy_v082",
    commandReadinessResultId: "command_policy_v081_readiness",
    status: "ready",
    descriptors: [descriptor()],
    readyDescriptorIds: ["ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
    waitingDescriptorIds: [],
    blockedDescriptorIds: [],
    failedDescriptorIds: [],
    providerIds: ["github_actions"],
    ciRunIds: ["ci_run_001"],
    ciJobIds: ["ci_job_test"],
    checkNames: ["npm_test"],
    statusEvidenceIds: ["ci_status_evidence"],
    conclusionEvidenceIds: ["ci_conclusion_evidence"],
    commitShaEvidenceIds: ["ci_commit_sha_evidence"],
    branchEvidenceIds: ["ci_branch_evidence"],
    logPointerIds: ["ci_log_pointer"],
    artifactPointerIds: ["ci_artifact_pointer"],
    canInvokeContinuousIntegration: false,
    canReadContinuousIntegrationLog: false,
    canValidateContinuousIntegrationOutput: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function policyAudit(
  overrides: Partial<ContinuousIntegrationStatusPolicyAuditResult> = {}
): ContinuousIntegrationStatusPolicyAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
    status: "passed",
    readinessResultId: "ci_status_policy_v082_readiness",
    policyId: "ci_status_policy_v082",
    checkedDescriptorIds: ["ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
    checkedStatusPointerIds: ["ci_status_evidence"],
    missingProviderIds: [],
    missingRunIds: [],
    missingJobIds: [],
    missingCheckNames: [],
    missingStatusEvidenceIds: [],
    missingConclusionEvidenceIds: [],
    missingCommitShaEvidenceIds: [],
    missingBranchEvidenceIds: [],
    missingLogPointerIds: [],
    missingArtifactPointerIds: [],
    deniedProviderIds: [],
    unknownProviderIds: [],
    deniedCheckNameIds: [],
    unknownCheckNameIds: [],
    authorityMismatchDescriptorIds: [],
    unsupportedPointerKindDescriptorIds: [],
    duplicateStatusPointerIds: [],
    invalidBoundaryFlagIds: [],
    unsafeMetadataIds: [],
    notes: ["ci_status_pointer_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

describe("v0.82 - project development feedback Continuous Integration status pointer policy contracts", () => {
  it("exports the v0.82 version and central policy surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION).toBe("0.82");
    expect(CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME).toBe(
      "ProjectDevelopmentContinuousIntegrationStatusPointerPolicyContract"
    );
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION).toBe("0.82");
    expect(centralContracts.CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME).toBe(
      "ProjectDevelopmentContinuousIntegrationStatusPointerPolicyContract"
    );
    expect(typeof centralContracts.validateContinuousIntegrationStatusPointerPolicy).toBe("function");
    expect(typeof centralContracts.validateContinuousIntegrationStatusPointerDescriptor).toBe("function");
    expect(typeof centralContracts.validateContinuousIntegrationStatusReadinessResult).toBe("function");
    expect(typeof centralContracts.validateContinuousIntegrationStatusPolicyAuditResult).toBe("function");
    expect(typeof centralContracts.buildContinuousIntegrationStatusReadiness).toBe("function");
    expect(typeof centralContracts.auditContinuousIntegrationStatusPointerPolicy).toBe("function");
  });

  it("validates policy, descriptor, readiness, audit, parsers, and unsafe metadata rejections", () => {
    expect(validateContinuousIntegrationStatusPointerPolicy(policy())).toEqual(policy());
    expect(validateContinuousIntegrationStatusPointerDescriptor(descriptor())).toEqual(descriptor());
    expect(validateContinuousIntegrationStatusReadinessResult(readiness())).toEqual(readiness());
    expect(validateContinuousIntegrationStatusPolicyAuditResult(policyAudit())).toEqual(policyAudit());
    expect(parseContinuousIntegrationStatusPointerPolicyText(JSON.stringify(policy()))).toEqual(policy());
    expect(parseContinuousIntegrationStatusPointerDescriptorText(JSON.stringify(descriptor()))).toEqual(descriptor());
    expect(parseContinuousIntegrationStatusReadinessResultText(JSON.stringify(readiness()))).toEqual(readiness());
    expect(parseContinuousIntegrationStatusPolicyAuditResultText(JSON.stringify(policyAudit()))).toEqual(policyAudit());

    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), extra: "field" })).toThrow(/not allowed/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), requiredProviderId: "bad provider" })).toThrow(/compact id/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), allowedCheckNames: ["bad check"] })).toThrow(/compact id/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), rawLogAllowed: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), rawArtifactAllowed: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), hostSummaryAllowedAsProof: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), proofOwnerRequired: false })).toThrow(/must be true/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), ciInvocationAllowed: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), commandExecutionAllowed: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), ledgerWriteAllowed: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), obligationClosureAllowed: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), rawContentAllowed: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), rawLogBody: "RAW_CI_LOG_SENTINEL" })).toThrow(
      /raw content carrier|not allowed/
    );
    expect(() => validateContinuousIntegrationStatusPointerPolicy({ ...policy(), rawArtifactBody: "RAW_CI_ARTIFACT_SENTINEL" })).toThrow(
      /raw content carrier|not allowed/
    );
    expect(() => validateContinuousIntegrationStatusPolicyAuditResult({ ...policyAudit(), notes: ["metadata can invoke Continuous Integration"] })).toThrow(
      /ci_invocation_claim/
    );
    expect(() => validateContinuousIntegrationStatusPolicyAuditResult({ ...policyAudit(), notes: ["metadata can close obligations"] })).toThrow(
      /obligation_closure_claim/
    );
    expect(() => validateContinuousIntegrationStatusPolicyAuditResult({ ...policyAudit(), notes: ["metadata can mark proof complete"] })).toThrow(
      /proof_completion_claim/
    );

    expect(() => validateContinuousIntegrationStatusPointerDescriptor({ ...descriptor(), ciStatusKind: "finished" })).toThrow(/invalid value/);
    expect(() => validateContinuousIntegrationStatusPointerDescriptor({ ...descriptor(), blockedReason: "bad_reason" })).toThrow(/invalid value/);
    expect(() => validateContinuousIntegrationStatusPointerDescriptor({ ...descriptor(), expectedAuthority: "A2" })).toThrow(/A0 or A1/);
    expect(() => validateContinuousIntegrationStatusPointerDescriptor({ ...descriptor(), expectedAuthority: "A3" })).toThrow(/A0 or A1/);
    expect(() => validateContinuousIntegrationStatusPointerDescriptor({ ...descriptor(), expectedAuthority: "A4" })).toThrow(/A0 or A1/);
    expect(() => validateContinuousIntegrationStatusPointerDescriptor({ ...descriptor(), pointerKind: "artifact_pointer" })).toThrow(
      /Continuous Integration status pointer kind/
    );
    expect(() => validateContinuousIntegrationStatusPointerDescriptor({ ...descriptor(), blockedReason: "missing_status_evidence" })).toThrow(
      /ready_for_policy requires blockedReason none/
    );
    expect(() => validateContinuousIntegrationStatusPointerDescriptor({ ...descriptor(), ciStatusKind: "missing" })).toThrow(/declared or observed/);
    expect(() => validateContinuousIntegrationStatusPointerDescriptor({ ...descriptor(), ciStatusKind: "unknown" })).toThrow(/declared or observed/);
    expect(() =>
      validateContinuousIntegrationStatusPointerDescriptor({
        ...descriptor(),
        ciStatusKind: "denied",
        ciReadinessStatus: "waiting_for_evidence",
        blockedReason: "provider_denied"
      })
    ).toThrow(/denied provider or check/);
    expect(() => validateContinuousIntegrationStatusReadinessResult({ ...readiness(), canInvokeContinuousIntegration: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusReadinessResult({ ...readiness(), canReadContinuousIntegrationLog: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusReadinessResult({ ...readiness(), canValidateContinuousIntegrationOutput: true })).toThrow(
      /must be false/
    );
    expect(() => validateContinuousIntegrationStatusReadinessResult({ ...readiness(), canBindToProof: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusReadinessResult({ ...readiness(), canWriteLedger: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusReadinessResult({ ...readiness(), canCloseObligations: true })).toThrow(/must be false/);
    expect(() => validateContinuousIntegrationStatusReadinessResult({ ...readiness(), currentBehaviorUnchanged: false })).toThrow(/must be true/);
    expect(() => validateContinuousIntegrationStatusReadinessResult({ ...readiness(), noRuntimeProofBehavior: false })).toThrow(/must be true/);
  });

  it("builds ready, partial, blocked, and failed Continuous Integration status readiness metadata", () => {
    expect(buildContinuousIntegrationStatusReadiness(policy(), commandReadiness(), commandAudit())).toMatchObject({
      status: "ready",
      readyDescriptorIds: ["ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
      canInvokeContinuousIntegration: false,
      canReadContinuousIntegrationLog: false,
      canValidateContinuousIntegrationOutput: false,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false
    });

    expect(buildContinuousIntegrationStatusReadiness(policy({ requiredConclusionEvidenceId: "missing_conclusion_evidence" }), commandReadiness(), commandAudit())).toMatchObject({
      status: "partial",
      waitingDescriptorIds: ["ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
      descriptors: [expect.objectContaining({ ciReadinessStatus: "waiting_for_evidence", blockedReason: "missing_conclusion_evidence" })]
    });

    expect(buildContinuousIntegrationStatusReadiness(policy({ requiredBranchEvidenceId: "missing_branch_evidence" }), commandReadiness(), commandAudit())).toMatchObject({
      status: "partial",
      descriptors: [expect.objectContaining({ blockedReason: "missing_branch_evidence" })]
    });

    expect(buildContinuousIntegrationStatusReadiness(policy({ allowedProviderIds: ["github_actions"], deniedProviderIds: ["github_actions"] }), commandReadiness(), commandAudit())).toMatchObject({
      status: "blocked",
      blockedDescriptorIds: ["ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
      descriptors: [expect.objectContaining({ ciStatusKind: "denied", blockedReason: "provider_denied" })]
    });

    expect(buildContinuousIntegrationStatusReadiness(policy({ allowedCheckNames: ["npm_test"], deniedCheckNames: ["npm_test"] }), commandReadiness(), commandAudit())).toMatchObject({
      status: "blocked",
      descriptors: [expect.objectContaining({ blockedReason: "check_name_denied" })]
    });

    expect(buildContinuousIntegrationStatusReadiness(policy({ allowedProviderIds: ["unknown"] }), commandReadiness(), commandAudit())).toMatchObject({
      status: "partial",
      descriptors: [expect.objectContaining({ ciStatusKind: "unknown", blockedReason: "provider_unknown" })]
    });

    expect(
      buildContinuousIntegrationStatusReadiness(
        policy(),
        commandReadiness({
          status: "blocked",
          descriptors: [commandDescriptor({ commandReadinessStatus: "blocked_by_policy", blockedReason: "authority_mismatch", expectedAuthority: "A3" })],
          readyDescriptorIds: [],
          blockedDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"]
        }),
        commandAudit({ status: "blocked", authorityMismatchDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"] })
      )
    ).toMatchObject({
      status: "blocked",
      descriptors: [expect.objectContaining({ blockedReason: "authority_mismatch" })]
    });

    expect(
      buildContinuousIntegrationStatusReadiness(
        policy(),
        commandReadiness({
          status: "blocked",
          descriptors: [commandDescriptor({ commandReadinessStatus: "blocked_by_policy", blockedReason: "unsupported_pointer_kind", pointerKind: "artifact_pointer" })],
          readyDescriptorIds: [],
          blockedDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"]
        }),
        commandAudit({ status: "blocked", unsupportedPointerKindDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"] })
      )
    ).toMatchObject({
      status: "blocked",
      descriptors: [expect.objectContaining({ blockedReason: "unsupported_pointer_kind" })]
    });

    expect(
      buildContinuousIntegrationStatusReadiness(
        policy(),
        commandReadiness({
          status: "ready",
          descriptors: [
            commandDescriptor(),
            commandDescriptor({
              descriptorId: "command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index_copy",
              sourceDiffDescriptorId: "diff_descriptor_handoff_item_bridge_item_src_index_copy",
              sourceHandoffItemId: "handoff_item_bridge_item_src_index_copy",
              outputPointerId: "output_pointer_test_copy"
            })
          ],
          readyDescriptorIds: [
            "command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index",
            "command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index_copy"
          ],
          outputPointerIds: ["output_pointer_test", "output_pointer_test_copy"]
        }),
        commandAudit()
      )
    ).toMatchObject({
      status: "failed",
      failedDescriptorIds: [
        "ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index",
        "ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index_copy"
      ]
    });

    expect(buildContinuousIntegrationStatusReadiness(policy(), commandReadiness(), commandAudit({ status: "failed" }))).toMatchObject({
      status: "failed",
      failedDescriptorIds: ["ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"]
    });
  });

  it("audits passed, partial, blocked, duplicate, missing, and unsafe Continuous Integration status metadata", () => {
    const ready = buildContinuousIntegrationStatusReadiness(policy(), commandReadiness(), commandAudit());
    expect(auditContinuousIntegrationStatusPointerPolicy(policy(), ready, commandReadiness())).toMatchObject({
      status: "passed",
      checkedDescriptorIds: ["ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
      checkedStatusPointerIds: ["ci_status_evidence"]
    });

    expect(
      auditContinuousIntegrationStatusPointerPolicy(
        policy({ requiredStatusEvidenceId: "missing_status_evidence" }),
        buildContinuousIntegrationStatusReadiness(policy({ requiredStatusEvidenceId: "missing_status_evidence" }), commandReadiness(), commandAudit()),
        commandReadiness()
      )
    ).toMatchObject({
      status: "partial",
      missingStatusEvidenceIds: ["ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"]
    });

    expect(
      auditContinuousIntegrationStatusPointerPolicy(
        policy({ allowedProviderIds: ["github_actions"], deniedProviderIds: ["github_actions"] }),
        buildContinuousIntegrationStatusReadiness(policy({ allowedProviderIds: ["github_actions"], deniedProviderIds: ["github_actions"] }), commandReadiness(), commandAudit()),
        commandReadiness()
      )
    ).toMatchObject({
      status: "blocked",
      deniedProviderIds: ["ci_status_descriptor_command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"]
    });

    const duplicateReadiness = buildContinuousIntegrationStatusReadiness(
      policy(),
      commandReadiness({
        descriptors: [
          commandDescriptor(),
          commandDescriptor({
            descriptorId: "command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index_copy",
            sourceDiffDescriptorId: "diff_descriptor_handoff_item_bridge_item_src_index_copy",
            sourceHandoffItemId: "handoff_item_bridge_item_src_index_copy",
            outputPointerId: "output_pointer_test_copy"
          })
        ],
        readyDescriptorIds: [
          "command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index",
          "command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index_copy"
        ],
        outputPointerIds: ["output_pointer_test", "output_pointer_test_copy"]
      }),
      commandAudit()
    );
    expect(auditContinuousIntegrationStatusPointerPolicy(policy(), duplicateReadiness, commandReadiness())).toMatchObject({
      status: "failed",
      duplicateStatusPointerIds: ["ci_status_evidence"]
    });

    expect(
      auditContinuousIntegrationStatusPointerPolicy(
        policy(),
        readiness({ descriptors: [descriptor({ sourceCommandDescriptorId: "command_descriptor_missing" })] }),
        commandReadiness()
      )
    ).toMatchObject({
      status: "failed",
      invalidBoundaryFlagIds: ["command_descriptor_missing"]
    });

    expect(auditContinuousIntegrationStatusPointerPolicy(policy(), { ...ready, canInvokeContinuousIntegration: true }, commandReadiness())).toMatchObject({
      status: "failed",
      invalidBoundaryFlagIds: ["contract_shape"]
    });
  });

  it("documents v0.82 status while preserving runtime, adapter, proof, and benchmark boundaries", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");

    expectCapabilityStatus(capabilityMap, "Continuous Integration status pointer policy contract", "implemented");
    expectCapabilityStatus(capabilityMap, "Continuous Integration status readiness builder", "implemented");
    expectCapabilityStatus(capabilityMap, "Continuous Integration status policy audit", "implemented");
    for (const capability of [
      "production active runtime loop",
      "proof-owned evidence binding",
      "real command execution adapter",
      "real file scanning adapter",
      "real file reading adapter",
      "real diff validation adapter",
      "real Continuous Integration invocation",
      "feedback metadata as proof evidence",
      "controlled scaffold metadata as proof evidence",
      "source-pack metadata as proof evidence",
      "alignment metadata as proof evidence",
      "dogfood v2 metadata as proof evidence",
      "context budget metadata as proof evidence",
      "metadata verifier output as proof evidence",
      "metadata verifier completion finalization"
    ]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    expect(systemMap).toContain("v0.72-v0.87");
    expect(systemMap).toContain("ProjectDevelopmentContinuousIntegrationStatusPointerPolicyContract");
    expect(systemMap).toContain("ProjectDevelopmentContinuousIntegrationStatusReadinessBuilder");
    expect(systemMap).toContain("ProjectDevelopmentContinuousIntegrationStatusPolicyAudit");
    expect(systemMap).toContain("ProjectDevelopmentSelectedEvidenceReaderAdapter");
    expect(systemMap).toContain("proof-owned evidence binding candidate rule");
    expect(systemMap).toContain("metadata cannot invoke Continuous Integration");
    expect(systemMap).toContain("metadata cannot read Continuous Integration logs");
    expect(systemMap).toContain("metadata cannot validate Continuous Integration output");
    expect(systemMap).toContain("metadata cannot write ledger");
    expect(systemMap).toContain("metadata cannot close obligations");
    expect(systemMap).toContain("metadata cannot finalize completion");
    expect(systemMap).not.toContain("real Continuous Integration invocation is implemented");
    expect(systemMap).not.toContain("command execution is implemented");
    expect(systemMap).not.toContain("command output validation is implemented");
    expect(systemMap).not.toContain("proof evidence binding is implemented");
    expect(systemMap).not.toContain("ledger writing is implemented");
    expect(systemMap).not.toContain("obligation closure is implemented");

    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);
    expect(softwareSummary).toMatchObject({ totalCaseCount: 6, provenCount: 2, notProvenCount: 3, failedCount: 1 });
    expect(crossDomainSummary).toMatchObject({ totalCaseCount: 23, provenCount: 4, notProvenCount: 18, failedCount: 1 });

    const source = await readFile(SOURCE_PATH, "utf8");
    const testSource = await readFile(THIS_TEST_PATH, "utf8");
    for (const fileText of [source, testSource]) {
      for (const forbidden of [
        [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
        [114, 111, 117, 101],
        [104, 101, 97, 118, 121, 32, 100, 101, 112, 101, 110, 100, 101, 110, 99, 121]
      ].map((codePoints) => String.fromCodePoint(...codePoints))) {
        expect(fileText.includes(forbidden)).toBe(false);
      }
    }
    for (const hiddenSetupPattern of [["test", "benchmark", "generated"].join("/"), ["benchmark", "runners"].join("/")]) {
      expect(testSource).not.toContain(hiddenSetupPattern);
    }
  });
});
