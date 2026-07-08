import { describe, expect, it } from "vitest";

import {
  PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
  PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME,
  buildSelfDevelopmentWorkflowCommandResult,
  parseSelfDevelopmentWorkflowCommandInputText,
  parseSelfDevelopmentWorkflowCommandPolicyText,
  parseSelfDevelopmentWorkflowCommandResultText,
  selfDevelopmentWorkflowCommandAudit,
  selfDevelopmentWorkflowCommandBoundaryFlags,
  selfDevelopmentWorkflowCommandInput,
  selfDevelopmentWorkflowCommandPolicy,
  selfDevelopmentWorkflowCommandResult,
  validateSelfDevelopmentWorkflowCommandAudit,
  validateSelfDevelopmentWorkflowCommandInput,
  validateSelfDevelopmentWorkflowCommandPolicy,
  validateSelfDevelopmentWorkflowCommandResult,
  auditSelfDevelopmentWorkflowCommand,
  type SelfDevelopmentWorkflowCommandInput,
  type SelfDevelopmentWorkflowCommandPolicy
} from "../../src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME as CentralContractName,
  PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION as CentralVersion,
  buildSelfDevelopmentWorkflowCommandResult as CentralBuildResult
} from "../../src/contracts/index.js";

const CREATED_AT = "2026-07-07T00:00:00Z";

function policy(overrides: Partial<SelfDevelopmentWorkflowCommandPolicy> = {}): SelfDevelopmentWorkflowCommandPolicy {
  return {
    contract: PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
    policyId: "self_development_workflow_command_policy",
    deterministicJson: true,
    requiresExplicitStepMode: true,
    allowedModes: ["prepare_agent_work", "intake_agent_result", "admit_evidence", "reevaluate_proof"],
    proofBoundary: selfDevelopmentWorkflowCommandBoundaryFlags(),
    ...overrides
  };
}

function preparePayload() {
  return {
    guardedCommandEntryOutput: { commandRunId: "guarded_command_run_a" },
    runtimeAdmissionEnvelopeId: "runtime_envelope_a",
    packetId: "agent_work_packet_a",
    taskSummary: "Prepare compact project-development work.",
    allowedMutationPaths: ["README.md"],
    requiredEvidenceReturnIds: ["verification_runs"],
    requiredVerificationClaims: ["typecheck_passed"]
  };
}

function localPreviewInput() {
  return {
    evidenceBaseDir: "examples/self-development-v1/evidence",
    compiledObligations: { profile: { id: "profile_a", version: "0.1.0" }, obligations: [], sourceSummary: { "norm-profile": 0 } },
    task: {
      version: "0.5",
      taskId: "task_a",
      mode: "no-mutation",
      goal: "Run proof preview.",
      workspace: ".",
      allowsMutation: false,
      verification: { required: false, commands: [] }
    },
    readerPolicy: {
      allowFileRead: true,
      maxFileBytes: 4096,
      allowedRelativePaths: ["verification-exit-code.txt"]
    }
  };
}

function reevaluatePayload() {
  return {
    admissionSet: { admissionSetId: "admission_set_a" },
    baselineRunInputs: { runId: "run_1", taskText: "Run proof preview.", taskAllowsMutation: false, evidences: {} },
    resultId: "controlled_result_a",
    augmentationId: "augmentation_a",
    localPreviewInput: localPreviewInput()
  };
}

function input(overrides: Partial<SelfDevelopmentWorkflowCommandInput> = {}): SelfDevelopmentWorkflowCommandInput {
  return {
    contract: PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
    commandId: "self_dev_command_a",
    mode: "prepare_agent_work",
    payload: preparePayload(),
    policy: policy(),
    createdAt: CREATED_AT,
    ...overrides
  };
}

describe("project-development self-development workflow command contracts", () => {
  it("exports v0.99 contract helpers from both barrels", () => {
    expect(selfDevelopmentWorkflowCommandPolicy).toBe("selfDevelopmentWorkflowCommandPolicy");
    expect(selfDevelopmentWorkflowCommandInput).toBe("selfDevelopmentWorkflowCommandInput");
    expect(selfDevelopmentWorkflowCommandResult).toBe("selfDevelopmentWorkflowCommandResult");
    expect(selfDevelopmentWorkflowCommandAudit).toBe("selfDevelopmentWorkflowCommandAudit");
    expect(CentralContractName).toBe(PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME);
    expect(CentralVersion).toBe(PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION);
    expect(CentralBuildResult).toBe(buildSelfDevelopmentWorkflowCommandResult);
  });

  it("validates policy, input, result, and audit", () => {
    const currentInput = input();
    const result = buildSelfDevelopmentWorkflowCommandResult({
      commandId: currentInput.commandId,
      mode: currentInput.mode,
      status: "prepared",
      resultPayload: { runtimeAdmissionEnvelope: { envelopeId: "runtime_envelope_a" } },
      blockedReasonIds: [],
      createdAt: CREATED_AT
    });
    const audit = auditSelfDevelopmentWorkflowCommand(result, currentInput.policy);

    expect(validateSelfDevelopmentWorkflowCommandPolicy(policy()).policyId).toBe("self_development_workflow_command_policy");
    expect(validateSelfDevelopmentWorkflowCommandInput(currentInput).mode).toBe("prepare_agent_work");
    expect(validateSelfDevelopmentWorkflowCommandResult(result).status).toBe("prepared");
    expect(validateSelfDevelopmentWorkflowCommandAudit(audit).status).toBe("passed");
  });

  it("parses deterministic JSON payloads", () => {
    const currentPolicy = policy();
    const currentInput = input({ policy: currentPolicy });
    const result = buildSelfDevelopmentWorkflowCommandResult({
      commandId: currentInput.commandId,
      mode: currentInput.mode,
      status: "prepared",
      resultPayload: { packet: { packetId: "agent_work_packet_a" } },
      blockedReasonIds: [],
      createdAt: CREATED_AT
    });

    expect(parseSelfDevelopmentWorkflowCommandPolicyText(JSON.stringify(currentPolicy))).toEqual(currentPolicy);
    expect(parseSelfDevelopmentWorkflowCommandInputText(JSON.stringify(currentInput))).toEqual(currentInput);
    expect(parseSelfDevelopmentWorkflowCommandResultText(JSON.stringify(result))).toEqual(result);
  });

  it("rejects unknown modes, missing payloads, unknown payload keys, and raw content carriers", () => {
    expect(() => validateSelfDevelopmentWorkflowCommandInput(input({ mode: "unknown" as SelfDevelopmentWorkflowCommandInput["mode"] }))).toThrow("mode");
    expect(() => validateSelfDevelopmentWorkflowCommandInput({ ...input(), payload: undefined })).toThrow("payload");
    expect(() => validateSelfDevelopmentWorkflowCommandInput(input({ payload: { ...preparePayload(), extraKey: true } as SelfDevelopmentWorkflowCommandInput["payload"] }))).toThrow("extraKey");
    expect(() => validateSelfDevelopmentWorkflowCommandInput(input({ payload: { ...preparePayload(), rawContent: "not allowed" } as SelfDevelopmentWorkflowCommandInput["payload"] }))).toThrow("raw content");
  });

  it("accepts local preview input only under reevaluate_proof", () => {
    const currentInput = input({ mode: "reevaluate_proof", payload: reevaluatePayload() as SelfDevelopmentWorkflowCommandInput["payload"] });
    const validated = validateSelfDevelopmentWorkflowCommandInput(currentInput);

    expect(validated.payload).toMatchObject({
      resultId: "controlled_result_a",
      localPreviewInput: {
        evidenceBaseDir: "examples/self-development-v1/evidence",
        readerPolicy: {
          allowFileRead: true,
          allowedRelativePaths: ["verification-exit-code.txt"]
        }
      }
    });
    expect(() => validateSelfDevelopmentWorkflowCommandInput(input({
      payload: { ...preparePayload(), localPreviewInput: localPreviewInput() } as SelfDevelopmentWorkflowCommandInput["payload"]
    }))).toThrow("localPreviewInput");
    expect(() => validateSelfDevelopmentWorkflowCommandInput(input({
      mode: "reevaluate_proof",
      payload: {
        ...reevaluatePayload(),
        localPreviewInput: {
          ...localPreviewInput(),
          rawContent: "not allowed"
        }
      } as SelfDevelopmentWorkflowCommandInput["payload"]
    }))).toThrow("raw content");
  });

  it("keeps public command proof boundaries locked", () => {
    const flags = selfDevelopmentWorkflowCommandBoundaryFlags();
    expect(flags.publicCommandOnly).toBe(true);
    expect(flags.stepModeOnly).toBe(true);
    expect(flags.proofEvidence).toBe(false);
    expect(flags.canExecuteAgent).toBe(false);
    expect(flags.canExecuteCommand).toBe(false);
    expect(flags.canPatchLedger).toBe(false);
    expect(flags.canWriteLedger).toBe(false);
    expect(flags.canWriteVerdict).toBe(false);
    expect(flags.canWriteProofArtifacts).toBe(false);
    expect(flags.canCloseObligationsByCommand).toBe(false);
    expect(flags.rawContentIncluded).toBe(false);
    expect(flags.rawContentAllowed).toBe(false);
  });

  it("audits unsafe result boundary flags as failed without treating metadata as proof", () => {
    const result = {
      ...buildSelfDevelopmentWorkflowCommandResult({
        commandId: "self_dev_command_a",
        mode: "admit_evidence",
        status: "admitted",
        resultPayload: { admissionSet: { admissionSetId: "admission_set_a" } },
        blockedReasonIds: [],
        createdAt: CREATED_AT
      }),
      proofBoundary: {
        ...selfDevelopmentWorkflowCommandBoundaryFlags(),
        canPatchLedger: true as false
      }
    };

    const audit = auditSelfDevelopmentWorkflowCommand(result, policy());
    expect(audit.status).toBe("failed");
    expect(audit.invalidBoundaryFlagIds).toContain("canPatchLedger");
    expect(audit.proofBoundary.proofEvidence).toBe(false);
  });
});
