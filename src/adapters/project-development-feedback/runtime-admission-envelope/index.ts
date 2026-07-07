import {
  PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
  RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
  auditRuntimeAdmissionEnvelope,
  buildRuntimeAdmissionEnvelope,
  validateRuntimeAdmissionEnvelopePolicy,
  type RuntimeAdmissionEnvelope,
  type RuntimeAdmissionEnvelopeAudit,
  type RuntimeAdmissionEnvelopePolicy
} from "../../../contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/index.js";
import {
  validateGuardedCommandEntryOutput,
  type GuardedCommandEntryOutput
} from "../../../contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.js";

export type ProjectDevelopmentRuntimeAdmissionEnvelopeInput = {
  guardedCommandEntryOutput: GuardedCommandEntryOutput;
  policy?: RuntimeAdmissionEnvelopePolicy;
  envelopeId: string;
  createdAt: string;
};

export type ProjectDevelopmentRuntimeAdmissionEnvelopeOutput = {
  envelope: RuntimeAdmissionEnvelope;
  audit: RuntimeAdmissionEnvelopeAudit;
};

export function projectDevelopmentRuntimeAdmissionEnvelopePolicy(
  overrides: Partial<RuntimeAdmissionEnvelopePolicy> = {}
): RuntimeAdmissionEnvelopePolicy {
  return validateRuntimeAdmissionEnvelopePolicy({
    contract: RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
    policyId: "runtime_admission_envelope_policy_v094",
    deterministicJson: true,
    requiresGuardedCommandEntryOutput: true,
    agentWorkPacketReady: true,
    proofBoundary: {
      proofEvidence: false,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      finalProofBinding: false,
      finalizationAllowed: false,
      canExecuteCommand: false,
      canValidateCommandOutput: false,
      canValidateDiff: false,
      canInvokeContinuousIntegration: false,
      rawContentIncluded: false,
      rawContentAllowed: false,
      selectedReadHashIsProof: false,
      shadowBindingIsProofEvidence: false
    },
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  });
}

export function buildProjectDevelopmentRuntimeAdmissionEnvelope(
  input: ProjectDevelopmentRuntimeAdmissionEnvelopeInput
): ProjectDevelopmentRuntimeAdmissionEnvelopeOutput {
  const guardedCommandEntryOutput = validateGuardedCommandEntryOutput(input.guardedCommandEntryOutput);
  const policy = input.policy ?? projectDevelopmentRuntimeAdmissionEnvelopePolicy();
  const envelopeInput = {
    contract: RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
    envelopeId: input.envelopeId,
    createdAt: input.createdAt,
    guardedCommandEntryOutput
  };
  const envelope = buildRuntimeAdmissionEnvelope(policy, envelopeInput);
  return {
    envelope,
    audit: auditRuntimeAdmissionEnvelope(policy, envelope)
  };
}
