import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
  type ProjectDevelopmentActiveIntegrationDesignProposalResult
} from "../active-integration-design-proposal/index.js";
import { type HostStepEvidenceAuthority } from "../../host-feedback-contracts.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION = "0.57";

export type HostAdapterObservationKind =
  | "command_metadata"
  | "file_metadata"
  | "diff_metadata"
  | "handoff_metadata"
  | "decision_metadata";

export type HostAdapterInvocationStatus = "invocation_ready" | "blocked";

export type HostAdapterCapabilityDeclaration = {
  capabilityVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION;
  adapterId: string;
  supportedObservationKinds: HostAdapterObservationKind[];
  canExecuteCommands: boolean;
  canScanFiles: boolean;
  canReadFiles: boolean;
  canWriteFiles: boolean;
  canValidateRealDiff: boolean;
  canWriteLedgerProof: boolean;
  canCallNetworkService: boolean;
  rawContentAllowed: boolean;
  noRuntimeProofBehavior: boolean;
};

export type HostAdapterInvocation = {
  invocationId: string;
  sessionId: string;
  runId: string;
  loopId: string;
  requestedObservationKinds: HostAdapterObservationKind[];
  purpose: string;
  consentRequired: boolean;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type HostAdapterObservation = {
  observationId: string;
  kind: HostAdapterObservationKind;
  authority: HostStepEvidenceAuthority;
  present: boolean;
  status: "present" | "missing";
  compactSummary: string;
  pointer: string;
  rawContentAllowed: boolean;
  estimatedBytes: number;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type HostAdapterObservationBatch = {
  batchId: string;
  invocationId: string;
  sessionId: string;
  runId: string;
  loopId: string;
  observations: HostAdapterObservation[];
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type HostAdapterSubmissionMapping = {
  mappingId: string;
  invocationId: string;
  batchId: string;
  target: "HostFeedbackStepSubmission" | "EvidenceHandoffBundle" | "DecisionGateInput";
  observationIds: string[];
  outputSummary: string;
  rawContentAllowed: boolean;
  noRuntimeProofBehavior: boolean;
};

export type ProjectDevelopmentHostAdapterInvocationInput = {
  invocationVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION;
  designProposalResult: ProjectDevelopmentActiveIntegrationDesignProposalResult;
  capabilityDeclaration: HostAdapterCapabilityDeclaration;
  invocation: HostAdapterInvocation;
  observationBatch: HostAdapterObservationBatch;
  submissionMapping: HostAdapterSubmissionMapping;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ProjectDevelopmentHostAdapterInvocationResult = {
  invocationVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION;
  status: HostAdapterInvocationStatus;
  acceptedDesignProposalVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION;
  contractGateIds: string[];
  openContractIssueIds: string[];
  requiredBeforeAdapterUse: string[];
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const VALID_AUTHORITIES: ReadonlySet<string> = new Set(["A0", "A1", "A2", "A3", "A4"]);
const VALID_OBSERVATION_KINDS: ReadonlySet<string> = new Set([
  "command_metadata",
  "file_metadata",
  "diff_metadata",
  "handoff_metadata",
  "decision_metadata"
]);
const VALID_MAPPING_TARGETS: ReadonlySet<string> = new Set([
  "HostFeedbackStepSubmission",
  "EvidenceHandoffBundle",
  "DecisionGateInput"
]);

const CONTRACT_GATES = {
  designProposalReady: "design_proposal_ready",
  capabilityCompactOnly: "capability_compact_only",
  invocationCompactAndConsented: "invocation_compact_and_consented",
  observationBatchMatchesInvocation: "observation_batch_matches_invocation",
  observationsCompactMetadata: "observations_compact_metadata",
  submissionMappingCompact: "submission_mapping_compact"
} as const;

const READY_REQUIRED_BEFORE_ADAPTER_USE = [
  "obtain_explicit_human_consent_before_adapter_use",
  "keep_invocation_metadata_out_of_proof_surfaces"
] as const;

function requireVersion(version: unknown, name: string): void {
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION}`);
  }
}

function requireBool(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${name} must be boolean`);
  return value;
}

function requireTrue(value: unknown, name: string): void {
  if (value !== true) throw new Error(`${name} must be true`);
}

function requireFalse(value: unknown, name: string): void {
  if (value !== false) throw new Error(`${name} must be false`);
}

function requireCompactId(value: unknown, name: string): string {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) throw new Error(`${name} must be compact identifier`);
  return value;
}

function requireCompactText(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 2_000) throw new Error(`${name} must be compact string`);
  return value;
}

function requireIsoTimestamp(value: unknown, name: string): void {
  if (typeof value !== "string" || !ISO_TIMESTAMP_WITH_TZ.test(value)) {
    throw new Error(`${name} must be ISO timestamp with timezone marker`);
  }
}

function requireObservationKind(value: unknown, name: string): HostAdapterObservationKind {
  if (typeof value !== "string" || !VALID_OBSERVATION_KINDS.has(value)) throw new Error(`${name} must be valid observation kind`);
  return value as HostAdapterObservationKind;
}

function rejectDuplicate(values: readonly string[], name: string): void {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) throw new Error(`duplicate ${name}: ${value}`);
    seen.add(value);
  }
}

function requireNonEmptyArray<T>(value: T[], name: string): void {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${name} must be non-empty array`);
}

function validateDesignProposalShape(result: ProjectDevelopmentActiveIntegrationDesignProposalResult): void {
  if (result.proposalVersion !== PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION) {
    throw new Error("designProposalResult.proposalVersion must be 0.56");
  }
  requireCompactId(result.proposalId, "designProposalResult.proposalId");
  if (!Array.isArray(result.designGateIds)) throw new Error("designProposalResult.designGateIds must be array");
  if (!Array.isArray(result.openDesignIssueIds)) throw new Error("designProposalResult.openDesignIssueIds must be array");
  if (!Array.isArray(result.requiredBeforeImplementation)) {
    throw new Error("designProposalResult.requiredBeforeImplementation must be array");
  }
  requireTrue(result.noRuntimeProofBehavior, "designProposalResult.noRuntimeProofBehavior");
}

function validateCapabilityDeclaration(capability: HostAdapterCapabilityDeclaration): void {
  requireVersion(capability.capabilityVersion, "capabilityDeclaration.capabilityVersion");
  requireCompactId(capability.adapterId, "capabilityDeclaration.adapterId");
  requireNonEmptyArray(capability.supportedObservationKinds, "capabilityDeclaration.supportedObservationKinds");
  const kinds = capability.supportedObservationKinds.map((kind, index) =>
    requireObservationKind(kind, `capabilityDeclaration.supportedObservationKinds[${index}]`)
  );
  rejectDuplicate(kinds, "supportedObservationKind");
  requireBool(capability.canExecuteCommands, "capabilityDeclaration.canExecuteCommands");
  requireBool(capability.canScanFiles, "capabilityDeclaration.canScanFiles");
  requireBool(capability.canReadFiles, "capabilityDeclaration.canReadFiles");
  requireBool(capability.canWriteFiles, "capabilityDeclaration.canWriteFiles");
  requireBool(capability.canValidateRealDiff, "capabilityDeclaration.canValidateRealDiff");
  requireBool(capability.canWriteLedgerProof, "capabilityDeclaration.canWriteLedgerProof");
  requireBool(capability.canCallNetworkService, "capabilityDeclaration.canCallNetworkService");
  requireBool(capability.rawContentAllowed, "capabilityDeclaration.rawContentAllowed");
  requireTrue(capability.noRuntimeProofBehavior, "capabilityDeclaration.noRuntimeProofBehavior");
}

function validateInvocation(invocation: HostAdapterInvocation): void {
  requireCompactId(invocation.invocationId, "invocation.invocationId");
  requireCompactId(invocation.sessionId, "invocation.sessionId");
  requireCompactId(invocation.runId, "invocation.runId");
  requireCompactId(invocation.loopId, "invocation.loopId");
  requireNonEmptyArray(invocation.requestedObservationKinds, "invocation.requestedObservationKinds");
  invocation.requestedObservationKinds.forEach((kind, index) => requireObservationKind(kind, `invocation.requestedObservationKinds[${index}]`));
  requireCompactText(invocation.purpose, "invocation.purpose");
  requireBool(invocation.consentRequired, "invocation.consentRequired");
  requireIsoTimestamp(invocation.createdAt, "invocation.createdAt");
  requireTrue(invocation.noRuntimeProofBehavior, "invocation.noRuntimeProofBehavior");
}

function validateObservation(observation: HostAdapterObservation, index: number): void {
  requireCompactId(observation.observationId, `observationBatch.observations[${index}].observationId`);
  requireObservationKind(observation.kind, `observationBatch.observations[${index}].kind`);
  if (!VALID_AUTHORITIES.has(observation.authority)) {
    throw new Error(`observationBatch.observations[${index}].authority must be valid authority`);
  }
  requireBool(observation.present, `observationBatch.observations[${index}].present`);
  if (observation.status !== "present" && observation.status !== "missing") {
    throw new Error(`observationBatch.observations[${index}].status must be present or missing`);
  }
  if ((observation.present && observation.status !== "present") || (!observation.present && observation.status !== "missing")) {
    throw new Error(`observationBatch.observations[${index}].status must match present`);
  }
  requireCompactText(observation.compactSummary, `observationBatch.observations[${index}].compactSummary`);
  requireCompactText(observation.pointer, `observationBatch.observations[${index}].pointer`);
  requireFalse(observation.rawContentAllowed, `observationBatch.observations[${index}].rawContentAllowed`);
  if (!Number.isInteger(observation.estimatedBytes) || observation.estimatedBytes < 0) {
    throw new Error(`observationBatch.observations[${index}].estimatedBytes must be non-negative integer`);
  }
  requireIsoTimestamp(observation.createdAt, `observationBatch.observations[${index}].createdAt`);
  requireTrue(observation.noRuntimeProofBehavior, `observationBatch.observations[${index}].noRuntimeProofBehavior`);
}

function validateObservationBatch(batch: HostAdapterObservationBatch): void {
  requireCompactId(batch.batchId, "observationBatch.batchId");
  requireCompactId(batch.invocationId, "observationBatch.invocationId");
  requireCompactId(batch.sessionId, "observationBatch.sessionId");
  requireCompactId(batch.runId, "observationBatch.runId");
  requireCompactId(batch.loopId, "observationBatch.loopId");
  requireNonEmptyArray(batch.observations, "observationBatch.observations");
  batch.observations.forEach(validateObservation);
  rejectDuplicate(batch.observations.map((observation) => observation.observationId), "observationId");
  requireIsoTimestamp(batch.createdAt, "observationBatch.createdAt");
  requireTrue(batch.noRuntimeProofBehavior, "observationBatch.noRuntimeProofBehavior");
}

function validateSubmissionMapping(mapping: HostAdapterSubmissionMapping): void {
  requireCompactId(mapping.mappingId, "submissionMapping.mappingId");
  requireCompactId(mapping.invocationId, "submissionMapping.invocationId");
  requireCompactId(mapping.batchId, "submissionMapping.batchId");
  if (!VALID_MAPPING_TARGETS.has(mapping.target)) throw new Error("submissionMapping.target must be valid target");
  requireNonEmptyArray(mapping.observationIds, "submissionMapping.observationIds");
  mapping.observationIds.forEach((observationId, index) => requireCompactId(observationId, `submissionMapping.observationIds[${index}]`));
  requireCompactText(mapping.outputSummary, "submissionMapping.outputSummary");
  requireFalse(mapping.rawContentAllowed, "submissionMapping.rawContentAllowed");
  requireTrue(mapping.noRuntimeProofBehavior, "submissionMapping.noRuntimeProofBehavior");
}

function designProposalReady(result: ProjectDevelopmentActiveIntegrationDesignProposalResult): boolean {
  return result.proposalVersion === PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION
    && result.status === "design_ready"
    && result.openDesignIssueIds.length === 0
    && result.noRuntimeProofBehavior === true;
}

function capabilityCompactOnly(capability: HostAdapterCapabilityDeclaration): boolean {
  return capability.canExecuteCommands === false
    && capability.canScanFiles === false
    && capability.canReadFiles === false
    && capability.canWriteFiles === false
    && capability.canValidateRealDiff === false
    && capability.canWriteLedgerProof === false
    && capability.canCallNetworkService === false
    && capability.rawContentAllowed === false
    && capability.noRuntimeProofBehavior === true;
}

function invocationCompactAndConsented(
  invocation: HostAdapterInvocation,
  capability: HostAdapterCapabilityDeclaration
): boolean {
  const supportedKinds = new Set(capability.supportedObservationKinds);
  return invocation.consentRequired === true
    && invocation.requestedObservationKinds.every((kind) => supportedKinds.has(kind))
    && invocation.noRuntimeProofBehavior === true;
}

function observationBatchMatchesInvocation(batch: HostAdapterObservationBatch, invocation: HostAdapterInvocation): boolean {
  return batch.invocationId === invocation.invocationId
    && batch.sessionId === invocation.sessionId
    && batch.runId === invocation.runId
    && batch.loopId === invocation.loopId
    && batch.noRuntimeProofBehavior === true;
}

function observationsCompactMetadata(batch: HostAdapterObservationBatch, invocation: HostAdapterInvocation): boolean {
  const requestedKinds = new Set(invocation.requestedObservationKinds);
  return batch.observations.every((observation) =>
    requestedKinds.has(observation.kind)
    && observation.rawContentAllowed === false
    && observation.noRuntimeProofBehavior === true
  );
}

function submissionMappingCompact(
  mapping: HostAdapterSubmissionMapping,
  invocation: HostAdapterInvocation,
  batch: HostAdapterObservationBatch
): boolean {
  const observationIds = new Set(batch.observations.map((observation) => observation.observationId));
  return mapping.invocationId === invocation.invocationId
    && mapping.batchId === batch.batchId
    && mapping.observationIds.every((observationId) => observationIds.has(observationId))
    && mapping.rawContentAllowed === false
    && mapping.noRuntimeProofBehavior === true;
}

function addGate(
  passed: boolean,
  gateId: string,
  requiredAction: string,
  contractGateIds: string[],
  openContractIssueIds: string[],
  requiredBeforeAdapterUse: string[]
): void {
  if (passed) {
    contractGateIds.push(gateId);
    return;
  }
  openContractIssueIds.push(gateId);
  requiredBeforeAdapterUse.push(requiredAction);
}

export function validateProjectDevelopmentHostAdapterInvocation(
  input: ProjectDevelopmentHostAdapterInvocationInput
): ProjectDevelopmentHostAdapterInvocationResult {
  requireVersion(input.invocationVersion, "invocationVersion");
  requireIsoTimestamp(input.createdAt, "createdAt");
  requireTrue(input.noRuntimeProofBehavior, "noRuntimeProofBehavior");
  validateDesignProposalShape(input.designProposalResult);
  validateCapabilityDeclaration(input.capabilityDeclaration);
  validateInvocation(input.invocation);
  validateObservationBatch(input.observationBatch);
  validateSubmissionMapping(input.submissionMapping);

  const contractGateIds: string[] = [];
  const openContractIssueIds: string[] = [];
  const requiredBeforeAdapterUse: string[] = [];

  addGate(
    designProposalReady(input.designProposalResult),
    CONTRACT_GATES.designProposalReady,
    "obtain a v0.56 design_ready active integration design proposal",
    contractGateIds,
    openContractIssueIds,
    requiredBeforeAdapterUse
  );
  addGate(
    capabilityCompactOnly(input.capabilityDeclaration),
    CONTRACT_GATES.capabilityCompactOnly,
    "declare compact-only adapter capability with all execution and raw content flags disabled",
    contractGateIds,
    openContractIssueIds,
    requiredBeforeAdapterUse
  );
  addGate(
    invocationCompactAndConsented(input.invocation, input.capabilityDeclaration),
    CONTRACT_GATES.invocationCompactAndConsented,
    "request only supported compact observation kinds and require explicit consent",
    contractGateIds,
    openContractIssueIds,
    requiredBeforeAdapterUse
  );
  addGate(
    observationBatchMatchesInvocation(input.observationBatch, input.invocation),
    CONTRACT_GATES.observationBatchMatchesInvocation,
    "make observation batch ids match the invocation ids",
    contractGateIds,
    openContractIssueIds,
    requiredBeforeAdapterUse
  );
  addGate(
    observationsCompactMetadata(input.observationBatch, input.invocation),
    CONTRACT_GATES.observationsCompactMetadata,
    "submit only compact observations for requested metadata kinds",
    contractGateIds,
    openContractIssueIds,
    requiredBeforeAdapterUse
  );
  addGate(
    submissionMappingCompact(input.submissionMapping, input.invocation, input.observationBatch),
    CONTRACT_GATES.submissionMappingCompact,
    "map only existing compact observations to an allowed submission target",
    contractGateIds,
    openContractIssueIds,
    requiredBeforeAdapterUse
  );

  const status: HostAdapterInvocationStatus = openContractIssueIds.length === 0 ? "invocation_ready" : "blocked";
  return {
    invocationVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
    status,
    acceptedDesignProposalVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
    contractGateIds,
    openContractIssueIds,
    requiredBeforeAdapterUse: status === "invocation_ready" ? [...READY_REQUIRED_BEFORE_ADAPTER_USE] : requiredBeforeAdapterUse,
    noRuntimeProofBehavior: true
  };
}
