import {
  PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION
} from "./constants.js";
import type {
  RuntimeAdmissionEnvelopeAudit
} from "./types.js";
import {
  boundaryFlagsValidRaw,
  compactLabel,
  proofBoundaryFlags,
  runtimeBoundaryFlags,
  safeId,
  scanRawContentCarriers,
  unique,
  validateRuntimeAdmissionEnvelope,
  validateRuntimeAdmissionEnvelopeAudit,
  validateRuntimeAdmissionEnvelopePolicy
} from "./validators.js";

export function auditRuntimeAdmissionEnvelope(policyData: unknown, envelopeData: unknown): RuntimeAdmissionEnvelopeAudit {
  const policyId = typeof policyData === "object" && policyData !== null ? safeId((policyData as Record<string, unknown>).policyId, "policy_invalid") : "policy_invalid";
  const rawContentCarrierIds = scanRawContentCarriers(envelopeData).map(compactLabel);
  const invalidBoundaryFlagIds = boundaryFlagsValidRaw(envelopeData) ? [] : ["runtime_admission_envelope_proof_boundary"];
  try {
    const policy = validateRuntimeAdmissionEnvelopePolicy(policyData);
    const envelope = validateRuntimeAdmissionEnvelope(envelopeData);
    const auditFailureIds = unique([
      ...(JSON.stringify(envelope.deniedProofSignals) === JSON.stringify(envelope.summary.deniedProofSignals) ? [] : ["denied_proof_signals_mismatch"]),
      ...(JSON.stringify(envelope.requiredHostActions) === JSON.stringify(envelope.summary.requiredHostActions) ? [] : ["required_host_actions_mismatch"])
    ]);
    return validateRuntimeAdmissionEnvelopeAudit({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
      status: invalidBoundaryFlagIds.length === 0 && rawContentCarrierIds.length === 0 && auditFailureIds.length === 0 ? "passed" : "failed",
      envelopeId: envelope.envelopeId,
      commandRunId: envelope.commandRunId,
      policyId: policy.policyId,
      admissionStatus: envelope.admissionStatus,
      invalidBoundaryFlagIds,
      auditFailureIds,
      rawContentCarrierIds,
      notes: [],
      proofBoundary: proofBoundaryFlags(),
      ...runtimeBoundaryFlags()
    });
  } catch (error) {
    const envelopeId = typeof envelopeData === "object" && envelopeData !== null ? safeId((envelopeData as Record<string, unknown>).envelopeId, "envelope_invalid") : "envelope_invalid";
    const commandRunId = typeof envelopeData === "object" && envelopeData !== null ? safeId((envelopeData as Record<string, unknown>).commandRunId, "command_run_invalid") : "command_run_invalid";
    return validateRuntimeAdmissionEnvelopeAudit({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
      status: "failed",
      envelopeId,
      commandRunId,
      policyId,
      admissionStatus: "unknown",
      invalidBoundaryFlagIds,
      auditFailureIds: ["envelope_validation_failed"],
      rawContentCarrierIds,
      notes: [error instanceof Error ? error.message.slice(0, 200) : "envelope validation failed"],
      proofBoundary: proofBoundaryFlags(),
      ...runtimeBoundaryFlags()
    });
  }
}
