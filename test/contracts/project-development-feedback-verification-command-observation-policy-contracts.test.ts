import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
  type DeterministicDiffPointerDescriptor,
  type DeterministicDiffPolicyAuditResult,
  type DeterministicDiffReadinessResult
} from "../../src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
  VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
  auditVerificationCommandObservationPolicy,
  buildVerificationCommandReadiness,
  parseVerificationCommandObservationDescriptorText,
  parseVerificationCommandObservationPolicyText,
  parseVerificationCommandPolicyAuditResultText,
  parseVerificationCommandReadinessResultText,
  validateVerificationCommandObservationDescriptor,
  validateVerificationCommandObservationPolicy,
  validateVerificationCommandPolicyAuditResult,
  validateVerificationCommandReadinessResult,
  type VerificationCommandObservationDescriptor,
  type VerificationCommandObservationPolicy,
  type VerificationCommandPolicyAuditResult,
  type VerificationCommandReadinessResult
} from "../../src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.js";

type HasExport<T> = T;
type _PolicyExport = HasExport<VerificationCommandObservationPolicy>;
type _DescriptorExport = HasExport<VerificationCommandObservationDescriptor>;
type _ReadinessExport = HasExport<VerificationCommandReadinessResult>;
type _AuditExport = HasExport<VerificationCommandPolicyAuditResult>;

const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const SOURCE_PATH = "src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.ts";
const THIS_TEST_PATH = "test/contracts/project-development-feedback-verification-command-observation-policy-contracts.test.ts";

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

function policy(overrides: Partial<VerificationCommandObservationPolicy> = {}): VerificationCommandObservationPolicy {
  return {
    contract: VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
    policyId: "command_policy_v081",
    runId: "run_v081",
    sessionId: "session_v081",
    loopId: "loop_v081",
    diffReadinessResultId: "diff_policy_v080_readiness",
    allowedCommandClasses: ["test"],
    deniedCommandClasses: [],
    requiredDeclaredCommandId: "declared_command_test",
    requiredCommandTextEvidenceId: "command_text_evidence",
    requiredExitCodeEvidenceId: "exit_code_evidence",
    requiredStatusEvidenceId: "status_evidence",
    requiredOutputPointerId: "output_pointer_test",
    maxObservedCommandCount: 20,
    rawCommandOutputAllowed: false,
    hostSummaryAllowedAsProof: false,
    proofOwnerRequired: true,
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

function diffDescriptor(overrides: Partial<DeterministicDiffPointerDescriptor> = {}): DeterministicDiffPointerDescriptor {
  return {
    descriptorId: "diff_descriptor_handoff_item_bridge_item_src_index",
    sourceHandoffItemId: "handoff_item_bridge_item_src_index",
    targetEvidenceId: "evidence_src_index",
    changedFilesEvidenceId: "changed_files_evidence",
    beforeStateEvidenceId: "before_state_evidence",
    afterStateEvidenceId: "after_state_evidence",
    pathId: "src_index",
    normalizedPath: "src_index",
    pathStatus: "allowed",
    diffReadinessStatus: "ready_for_policy",
    blockedReason: "none",
    expectedAuthority: "A0",
    pointerKind: "diff_pointer",
    rawContentAllowed: false,
    ...overrides
  };
}

function diffReadiness(overrides: Partial<DeterministicDiffReadinessResult> = {}): DeterministicDiffReadinessResult {
  return {
    contract: DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    readinessResultId: "diff_policy_v080_readiness",
    policyId: "diff_policy_v080",
    handoffResultId: "handoff_result_v079",
    status: "ready",
    descriptors: [diffDescriptor()],
    readyDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"],
    waitingDescriptorIds: [],
    blockedDescriptorIds: [],
    failedDescriptorIds: [],
    targetEvidenceIds: ["evidence_src_index"],
    changedFilesEvidenceIds: ["changed_files_evidence"],
    beforeStateEvidenceIds: ["before_state_evidence"],
    afterStateEvidenceIds: ["after_state_evidence"],
    canValidateRealDiff: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function diffAudit(overrides: Partial<DeterministicDiffPolicyAuditResult> = {}): DeterministicDiffPolicyAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    status: "passed",
    readinessResultId: "diff_policy_v080_readiness",
    policyId: "diff_policy_v080",
    checkedDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"],
    checkedTargetEvidenceIds: ["evidence_src_index"],
    missingChangedFilesEvidenceIds: [],
    missingBeforeStateIds: [],
    missingAfterStateIds: [],
    deniedPathIds: [],
    unknownPathIds: [],
    authorityMismatchDescriptorIds: [],
    unsupportedPointerKindDescriptorIds: [],
    duplicateTargetEvidenceIds: [],
    invalidBoundaryFlagIds: [],
    unsafeMetadataIds: [],
    notes: ["diff_policy_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function descriptor(overrides: Partial<VerificationCommandObservationDescriptor> = {}): VerificationCommandObservationDescriptor {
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

function readiness(overrides: Partial<VerificationCommandReadinessResult> = {}): VerificationCommandReadinessResult {
  return {
    contract: VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
    readinessResultId: "command_policy_v081_readiness",
    policyId: "command_policy_v081",
    diffReadinessResultId: "diff_policy_v080_readiness",
    status: "ready",
    descriptors: [descriptor()],
    readyDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
    waitingDescriptorIds: [],
    blockedDescriptorIds: [],
    failedDescriptorIds: [],
    declaredCommandIds: ["declared_command_test"],
    commandTextEvidenceIds: ["command_text_evidence"],
    exitCodeEvidenceIds: ["exit_code_evidence"],
    statusEvidenceIds: ["status_evidence"],
    outputPointerIds: ["output_pointer_test"],
    canExecuteCommand: false,
    canValidateCommandOutput: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function policyAudit(overrides: Partial<VerificationCommandPolicyAuditResult> = {}): VerificationCommandPolicyAuditResult {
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

describe("v0.81 - project development feedback verification command observation policy contracts", () => {
  it("exports the v0.81 version and central policy surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION).toBe("0.81");
    expect(VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME).toBe("ProjectDevelopmentVerificationCommandObservationPolicyContract");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION).toBe("0.81");
    expect(centralContracts.VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME).toBe("ProjectDevelopmentVerificationCommandObservationPolicyContract");
    expect(typeof centralContracts.validateVerificationCommandObservationPolicy).toBe("function");
    expect(typeof centralContracts.validateVerificationCommandObservationDescriptor).toBe("function");
    expect(typeof centralContracts.validateVerificationCommandReadinessResult).toBe("function");
    expect(typeof centralContracts.validateVerificationCommandPolicyAuditResult).toBe("function");
    expect(typeof centralContracts.buildVerificationCommandReadiness).toBe("function");
    expect(typeof centralContracts.auditVerificationCommandObservationPolicy).toBe("function");
  });

  it("validates command policy, descriptor, result, audit, and JSON parsers", () => {
    expect(validateVerificationCommandObservationPolicy(policy())).toEqual(policy());
    expect(validateVerificationCommandObservationDescriptor(descriptor())).toEqual(descriptor());
    expect(validateVerificationCommandReadinessResult(readiness())).toEqual(readiness());
    expect(validateVerificationCommandPolicyAuditResult(policyAudit())).toEqual(policyAudit());
    expect(parseVerificationCommandObservationPolicyText(JSON.stringify(policy()))).toEqual(policy());
    expect(parseVerificationCommandObservationDescriptorText(JSON.stringify(descriptor()))).toEqual(descriptor());
    expect(parseVerificationCommandReadinessResultText(JSON.stringify(readiness()))).toEqual(readiness());
    expect(parseVerificationCommandPolicyAuditResultText(JSON.stringify(policyAudit()))).toEqual(policyAudit());

    expect(() => validateVerificationCommandObservationPolicy({ ...policy(), extra: "field" })).toThrow(/not allowed/);
    expect(() => validateVerificationCommandObservationPolicy({ ...policy(), allowedCommandClasses: ["deploy"] })).toThrow(/invalid value/);
    expect(() => validateVerificationCommandObservationPolicy({ ...policy(), rawCommandOutputAllowed: true })).toThrow(/must be false/);
    expect(() => validateVerificationCommandObservationPolicy({ ...policy(), hostSummaryAllowedAsProof: true })).toThrow(/must be false/);
    expect(() => validateVerificationCommandObservationPolicy({ ...policy(), proofOwnerRequired: false })).toThrow(/must be true/);
    expect(() => validateVerificationCommandObservationPolicy({ ...policy(), commandExecutionAllowed: true })).toThrow(/must be false/);
    expect(() => validateVerificationCommandObservationPolicy({ ...policy(), ledgerWriteAllowed: true })).toThrow(/must be false/);
    expect(() => validateVerificationCommandObservationPolicy({ ...policy(), obligationClosureAllowed: true })).toThrow(/must be false/);
    expect(() => validateVerificationCommandObservationPolicy({ ...policy(), rawContentAllowed: true })).toThrow(/must be false/);
    expect(() => validateVerificationCommandObservationPolicy({ ...policy(), rawCommandOutput: "RAW_COMMAND_OUTPUT_SENTINEL" })).toThrow(/raw content carrier|not allowed/);
    expect(() => validateVerificationCommandPolicyAuditResult({ ...policyAudit(), notes: ["metadata can execute command"] })).toThrow(/command_execution_claim/);

    expect(() => validateVerificationCommandObservationDescriptor({ ...descriptor(), commandObservationStatus: "finished" })).toThrow(/invalid value/);
    expect(() => validateVerificationCommandObservationDescriptor({ ...descriptor(), expectedAuthority: "A3" })).toThrow(/A0 or A1/);
    expect(() => validateVerificationCommandObservationDescriptor({ ...descriptor(), pointerKind: "artifact_pointer" })).toThrow(/verification command pointer kind/);
    expect(() => validateVerificationCommandObservationDescriptor({ ...descriptor(), commandObservationStatus: "missing" })).toThrow(/declared or observed/);
    expect(() =>
      validateVerificationCommandObservationDescriptor({
        ...descriptor(),
        commandObservationStatus: "denied",
        commandReadinessStatus: "waiting_for_evidence",
        blockedReason: "command_class_denied"
      })
    ).toThrow(/denied command class/);
    expect(() => validateVerificationCommandObservationDescriptor({ ...descriptor(), commandObservationStatus: "unknown" })).toThrow(/declared or observed/);
    expect(() => validateVerificationCommandReadinessResult({ ...readiness(), canExecuteCommand: true })).toThrow(/must be false/);
    expect(() => validateVerificationCommandReadinessResult({ ...readiness(), canValidateCommandOutput: true })).toThrow(/must be false/);
    expect(() => validateVerificationCommandPolicyAuditResult({ ...policyAudit(), notes: ["metadata can validate command output"] })).toThrow(/command_output_validation_claim/);
  });

  it("builds ready, partial, blocked, and failed command readiness metadata", () => {
    expect(buildVerificationCommandReadiness(policy(), diffReadiness(), diffAudit())).toMatchObject({
      status: "ready",
      readyDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
      canExecuteCommand: false,
      canValidateCommandOutput: false,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false
    });

    expect(buildVerificationCommandReadiness(policy({ requiredCommandTextEvidenceId: "missing_command_text_evidence" }), diffReadiness(), diffAudit())).toMatchObject({
      status: "partial",
      waitingDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
      descriptors: [expect.objectContaining({ commandReadinessStatus: "waiting_for_evidence", blockedReason: "missing_command_text_evidence" })]
    });

    expect(buildVerificationCommandReadiness(policy({ requiredOutputPointerId: "missing_output_pointer" }), diffReadiness(), diffAudit())).toMatchObject({
      status: "partial",
      descriptors: [expect.objectContaining({ blockedReason: "missing_output_pointer" })]
    });

    expect(buildVerificationCommandReadiness(policy({ allowedCommandClasses: ["test"], deniedCommandClasses: ["test"] }), diffReadiness(), diffAudit())).toMatchObject({
      status: "blocked",
      blockedDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
      descriptors: [expect.objectContaining({ commandObservationStatus: "denied", blockedReason: "command_class_denied" })]
    });

    expect(buildVerificationCommandReadiness(policy({ allowedCommandClasses: ["unknown"] }), diffReadiness(), diffAudit())).toMatchObject({
      status: "partial",
      descriptors: [expect.objectContaining({ commandObservationStatus: "unknown", blockedReason: "command_class_unknown" })]
    });

    expect(
      buildVerificationCommandReadiness(
        policy(),
        diffReadiness({
          status: "partial",
          descriptors: [diffDescriptor({ diffReadinessStatus: "waiting_for_state", blockedReason: "missing_before_state" })],
          readyDescriptorIds: [],
          waitingDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"]
        }),
        diffAudit({ status: "partial" })
      )
    ).toMatchObject({
      status: "partial",
      descriptors: [expect.objectContaining({ blockedReason: "diff_policy_not_ready" })]
    });

    expect(
      buildVerificationCommandReadiness(
        policy(),
        diffReadiness({
          status: "ready",
          descriptors: [
            diffDescriptor(),
            diffDescriptor({
              descriptorId: "diff_descriptor_handoff_item_bridge_item_src_index_copy",
              sourceHandoffItemId: "handoff_item_bridge_item_src_index_copy",
              targetEvidenceId: "evidence_src_index_copy"
            })
          ],
          readyDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index", "diff_descriptor_handoff_item_bridge_item_src_index_copy"],
          targetEvidenceIds: ["evidence_src_index", "evidence_src_index_copy"],
          changedFilesEvidenceIds: ["changed_files_evidence", "changed_files_evidence"],
          beforeStateEvidenceIds: ["before_state_evidence", "before_state_evidence"],
          afterStateEvidenceIds: ["after_state_evidence", "after_state_evidence"]
        }),
        diffAudit()
      )
    ).toMatchObject({
      status: "failed",
      failedDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index", "command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index_copy"]
    });
  });

  it("audits passed, partial, blocked, duplicate, source-link, and unsafe command policy metadata", () => {
    const ready = buildVerificationCommandReadiness(policy(), diffReadiness(), diffAudit());
    expect(auditVerificationCommandObservationPolicy(policy(), ready, diffReadiness())).toMatchObject({
      status: "passed",
      checkedDescriptorIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"],
      checkedOutputPointerIds: ["output_pointer_test"]
    });

    expect(
      auditVerificationCommandObservationPolicy(
        policy({ requiredExitCodeEvidenceId: "missing_exit_code_evidence" }),
        buildVerificationCommandReadiness(policy({ requiredExitCodeEvidenceId: "missing_exit_code_evidence" }), diffReadiness(), diffAudit()),
        diffReadiness()
      )
    ).toMatchObject({ status: "partial" });

    expect(
      auditVerificationCommandObservationPolicy(
        policy({ allowedCommandClasses: ["test"], deniedCommandClasses: ["test"] }),
        buildVerificationCommandReadiness(policy({ allowedCommandClasses: ["test"], deniedCommandClasses: ["test"] }), diffReadiness(), diffAudit()),
        diffReadiness()
      )
    ).toMatchObject({
      status: "blocked",
      deniedCommandClassIds: ["command_descriptor_diff_descriptor_handoff_item_bridge_item_src_index"]
    });

    const duplicateReadiness = buildVerificationCommandReadiness(
      policy(),
      diffReadiness({
        descriptors: [
          diffDescriptor(),
          diffDescriptor({
            descriptorId: "diff_descriptor_handoff_item_bridge_item_src_index_copy",
            sourceHandoffItemId: "handoff_item_bridge_item_src_index_copy",
            targetEvidenceId: "evidence_src_index_copy"
          })
        ],
        readyDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index", "diff_descriptor_handoff_item_bridge_item_src_index_copy"],
        targetEvidenceIds: ["evidence_src_index", "evidence_src_index_copy"],
        changedFilesEvidenceIds: ["changed_files_evidence", "changed_files_evidence"],
        beforeStateEvidenceIds: ["before_state_evidence", "before_state_evidence"],
        afterStateEvidenceIds: ["after_state_evidence", "after_state_evidence"]
      }),
      diffAudit()
    );
    expect(auditVerificationCommandObservationPolicy(policy(), duplicateReadiness, diffReadiness())).toMatchObject({
      status: "failed",
      duplicateOutputPointerIds: ["output_pointer_test"]
    });

    expect(
      auditVerificationCommandObservationPolicy(
        policy(),
        readiness({ descriptors: [descriptor({ sourceDiffDescriptorId: "diff_descriptor_missing" })] }),
        diffReadiness()
      )
    ).toMatchObject({
      status: "failed",
      invalidBoundaryFlagIds: ["diff_descriptor_missing"]
    });

    expect(auditVerificationCommandObservationPolicy(policy(), { ...ready, canExecuteCommand: true }, diffReadiness())).toMatchObject({
      status: "failed",
      invalidBoundaryFlagIds: ["contract_shape"]
    });
  });

  it("documents v0.81 command observation status while preserving not-implemented runtime gaps", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");

    expectCapabilityStatus(capabilityMap, "verification command observation policy contract", "implemented");
    expectCapabilityStatus(capabilityMap, "verification command observation readiness builder", "implemented");
    expectCapabilityStatus(capabilityMap, "verification command observation policy audit", "implemented");
    for (const capability of [
      "production active runtime loop",
      "real command execution adapter",
      "real file scanning adapter",
      "real file reading adapter",
      "real diff validation adapter",
      "real Continuous Integration invocation",
      "feedback metadata as proof evidence",
      "controlled scaffold metadata as proof evidence",
      "metadata verifier output as proof evidence",
      "metadata verifier completion finalization"
    ]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    expect(systemMap).toContain("v0.72-v0.83");
    expect(systemMap).toContain("ProjectDevelopmentVerificationCommandObservationPolicyContract");
    expect(systemMap).toContain("ProjectDevelopmentVerificationCommandObservationReadinessBuilder");
    expect(systemMap).toContain("ProjectDevelopmentVerificationCommandObservationPolicyAudit");
    expect(systemMap).toContain("Continuous Integration status pointer policy contract");
    expect(systemMap).toContain("metadata cannot execute command");
    expect(systemMap).toContain("metadata cannot validate command output");
    expect(systemMap).toContain("metadata cannot write ledger");
    expect(systemMap).toContain("metadata cannot close obligations");
    expect(systemMap).toContain("metadata cannot finalize completion");
    expect(systemMap).not.toContain("real command execution is implemented");
    expect(systemMap).not.toContain("command output validation is implemented");
    expect(systemMap).not.toContain("proof evidence binding is implemented");
    expect(systemMap).not.toContain("ledger writing is implemented");
    expect(systemMap).not.toContain("obligation closure is implemented");

    const source = await readFile(SOURCE_PATH, "utf8");
    const testSource = await readFile(THIS_TEST_PATH, "utf8");
    for (const fileText of [source, testSource]) {
      for (const forbidden of [
        [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
        [114, 111, 117, 116, 101],
        [104, 101, 97, 118, 121, 32, 100, 101, 112, 101, 110, 100, 101, 110, 99, 121]
      ].map((codePoints) => String.fromCodePoint(...codePoints))) {
        expect(fileText.includes(forbidden)).toBe(false);
      }
    }
  });
});
