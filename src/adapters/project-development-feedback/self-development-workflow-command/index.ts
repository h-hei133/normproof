import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import {
  auditSelfDevelopmentWorkflowCommand,
  buildSelfDevelopmentWorkflowCommandResult,
  defaultSelfDevelopmentWorkflowCommandPolicy,
  parseSelfDevelopmentWorkflowCommandInputText,
  validateSelfDevelopmentWorkflowCommandInput,
  type AdmitEvidencePayload,
  type IntakeAgentResultPayload,
  type PrepareAgentWorkPayload,
  type ReevaluateProofPayload,
  type SelfDevelopmentWorkflowCommandInput,
  type SelfDevelopmentWorkflowCommandPolicy,
  type SelfDevelopmentWorkflowCommandResult
} from "../../../contracts/proof/project-development-feedback/self-development-workflow-command-contracts/index.js";
import {
  type RuntimeAdmissionEnvelopePolicy
} from "../../../contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/index.js";
import {
  type AgentResultIntakePolicy
} from "../../../contracts/proof/project-development-feedback/agent-result-intake-contracts/index.js";
import {
  type AgentWorkPacketPolicy
} from "../../../contracts/proof/project-development-feedback/agent-work-packet-contracts/index.js";
import {
  type ProofOwnedEvidenceAdmissionPolicy
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.js";
import {
  type ControlledProofReevaluationPolicy
} from "../../../contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/index.js";
import {
  buildProjectDevelopmentRuntimeAdmissionEnvelope
} from "../runtime-admission-envelope/index.js";
import {
  buildProjectDevelopmentAgentWorkPacket
} from "../agent-work-packet/index.js";
import {
  runProjectDevelopmentAgentResultReconciliation
} from "../agent-result-reconciliation/index.js";
import {
  buildProjectDevelopmentProofOwnedEvidenceAdmissionSet
} from "../proof-owned-evidence-admission-set/index.js";
import {
  runProjectDevelopmentControlledProofReevaluation,
  type ProjectDevelopmentControlledProofReevaluationRuntimeInput
} from "../../../runtime/project-development-feedback/controlled-proof-reevaluation/index.js";
import {
  buildSelfDevelopmentLocalProofPreviewRuntime,
  validateSelfDevelopmentLocalProofPreviewInput
} from "../self-development-local-proof-preview/index.js";
import type { CompiledObligationDocument } from "../../../engine/proof/compiled-obligations.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import type { RunInputs } from "../../../contracts/base/types.js";

export type SelfDevelopmentWorkflowCommandProofRuntime = Pick<
  ProjectDevelopmentControlledProofReevaluationRuntimeInput,
  "reader" | "evaluateProof" | "buildLedger"
>;

export type ProjectDevelopmentSelfDevelopmentWorkflowCommandOptions = {
  policy?: SelfDevelopmentWorkflowCommandPolicy;
  proofRuntime?: SelfDevelopmentWorkflowCommandProofRuntime;
};

function resultWithAudit(
  result: SelfDevelopmentWorkflowCommandResult,
  policy: SelfDevelopmentWorkflowCommandPolicy
): SelfDevelopmentWorkflowCommandResult {
  auditSelfDevelopmentWorkflowCommand(result, policy);
  return result;
}

async function runPrepareAgentWork(
  input: SelfDevelopmentWorkflowCommandInput,
  payload: PrepareAgentWorkPayload,
  policy: SelfDevelopmentWorkflowCommandPolicy
): Promise<SelfDevelopmentWorkflowCommandResult> {
  const runtimeAdmissionOutput = buildProjectDevelopmentRuntimeAdmissionEnvelope({
    guardedCommandEntryOutput: payload.guardedCommandEntryOutput as Parameters<typeof buildProjectDevelopmentRuntimeAdmissionEnvelope>[0]["guardedCommandEntryOutput"],
    policy: payload.runtimeAdmissionEnvelopePolicy as RuntimeAdmissionEnvelopePolicy | undefined,
    envelopeId: payload.runtimeAdmissionEnvelopeId,
    createdAt: input.createdAt
  });
  const packetOutput = buildProjectDevelopmentAgentWorkPacket({
    runtimeAdmissionEnvelope: runtimeAdmissionOutput.envelope,
    policy: payload.agentWorkPacketPolicy as AgentWorkPacketPolicy | undefined,
    packetId: payload.packetId,
    taskSummary: payload.taskSummary,
    allowedMutationPaths: payload.allowedMutationPaths,
    requiredEvidenceReturnIds: payload.requiredEvidenceReturnIds,
    requiredVerificationClaims: payload.requiredVerificationClaims,
    createdAt: input.createdAt
  });

  return resultWithAudit(buildSelfDevelopmentWorkflowCommandResult({
    commandId: input.commandId,
    mode: input.mode,
    status: "prepared",
    resultPayload: {
      runtimeAdmissionEnvelope: runtimeAdmissionOutput.envelope,
      runtimeAdmissionAudit: runtimeAdmissionOutput.audit,
      agentWorkPacket: packetOutput.packet,
      promptProjection: packetOutput.promptProjection,
      agentWorkPacketAudit: packetOutput.audit
    },
    blockedReasonIds: [],
    createdAt: input.createdAt
  }), policy);
}

async function runIntakeAgentResult(
  input: SelfDevelopmentWorkflowCommandInput,
  payload: IntakeAgentResultPayload,
  policy: SelfDevelopmentWorkflowCommandPolicy
): Promise<SelfDevelopmentWorkflowCommandResult> {
  const output = runProjectDevelopmentAgentResultReconciliation({
    packet: payload.packet as Parameters<typeof runProjectDevelopmentAgentResultReconciliation>[0]["packet"],
    promptProjection: payload.promptProjection as Parameters<typeof runProjectDevelopmentAgentResultReconciliation>[0]["promptProjection"],
    agentResult: payload.agentResult as Parameters<typeof runProjectDevelopmentAgentResultReconciliation>[0]["agentResult"],
    postWorkInventoryResult: payload.postWorkInventoryResult as Parameters<typeof runProjectDevelopmentAgentResultReconciliation>[0]["postWorkInventoryResult"],
    postWorkSelectedReadResult: payload.postWorkSelectedReadResult as Parameters<typeof runProjectDevelopmentAgentResultReconciliation>[0]["postWorkSelectedReadResult"],
    policy: payload.agentResultIntakePolicy as AgentResultIntakePolicy | undefined,
    intakeId: payload.intakeId,
    reconciliationId: payload.reconciliationId,
    createdAt: input.createdAt
  });

  return resultWithAudit(buildSelfDevelopmentWorkflowCommandResult({
    commandId: input.commandId,
    mode: input.mode,
    status: "reconciled",
    resultPayload: {
      agentResultIntake: output.intake,
      postWorkReconciliationResult: output.reconciliation,
      postWorkReconciliationAudit: output.audit
    },
    blockedReasonIds: [],
    createdAt: input.createdAt
  }), policy);
}

async function runAdmitEvidence(
  input: SelfDevelopmentWorkflowCommandInput,
  payload: AdmitEvidencePayload,
  policy: SelfDevelopmentWorkflowCommandPolicy
): Promise<SelfDevelopmentWorkflowCommandResult> {
  const output = buildProjectDevelopmentProofOwnedEvidenceAdmissionSet({
    reconciliation: payload.reconciliation as Parameters<typeof buildProjectDevelopmentProofOwnedEvidenceAdmissionSet>[0]["reconciliation"],
    intake: payload.intake as Parameters<typeof buildProjectDevelopmentProofOwnedEvidenceAdmissionSet>[0]["intake"],
    postWorkSelectedReadResult: payload.postWorkSelectedReadResult as Parameters<typeof buildProjectDevelopmentProofOwnedEvidenceAdmissionSet>[0]["postWorkSelectedReadResult"],
    candidateResult: payload.candidateResult as Parameters<typeof buildProjectDevelopmentProofOwnedEvidenceAdmissionSet>[0]["candidateResult"],
    approvalGateResult: payload.approvalGateResult as Parameters<typeof buildProjectDevelopmentProofOwnedEvidenceAdmissionSet>[0]["approvalGateResult"],
    shadowLedgerPreviewResult: payload.shadowLedgerPreviewResult as Parameters<typeof buildProjectDevelopmentProofOwnedEvidenceAdmissionSet>[0]["shadowLedgerPreviewResult"],
    policy: payload.proofOwnedEvidenceAdmissionPolicy as ProofOwnedEvidenceAdmissionPolicy | undefined,
    inputId: payload.inputId,
    admissionSetId: payload.admissionSetId,
    createdAt: input.createdAt
  });
  const blockedReasonIds = output.admissionSet.admissionDecision === "admitted" ? [] : [`admission_${output.admissionSet.admissionDecision}`];

  return resultWithAudit(buildSelfDevelopmentWorkflowCommandResult({
    commandId: input.commandId,
    mode: input.mode,
    status: output.admissionSet.admissionDecision === "admitted" ? "admitted" : "blocked",
    resultPayload: {
      admissionSet: output.admissionSet,
      admissionAudit: output.audit
    },
    blockedReasonIds,
    createdAt: input.createdAt
  }), policy);
}

async function runReevaluateProof(
  input: SelfDevelopmentWorkflowCommandInput,
  payload: ReevaluateProofPayload,
  policy: SelfDevelopmentWorkflowCommandPolicy,
  options: ProjectDevelopmentSelfDevelopmentWorkflowCommandOptions
): Promise<SelfDevelopmentWorkflowCommandResult> {
  let proofRuntime = options.proofRuntime;
  let compiledObligations = payload.compiledObligations;
  let task = payload.task;

  if (!proofRuntime && payload.localPreviewInput !== undefined) {
    const localPreviewInput = validateSelfDevelopmentLocalProofPreviewInput(payload.localPreviewInput);
    proofRuntime = buildSelfDevelopmentLocalProofPreviewRuntime(localPreviewInput);
    compiledObligations = localPreviewInput.compiledObligations;
    task = localPreviewInput.task;
  }

  if (!compiledObligations || !task || !proofRuntime) {
    return resultWithAudit(buildSelfDevelopmentWorkflowCommandResult({
      commandId: input.commandId,
      mode: input.mode,
      status: "blocked",
      resultPayload: {
        admissionSet: payload.admissionSet,
        baselineRunInputs: payload.baselineRunInputs
      },
      blockedReasonIds: ["proof_runtime_helpers_missing"],
      createdAt: input.createdAt
    }), policy);
  }

  const output = await runProjectDevelopmentControlledProofReevaluation({
    admissionSet: payload.admissionSet as ProjectDevelopmentControlledProofReevaluationRuntimeInput["admissionSet"],
    baselineRunInputs: payload.baselineRunInputs as RunInputs,
    compiledObligations: compiledObligations as CompiledObligationDocument,
    task: task as TaskManifest,
    reader: proofRuntime.reader,
    evaluateProof: proofRuntime.evaluateProof,
    buildLedger: proofRuntime.buildLedger,
    policy: payload.controlledProofReevaluationPolicy as ControlledProofReevaluationPolicy | undefined,
    resultId: payload.resultId,
    augmentationId: payload.augmentationId,
    createdAt: input.createdAt,
    evaluateOptions: payload.evaluateOptions as ProjectDevelopmentControlledProofReevaluationRuntimeInput["evaluateOptions"]
  });

  return resultWithAudit(buildSelfDevelopmentWorkflowCommandResult({
    commandId: input.commandId,
    mode: input.mode,
    status: "reevaluated",
    resultPayload: {
      controlledProofReevaluationResult: output.result,
      controlledProofReevaluationAudit: output.audit
    },
    blockedReasonIds: [],
    createdAt: input.createdAt
  }), policy);
}

export async function runProjectDevelopmentSelfDevelopmentWorkflowCommand(
  inputData: unknown,
  options: ProjectDevelopmentSelfDevelopmentWorkflowCommandOptions = {}
): Promise<SelfDevelopmentWorkflowCommandResult> {
  const input = validateSelfDevelopmentWorkflowCommandInput({
    ...(inputData as Record<string, unknown>),
    ...(options.policy ? { policy: options.policy } : {})
  });
  const policy = options.policy ?? input.policy ?? defaultSelfDevelopmentWorkflowCommandPolicy();

  if (input.mode === "prepare_agent_work") return runPrepareAgentWork(input, input.payload as PrepareAgentWorkPayload, policy);
  if (input.mode === "intake_agent_result") return runIntakeAgentResult(input, input.payload as IntakeAgentResultPayload, policy);
  if (input.mode === "admit_evidence") return runAdmitEvidence(input, input.payload as AdmitEvidencePayload, policy);
  return runReevaluateProof(input, input.payload as ReevaluateProofPayload, policy, options);
}

export async function runProjectDevelopmentSelfDevelopmentWorkflowCommandText(
  inputText: string,
  options: ProjectDevelopmentSelfDevelopmentWorkflowCommandOptions = {}
): Promise<string> {
  const input = parseSelfDevelopmentWorkflowCommandInputText(inputText);
  const output = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(input, options);
  return `${JSON.stringify(output, null, 2)}\n`;
}

export async function main(args: string[]): Promise<number> {
  if (args.length !== 1) {
    process.stderr.write("usage: project-development:self-dev <input-json>\n");
    return 1;
  }
  try {
    const inputText = await readFile(args[0], "utf8");
    process.stdout.write(await runProjectDevelopmentSelfDevelopmentWorkflowCommandText(inputText));
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    return 1;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
