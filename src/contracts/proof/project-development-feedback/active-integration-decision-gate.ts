import {
  validateProjectDevelopmentFeedbackProfile,
  type ProjectDevelopmentFeedbackProfile
} from "../project-development-feedback-profile-contracts.js";
import {
  validateHostFeedbackSession,
  type HostFeedbackSession
} from "./adapter-boundary-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
  type ProjectDevelopmentDogfoodScenarioResult
} from "./self-development-dogfood-scenario.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION = "0.55";

export type ActiveIntegrationDecisionStatus = "ready_for_active_integration_design" | "deferred" | "blocked";

type BenchmarkTotals = {
  totalCaseCount: number;
  provenCount: number;
  notProvenCount: number;
  failedCount: number;
};

type ProofSurfaceCheck = {
  checked: boolean;
  checkedSurfaceNames: string[];
  forbiddenIdsChecked: string[];
  generatedRequestIdsIncluded: boolean;
  noRuntimeProofBehavior: true;
};

type DocumentationCheck = {
  checked: boolean;
  checkedPath: string;
  v054DogfoodPresent: boolean;
  v055DecisionGatePresent: boolean;
  noRuntimeProofBehavior: true;
};

type BoundaryCheck = {
  activeRuntimeAdded: boolean;
  activeVerifierAdded: boolean;
  ledgerProofWriteAdded: boolean;
  hiddenBenchmarkSetupAdded: boolean;
  networkServiceAdded: boolean;
  noRuntimeProofBehavior: true;
};

export type ProjectDevelopmentActiveIntegrationDecisionInput = {
  decisionVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION;
  profile: ProjectDevelopmentFeedbackProfile;
  session: HostFeedbackSession;
  dogfoodResult: ProjectDevelopmentDogfoodScenarioResult;
  softwareBenchmarkTotals: BenchmarkTotals;
  crossDomainBenchmarkTotals: BenchmarkTotals;
  proofSurfaceCheck: ProofSurfaceCheck;
  documentationCheck: DocumentationCheck;
  boundaryCheck: BoundaryCheck;
  sourceTemplateIds: string[];
  createdAt: string;
  noRuntimeProofBehavior: true;
};

export type ProjectDevelopmentActiveIntegrationDecisionResult = {
  decisionVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION;
  status: ActiveIntegrationDecisionStatus;
  canProceedToActiveIntegrationDesign: boolean;
  satisfiedGateIds: string[];
  openGateIds: string[];
  blockingReasons: string[];
  deferredReasons: string[];
  requiredBeforeActiveIntegration: string[];
  noRuntimeProofBehavior: true;
};

const EXPECTED_DOGFOOD_EVIDENCE_IDS = [
  "typecheck_command",
  "typecheck_exit_code",
  "test_command",
  "test_exit_code",
  "benchmark_command",
  "benchmark_exit_code"
] as const;

const REQUIRED_PROOF_SURFACES = [
  "ledger evidenceRegistry",
  "ledger evidenceBindings",
  "context bundle evidenceCards",
  "context bundle requiredEvidence"
] as const;

const DIRECTION_DOCS_PATH = "docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md";
const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;

function requireVersion(version: string): void {
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION) {
    throw new Error(`decisionVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION}`);
  }
}

function requireIsoTimestamp(value: string, name: string): void {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw new Error(`${name} must be ISO timestamp with timezone marker`);
  }
}

function requireTrue(value: true, name: string): void {
  if (value !== true) throw new Error(`${name} must be true`);
}

function requireSourceTemplateIds(sourceTemplateIds: string[]): void {
  if (!Array.isArray(sourceTemplateIds) || sourceTemplateIds.length === 0) throw new Error("sourceTemplateIds must not be empty");
  const seen = new Set<string>();
  for (const sourceTemplateId of sourceTemplateIds) {
    if (typeof sourceTemplateId !== "string" || !COMPACT_IDENTIFIER.test(sourceTemplateId)) {
      throw new Error("sourceTemplateIds must be compact identifiers");
    }
    if (seen.has(sourceTemplateId)) throw new Error("duplicate sourceTemplateIds");
    seen.add(sourceTemplateId);
  }
}

function totalsEqual(actual: BenchmarkTotals, expected: BenchmarkTotals): boolean {
  return actual.totalCaseCount === expected.totalCaseCount
    && actual.provenCount === expected.provenCount
    && actual.notProvenCount === expected.notProvenCount
    && actual.failedCount === expected.failedCount;
}

function dogfoodReady(result: ProjectDevelopmentDogfoodScenarioResult): boolean {
  if (result.scenarioVersion !== PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION) return false;
  if (result.noRuntimeProofBehavior !== true) return false;
  if (result.scenarioSummary.initialStatus !== "repair_required") return false;
  if (result.scenarioSummary.afterTypecheckStatus !== "repair_required") return false;
  if (result.scenarioSummary.finalStatus !== "continue_allowed") return false;
  if (result.scenarioSummary.finalCanFinalize !== true) return false;
  if (result.scenarioSummary.remainingMissingEvidenceIds.length !== 0) return false;
  const satisfied = new Set(result.scenarioSummary.satisfiedEvidenceIds);
  return EXPECTED_DOGFOOD_EVIDENCE_IDS.every((evidenceId) => satisfied.has(evidenceId));
}

function expectedProofSurfaceIds(input: ProjectDevelopmentActiveIntegrationDecisionInput): string[] {
  return [
    PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
    PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
    input.profile.profileId,
    input.session.sessionId,
    input.session.runId,
    input.session.loopId,
    ...input.sourceTemplateIds,
    ...input.dogfoodResult.shellResult.stepResults.map((entry) => entry.packet.requestId),
    ...input.dogfoodResult.shellResult.stepResults.map((entry) => entry.resultId),
    ...input.dogfoodResult.shellResult.stepResults.map((entry) => entry.packet.packetId),
    ...input.dogfoodResult.shellResult.stepResults.flatMap((entry) => entry.packet.items.map((item) => item.id)),
    ...input.dogfoodResult.shellResult.stepResults.flatMap((entry) => entry.packet.repairInstructions.map((repair) => repair.id)),
    ...input.dogfoodResult.shellResult.handoffResults.map((validation) => validation.bundleId),
    ...input.dogfoodResult.shellResult.handoffResults.flatMap((validation) => validation.providedEvidenceIds)
  ];
}

function proofSurfaceReady(input: ProjectDevelopmentActiveIntegrationDecisionInput): boolean {
  const check = input.proofSurfaceCheck;
  if (check.noRuntimeProofBehavior !== true) return false;
  if (check.checked !== true) return false;
  if (check.generatedRequestIdsIncluded !== true) return false;
  if (!Array.isArray(check.forbiddenIdsChecked) || check.forbiddenIdsChecked.length === 0) return false;
  const surfaces = new Set(check.checkedSurfaceNames);
  if (!REQUIRED_PROOF_SURFACES.every((surface) => surfaces.has(surface))) return false;
  const forbiddenIdsChecked = new Set(check.forbiddenIdsChecked);
  return expectedProofSurfaceIds(input).every((id) => forbiddenIdsChecked.has(id));
}

function documentationReady(check: DocumentationCheck): boolean {
  return check.noRuntimeProofBehavior === true
    && check.checked === true
    && check.checkedPath === DIRECTION_DOCS_PATH
    && check.v054DogfoodPresent === true
    && check.v055DecisionGatePresent === true;
}

function boundaryReady(check: BoundaryCheck): boolean {
  return check.noRuntimeProofBehavior === true
    && check.activeRuntimeAdded === false
    && check.activeVerifierAdded === false
    && check.ledgerProofWriteAdded === false
    && check.hiddenBenchmarkSetupAdded === false
    && check.networkServiceAdded === false;
}

function addGate(
  passed: boolean,
  gateId: string,
  reason: string,
  requiredAction: string,
  satisfiedGateIds: string[],
  openGateIds: string[],
  blockingReasons: string[],
  requiredBeforeActiveIntegration: string[]
): void {
  if (passed) {
    satisfiedGateIds.push(gateId);
    return;
  }
  openGateIds.push(gateId);
  blockingReasons.push(reason);
  requiredBeforeActiveIntegration.push(requiredAction);
}

export function runProjectDevelopmentActiveIntegrationDecisionGate(
  input: ProjectDevelopmentActiveIntegrationDecisionInput
): ProjectDevelopmentActiveIntegrationDecisionResult {
  requireVersion(input.decisionVersion);
  requireTrue(input.noRuntimeProofBehavior, "noRuntimeProofBehavior");
  requireIsoTimestamp(input.createdAt, "createdAt");
  validateProjectDevelopmentFeedbackProfile(input.profile);
  validateHostFeedbackSession(input.session);
  requireSourceTemplateIds(input.sourceTemplateIds);

  const satisfiedGateIds: string[] = [];
  const openGateIds: string[] = [];
  const blockingReasons: string[] = [];
  const requiredBeforeActiveIntegration: string[] = [];

  addGate(
    true,
    "contract_profile_valid",
    "contract profile must validate",
    "provide a valid project development feedback profile",
    satisfiedGateIds,
    openGateIds,
    blockingReasons,
    requiredBeforeActiveIntegration
  );
  addGate(
    true,
    "session_valid",
    "session must validate",
    "provide a valid host feedback session",
    satisfiedGateIds,
    openGateIds,
    blockingReasons,
    requiredBeforeActiveIntegration
  );
  addGate(
    dogfoodReady(input.dogfoodResult),
    "dogfood_scenario_complete",
    "dogfood scenario must complete repair_required, repair_required, continue_allowed with all expected evidence satisfied",
    "complete the compact dogfood scenario before active integration design",
    satisfiedGateIds,
    openGateIds,
    blockingReasons,
    requiredBeforeActiveIntegration
  );
  addGate(
    totalsEqual(input.softwareBenchmarkTotals, { totalCaseCount: 6, provenCount: 2, notProvenCount: 3, failedCount: 1 })
      && totalsEqual(input.crossDomainBenchmarkTotals, { totalCaseCount: 23, provenCount: 4, notProvenCount: 18, failedCount: 1 }),
    "benchmark_totals_stable",
    "benchmark totals must remain stable",
    "restore software and cross-domain benchmark totals before active integration design",
    satisfiedGateIds,
    openGateIds,
    blockingReasons,
    requiredBeforeActiveIntegration
  );
  addGate(
    proofSurfaceReady(input),
    "proof_surface_excluded",
    "feedback metadata must be checked and excluded from tracked proof surfaces",
    "verify all feedback metadata ids are absent from tracked proof surfaces",
    satisfiedGateIds,
    openGateIds,
    blockingReasons,
    requiredBeforeActiveIntegration
  );
  addGate(
    documentationReady(input.documentationCheck),
    "direction_docs_aligned",
    "direction docs must identify v0.54 dogfood and v0.55 decision gate milestones",
    "align direction docs before active integration design",
    satisfiedGateIds,
    openGateIds,
    blockingReasons,
    requiredBeforeActiveIntegration
  );
  addGate(
    boundaryReady(input.boundaryCheck),
    "runtime_boundaries_closed",
    "active runtime, verifier, proof-write, hidden benchmark setup, and network service boundaries must remain closed",
    "remove boundary-expanding behavior before active integration design",
    satisfiedGateIds,
    openGateIds,
    blockingReasons,
    requiredBeforeActiveIntegration
  );
  addGate(
    true,
    "source_templates_declared",
    "sourceTemplateIds must be present and unique",
    "provide compact unique sourceTemplateIds",
    satisfiedGateIds,
    openGateIds,
    blockingReasons,
    requiredBeforeActiveIntegration
  );

  const status: ActiveIntegrationDecisionStatus = blockingReasons.length === 0 ? "ready_for_active_integration_design" : "blocked";
  return {
    decisionVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
    status,
    canProceedToActiveIntegrationDesign: status === "ready_for_active_integration_design",
    satisfiedGateIds,
    openGateIds,
    blockingReasons,
    deferredReasons: [],
    requiredBeforeActiveIntegration,
    noRuntimeProofBehavior: true
  };
}
