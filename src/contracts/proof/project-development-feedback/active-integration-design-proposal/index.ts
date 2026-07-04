import {
  type HostStepEvidenceAuthority
} from "../../host-feedback-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
  type ProjectDevelopmentActiveIntegrationDecisionResult
} from "../active-integration-decision-gate.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION = "0.56";

const PROJECT_DEVELOPMENT_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_ID = "project-development-active-integration-design-proposal-v056";

export type ActiveIntegrationDesignProposalStatus = "design_ready" | "blocked";

type ActiveIntegrationDesignScope = {
  mode: "design_only";
  domain: "project-development";
  allowedPurpose: string;
  disallowedPurpose: string;
  noRuntimeProofBehavior: true;
};

type AllowedAdapterInput = {
  inputId: string;
  kind: string;
  authority: HostStepEvidenceAuthority;
  compactSummary: string;
  rawContentAllowed: boolean;
  noRuntimeProofBehavior: true;
};

type AllowedAdapterOutput = {
  outputId: string;
  kind: string;
  mapsTo: "HostFeedbackStepSubmission" | "EvidenceHandoffBundle" | "DecisionGateInput";
  compactSummary: string;
  rawContentAllowed: boolean;
  noRuntimeProofBehavior: true;
};

type ProofSurfaceExclusionPolicy = {
  excludesLedgerEvidenceRegistry: boolean;
  excludesLedgerEvidenceBindings: boolean;
  excludesContextEvidenceCards: boolean;
  excludesContextRequiredEvidence: boolean;
  forbiddenMetadataIds: string[];
  noRuntimeProofBehavior: true;
};

type HumanApprovalPolicy = {
  requiredForRuntimeExecution: boolean;
  requiredForLedgerWrite: boolean;
  requiredForNetworkService: boolean;
  requiredForBenchmarkExpectationChange: boolean;
  requiredForRunInputsChange: boolean;
  noRuntimeProofBehavior: true;
};

type ImplementationStage = {
  stageId: string;
  order: number;
  title: string;
  allowedWork: string;
  forbiddenWork: string;
  exitGate: string;
  noRuntimeProofBehavior: true;
};

export type ProjectDevelopmentActiveIntegrationDesignProposalInput = {
  proposalVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION;
  decisionResult: ProjectDevelopmentActiveIntegrationDecisionResult;
  scope: ActiveIntegrationDesignScope;
  allowedAdapterInputs: AllowedAdapterInput[];
  allowedAdapterOutputs: AllowedAdapterOutput[];
  forbiddenRuntimeActions: string[];
  proofSurfaceExclusionPolicy: ProofSurfaceExclusionPolicy;
  humanApprovalPolicy: HumanApprovalPolicy;
  implementationStages: ImplementationStage[];
  createdAt: string;
  noRuntimeProofBehavior: true;
};

export type ProjectDevelopmentActiveIntegrationDesignProposalResult = {
  proposalVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION;
  status: ActiveIntegrationDesignProposalStatus;
  proposalId: string;
  acceptedDecisionVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION;
  designGateIds: string[];
  openDesignIssueIds: string[];
  requiredBeforeImplementation: string[];
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const VALID_AUTHORITIES: ReadonlySet<string> = new Set(["A0", "A1", "A2", "A3", "A4"]);
const VALID_OUTPUT_MAPS: ReadonlySet<string> = new Set(["HostFeedbackStepSubmission", "EvidenceHandoffBundle", "DecisionGateInput"]);
const REQUIRED_FORBIDDEN_RUNTIME_ACTIONS = [
  "command_execution",
  "file_scan",
  "file_write",
  "real_diff_validation",
  "ledger_proof_write",
  "hidden_benchmark_setup",
  "network_service"
] as const;
const REQUIRED_STAGE_IDS = ["design", "replay", "readiness", "controlled_scaffold"] as const;
const DESIGN_GATES = {
  readyDecisionAccepted: "ready_decision_accepted",
  scopeDesignOnly: "scope_design_only",
  adapterIoCompact: "adapter_io_compact",
  runtimeActionsForbidden: "runtime_actions_forbidden",
  proofSurfacePolicyDeclared: "proof_surface_policy_declared",
  humanApprovalPolicyDeclared: "human_approval_policy_declared",
  implementationStagesOrdered: "implementation_stages_ordered"
} as const;

function requireVersion(version: string): void {
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION) {
    throw new Error(`proposalVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION}`);
  }
}

function requireTrue(value: true, name: string): void {
  if (value !== true) throw new Error(`${name} must be true`);
}

function requireIsoTimestamp(value: string, name: string): void {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw new Error(`${name} must be ISO timestamp with timezone marker`);
  }
}

function requireCompactText(value: string, name: string): void {
  if (typeof value !== "string" || value.length === 0 || value.length > 2_000) throw new Error(`${name} must be compact string`);
}

function requireCompactId(value: string, name: string): void {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) throw new Error(`${name} must be compact identifier`);
}

function readyDecisionAccepted(decision: ProjectDevelopmentActiveIntegrationDecisionResult): boolean {
  return decision.decisionVersion === PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION
    && decision.status === "ready_for_active_integration_design"
    && decision.canProceedToActiveIntegrationDesign === true
    && decision.openGateIds.length === 0
    && decision.blockingReasons.length === 0
    && decision.noRuntimeProofBehavior === true;
}

function scopeReady(scope: ActiveIntegrationDesignScope): boolean {
  return scope.noRuntimeProofBehavior === true
    && scope.mode === "design_only"
    && scope.domain === "project-development"
    && typeof scope.allowedPurpose === "string"
    && scope.allowedPurpose.length > 0
    && scope.allowedPurpose.length <= 2_000
    && typeof scope.disallowedPurpose === "string"
    && scope.disallowedPurpose.length > 0
    && scope.disallowedPurpose.length <= 2_000;
}

function validateAllowedAdapterInput(input: AllowedAdapterInput, index: number): void {
  requireCompactId(input.inputId, `allowedAdapterInputs[${index}].inputId`);
  requireCompactId(input.kind, `allowedAdapterInputs[${index}].kind`);
  if (!VALID_AUTHORITIES.has(input.authority)) throw new Error(`allowedAdapterInputs[${index}].authority must be valid authority`);
  requireCompactText(input.compactSummary, `allowedAdapterInputs[${index}].compactSummary`);
  if (input.rawContentAllowed !== false) throw new Error(`allowedAdapterInputs[${index}].rawContentAllowed must be false`);
  requireTrue(input.noRuntimeProofBehavior, `allowedAdapterInputs[${index}].noRuntimeProofBehavior`);
}

function validateAllowedAdapterOutput(output: AllowedAdapterOutput, index: number): void {
  requireCompactId(output.outputId, `allowedAdapterOutputs[${index}].outputId`);
  requireCompactId(output.kind, `allowedAdapterOutputs[${index}].kind`);
  if (!VALID_OUTPUT_MAPS.has(output.mapsTo)) throw new Error(`allowedAdapterOutputs[${index}].mapsTo must be valid target`);
  requireCompactText(output.compactSummary, `allowedAdapterOutputs[${index}].compactSummary`);
  if (output.rawContentAllowed !== false) throw new Error(`allowedAdapterOutputs[${index}].rawContentAllowed must be false`);
  requireTrue(output.noRuntimeProofBehavior, `allowedAdapterOutputs[${index}].noRuntimeProofBehavior`);
}

function adapterIoReady(inputs: AllowedAdapterInput[], outputs: AllowedAdapterOutput[]): boolean {
  if (!Array.isArray(inputs) || inputs.length === 0 || !Array.isArray(outputs) || outputs.length === 0) return false;
  inputs.forEach(validateAllowedAdapterInput);
  outputs.forEach(validateAllowedAdapterOutput);
  return true;
}

function runtimeActionsReady(forbiddenRuntimeActions: string[]): boolean {
  if (!Array.isArray(forbiddenRuntimeActions)) return false;
  const actions = new Set(forbiddenRuntimeActions);
  return REQUIRED_FORBIDDEN_RUNTIME_ACTIONS.every((action) => actions.has(action));
}

function proofSurfacePolicyReady(policy: ProofSurfaceExclusionPolicy): boolean {
  if (policy.noRuntimeProofBehavior !== true) return false;
  if (
    policy.excludesLedgerEvidenceRegistry !== true
    || policy.excludesLedgerEvidenceBindings !== true
    || policy.excludesContextEvidenceCards !== true
    || policy.excludesContextRequiredEvidence !== true
  ) {
    return false;
  }
  if (!Array.isArray(policy.forbiddenMetadataIds) || policy.forbiddenMetadataIds.length === 0) return false;
  for (const metadataId of policy.forbiddenMetadataIds) requireCompactText(metadataId, "proofSurfaceExclusionPolicy.forbiddenMetadataIds");
  const forbiddenMetadataIds = new Set(policy.forbiddenMetadataIds);
  return forbiddenMetadataIds.has(PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION)
    && forbiddenMetadataIds.has(PROJECT_DEVELOPMENT_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_ID);
}

function humanApprovalPolicyReady(policy: HumanApprovalPolicy): boolean {
  return policy.noRuntimeProofBehavior === true
    && policy.requiredForRuntimeExecution === true
    && policy.requiredForLedgerWrite === true
    && policy.requiredForNetworkService === true
    && policy.requiredForBenchmarkExpectationChange === true
    && policy.requiredForRunInputsChange === true;
}

function validateImplementationStage(stage: ImplementationStage, index: number): void {
  requireCompactId(stage.stageId, `implementationStages[${index}].stageId`);
  if (!Number.isInteger(stage.order) || stage.order <= 0) throw new Error(`implementationStages[${index}].order must be positive integer`);
  requireCompactText(stage.title, `implementationStages[${index}].title`);
  requireCompactText(stage.allowedWork, `implementationStages[${index}].allowedWork`);
  requireCompactText(stage.forbiddenWork, `implementationStages[${index}].forbiddenWork`);
  requireCompactId(stage.exitGate, `implementationStages[${index}].exitGate`);
  requireTrue(stage.noRuntimeProofBehavior, `implementationStages[${index}].noRuntimeProofBehavior`);
}

function implementationStagesReady(stages: ImplementationStage[]): boolean {
  if (!Array.isArray(stages) || stages.length === 0) return false;
  stages.forEach(validateImplementationStage);
  for (let index = 1; index < stages.length; index += 1) {
    if (stages[index]!.order <= stages[index - 1]!.order) throw new Error("implementationStages order must strictly increase");
  }
  const stageIds = new Set(stages.map((stage) => stage.stageId));
  return REQUIRED_STAGE_IDS.every((stageId) => stageIds.has(stageId));
}

function addGate(
  passed: boolean,
  gateId: string,
  requiredAction: string,
  designGateIds: string[],
  openDesignIssueIds: string[],
  requiredBeforeImplementation: string[]
): void {
  if (passed) {
    designGateIds.push(gateId);
    return;
  }
  openDesignIssueIds.push(gateId);
  requiredBeforeImplementation.push(requiredAction);
}

export function buildProjectDevelopmentActiveIntegrationDesignProposal(
  input: ProjectDevelopmentActiveIntegrationDesignProposalInput
): ProjectDevelopmentActiveIntegrationDesignProposalResult {
  requireVersion(input.proposalVersion);
  requireTrue(input.noRuntimeProofBehavior, "noRuntimeProofBehavior");
  requireIsoTimestamp(input.createdAt, "createdAt");

  const designGateIds: string[] = [];
  const openDesignIssueIds: string[] = [];
  const requiredBeforeImplementation: string[] = [];

  addGate(
    readyDecisionAccepted(input.decisionResult),
    DESIGN_GATES.readyDecisionAccepted,
    "obtain a ready v0.55 active integration decision before implementation work",
    designGateIds,
    openDesignIssueIds,
    requiredBeforeImplementation
  );
  addGate(
    scopeReady(input.scope),
    DESIGN_GATES.scopeDesignOnly,
    "keep active integration work in project-development design-only scope",
    designGateIds,
    openDesignIssueIds,
    requiredBeforeImplementation
  );
  addGate(
    adapterIoReady(input.allowedAdapterInputs, input.allowedAdapterOutputs),
    DESIGN_GATES.adapterIoCompact,
    "declare compact adapter inputs and outputs with raw content disabled",
    designGateIds,
    openDesignIssueIds,
    requiredBeforeImplementation
  );
  addGate(
    runtimeActionsReady(input.forbiddenRuntimeActions),
    DESIGN_GATES.runtimeActionsForbidden,
    "forbid runtime actions before active integration implementation",
    designGateIds,
    openDesignIssueIds,
    requiredBeforeImplementation
  );
  addGate(
    proofSurfacePolicyReady(input.proofSurfaceExclusionPolicy),
    DESIGN_GATES.proofSurfacePolicyDeclared,
    "exclude design proposal metadata from ledger and context proof surfaces",
    designGateIds,
    openDesignIssueIds,
    requiredBeforeImplementation
  );
  addGate(
    humanApprovalPolicyReady(input.humanApprovalPolicy),
    DESIGN_GATES.humanApprovalPolicyDeclared,
    "require explicit human approval for runtime execution, ledger write, network service, benchmark expectation, and RunInputs changes",
    designGateIds,
    openDesignIssueIds,
    requiredBeforeImplementation
  );
  addGate(
    implementationStagesReady(input.implementationStages),
    DESIGN_GATES.implementationStagesOrdered,
    "complete ordered design, replay, readiness, and controlled scaffold stages",
    designGateIds,
    openDesignIssueIds,
    requiredBeforeImplementation
  );

  const status: ActiveIntegrationDesignProposalStatus = openDesignIssueIds.length === 0 ? "design_ready" : "blocked";
  const readyRequiredBeforeImplementation = [
    "complete_design_stage",
    "complete_replay_stage",
    "complete_readiness_stage",
    "record_explicit_human_approval_before_controlled_scaffold"
  ];
  return {
    proposalVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
    status,
    proposalId: PROJECT_DEVELOPMENT_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_ID,
    acceptedDecisionVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
    designGateIds,
    openDesignIssueIds,
    requiredBeforeImplementation: status === "design_ready" ? readyRequiredBeforeImplementation : requiredBeforeImplementation,
    noRuntimeProofBehavior: true
  };
}
