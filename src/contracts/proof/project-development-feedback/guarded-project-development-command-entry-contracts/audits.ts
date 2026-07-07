import {
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION
} from "./constants.js";
import type {
  GuardedCommandEntryAudit
} from "./types.js";
import {
  boundaryFlagsValidRaw,
  compactLabel,
  safeId,
  safetyFlags,
  scanRawContentCarriers,
  unique,
  validateGuardedCommandEntryAudit,
  validateGuardedCommandEntryOutput,
  validateGuardedCommandEntryPolicy
} from "./validators.js";

export function auditGuardedCommandEntryOutput(policyData: unknown, outputData: unknown): GuardedCommandEntryAudit {
  const policyId = typeof policyData === "object" && policyData !== null ? safeId((policyData as Record<string, unknown>).policyId, "policy_invalid") : "policy_invalid";
  const rawContentCarrierIds = scanRawContentCarriers(outputData).map(compactLabel);
  const invalidBoundaryFlagIds = boundaryFlagsValidRaw(outputData) ? [] : ["guarded_command_entry_safety"];
  try {
    const policy = validateGuardedCommandEntryPolicy(policyData);
    const output = validateGuardedCommandEntryOutput(outputData);
    const auditFailureIds = unique([
      ...output.summary.auditFailureIds,
      ...(output.summary.singleObservationFlow ? [] : ["single_observation_flow"])
    ]);
    return validateGuardedCommandEntryAudit({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
      status: invalidBoundaryFlagIds.length === 0 && rawContentCarrierIds.length === 0 && auditFailureIds.length === 0 ? "passed" : "failed",
      commandRunId: output.commandRunId,
      policyId: policy.policyId,
      outputStatus: output.guardedLoopEntryResult.status,
      invalidBoundaryFlagIds,
      auditFailureIds,
      rawContentCarrierIds,
      notes: [],
      ...safetyFlags()
    });
  } catch (error) {
    const commandRunId = typeof outputData === "object" && outputData !== null ? safeId((outputData as Record<string, unknown>).commandRunId, "command_run_invalid") : "command_run_invalid";
    return validateGuardedCommandEntryAudit({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
      status: "failed",
      commandRunId,
      policyId,
      outputStatus: "unknown",
      invalidBoundaryFlagIds,
      auditFailureIds: ["output_validation_failed"],
      rawContentCarrierIds,
      notes: [error instanceof Error ? error.message.slice(0, 200) : "output validation failed"],
      ...safetyFlags()
    });
  }
}
