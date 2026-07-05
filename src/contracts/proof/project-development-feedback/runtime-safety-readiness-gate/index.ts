import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
  type ProjectDevelopmentActiveIntegrationReplayResult
} from "../active-integration-replay-harness/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION = "0.59";

export type RuntimeSafetyReadinessStatus = "ready_for_controlled_scaffold_design" | "deferred" | "blocked";

export type RuntimeSafetyBoundaryCheck = {
  activeRuntimeAdded: boolean;
  activeVerifierAdded: boolean;
  commandExecutionAdded: boolean;
  fileScanAdded: boolean;
  fileWriteAdded: boolean;
  realDiffValidationAdded: boolean;
  ledgerProofWriteAdded: boolean;
  generatedBenchmarkReadAdded: boolean;
  hiddenBenchmarkSetupAdded: boolean;
  networkServiceAdded: boolean;
  noRuntimeProofBehavior: boolean;
};

export type RuntimeSafetyHumanApprovalCheck = {
  explicitApprovalRequiredBeforeScaffold: boolean;
  approvalRecordedForThisStep: boolean;
  approvalCanBeDeferred: boolean;
  noRuntimeProofBehavior: boolean;
};

export type RuntimeSafetyScaffoldPlanCheck = {
  planId: string;
  planMode: "plan_only";
  allowedWork: string;
  forbiddenWork: string;
  exitGate: string;
  controlledScaffoldOnly: boolean;
  noRuntimeImplementation: boolean;
  noRuntimeProofBehavior: boolean;
};

type BenchmarkTotals = {
  totalCaseCount: number;
  provenCount: number;
  notProvenCount: number;
  failedCount: number;
};

type RuntimeSafetyProofSurfaceCheck = {
  checked: boolean;
  checkedSurfaceNames: string[];
  forbiddenIdsChecked: string[];
  noRuntimeProofBehavior: boolean;
};

type RuntimeSafetyDocumentationCheck = {
  checked: boolean;
  checkedPath: "docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md";
  v058ReplayHarnessPresent: boolean;
  v059ReadinessGatePresent: boolean;
  noRuntimeProofBehavior: boolean;
};

export type ProjectDevelopmentRuntimeSafetyReadinessInput = {
  readinessVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION;
  replayResult: ProjectDevelopmentActiveIntegrationReplayResult;
  runtimeSafetyBoundaryCheck: RuntimeSafetyBoundaryCheck;
  humanApprovalCheck: RuntimeSafetyHumanApprovalCheck;
  scaffoldPlanCheck: RuntimeSafetyScaffoldPlanCheck;
  softwareBenchmarkTotals: BenchmarkTotals;
  crossDomainBenchmarkTotals: BenchmarkTotals;
  proofSurfaceCheck: RuntimeSafetyProofSurfaceCheck;
  documentationCheck: RuntimeSafetyDocumentationCheck;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ProjectDevelopmentRuntimeSafetyReadinessResult = {
  readinessVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION;
  status: RuntimeSafetyReadinessStatus;
  acceptedReplayVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION;
  readinessGateIds: string[];
  openReadinessIssueIds: string[];
  blockingReasons: string[];
  deferredReasons: string[];
  requiredBeforeControlledScaffold: string[];
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const READINESS_GATES = {
  replayReady: "replay_ready",
  runtimeBoundaryClosed: "runtime_boundary_closed",
  humanApprovalPolicyReady: "human_approval_policy_ready",
  scaffoldPlanReady: "scaffold_plan_ready",
  benchmarkTotalsStable: "benchmark_totals_stable",
  proofSurfaceChecked: "proof_surface_checked",
  documentationChecked: "documentation_checked",
  noRuntimeProofBehavior: "no_runtime_proof_behavior"
} as const;
const REQUIRED_READINESS_GATE_IDS = Object.values(READINESS_GATES);
const RUNTIME_BOUNDARY_FLAGS: readonly (keyof Omit<RuntimeSafetyBoundaryCheck, "noRuntimeProofBehavior">)[] = [
  "activeRuntimeAdded",
  "activeVerifierAdded",
  "commandExecutionAdded",
  "fileScanAdded",
  "fileWriteAdded",
  "realDiffValidationAdded",
  "ledgerProofWriteAdded",
  "generatedBenchmarkReadAdded",
  "hiddenBenchmarkSetupAdded",
  "networkServiceAdded"
] as const;
const EXPECTED_SOFTWARE_TOTALS: BenchmarkTotals = {
  totalCaseCount: 6,
  provenCount: 2,
  notProvenCount: 3,
  failedCount: 1
};
const EXPECTED_CROSS_DOMAIN_TOTALS: BenchmarkTotals = {
  totalCaseCount: 23,
  provenCount: 4,
  notProvenCount: 18,
  failedCount: 1
};
const REQUIRED_PROOF_SURFACES = [
  "ledger_evidenceRegistry",
  "ledger_evidenceBindings",
  "context_bundle_evidenceCards",
  "context_bundle_requiredEvidence"
] as const;
const DIRECTION_DOC_PATH = "docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md";

function requireVersion(version: unknown): void {
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION) {
    throw new Error(`readinessVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION}`);
  }
}

function requireIsoTimestamp(value: unknown, name: string): void {
  if (typeof value !== "string" || !ISO_TIMESTAMP_WITH_TZ.test(value)) {
    throw new Error(`${name} must be ISO timestamp with timezone marker`);
  }
}

function requireCompactId(value: unknown, name: string): void {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) throw new Error(`${name} must be compact identifier`);
}

function requireCompactText(value: unknown, name: string): void {
  if (typeof value !== "string" || value.length === 0 || value.length > 2_000) throw new Error(`${name} must be compact string`);
}

function sameTotals(actual: BenchmarkTotals, expected: BenchmarkTotals): boolean {
  return actual.totalCaseCount === expected.totalCaseCount
    && actual.provenCount === expected.provenCount
    && actual.notProvenCount === expected.notProvenCount
    && actual.failedCount === expected.failedCount;
}

function replayReady(result: ProjectDevelopmentActiveIntegrationReplayResult): boolean {
  return result.replayVersion === PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION
    && result.status === "replay_ready"
    && result.finalCanFinalize === true
    && result.noRuntimeProofBehavior === true;
}

function runtimeBoundaryClosed(check: RuntimeSafetyBoundaryCheck): boolean {
  return check.noRuntimeProofBehavior === true
    && RUNTIME_BOUNDARY_FLAGS.every((flag) => check[flag] === false);
}

function humanApprovalPolicyReady(check: RuntimeSafetyHumanApprovalCheck): boolean {
  return check.noRuntimeProofBehavior === true
    && check.explicitApprovalRequiredBeforeScaffold === true
    && check.approvalCanBeDeferred === true;
}

function scaffoldPlanReady(check: RuntimeSafetyScaffoldPlanCheck): boolean {
  requireCompactId(check.planId, "scaffoldPlanCheck.planId");
  requireCompactText(check.allowedWork, "scaffoldPlanCheck.allowedWork");
  requireCompactText(check.forbiddenWork, "scaffoldPlanCheck.forbiddenWork");
  requireCompactId(check.exitGate, "scaffoldPlanCheck.exitGate");
  return check.noRuntimeProofBehavior === true
    && check.planMode === "plan_only"
    && check.controlledScaffoldOnly === true
    && check.noRuntimeImplementation === true;
}

function benchmarkTotalsStable(input: ProjectDevelopmentRuntimeSafetyReadinessInput): boolean {
  return sameTotals(input.softwareBenchmarkTotals, EXPECTED_SOFTWARE_TOTALS)
    && sameTotals(input.crossDomainBenchmarkTotals, EXPECTED_CROSS_DOMAIN_TOTALS);
}

function proofSurfaceChecked(check: RuntimeSafetyProofSurfaceCheck): boolean {
  const checkedSurfaceNames = new Set(check.checkedSurfaceNames);
  const forbiddenIdsChecked = new Set(check.forbiddenIdsChecked);
  return check.noRuntimeProofBehavior === true
    && check.checked === true
    && REQUIRED_PROOF_SURFACES.every((surfaceName) => checkedSurfaceNames.has(surfaceName))
    && forbiddenIdsChecked.has(PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION)
    && forbiddenIdsChecked.has(PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION)
    && REQUIRED_READINESS_GATE_IDS.every((gateId) => forbiddenIdsChecked.has(gateId));
}

function documentationChecked(check: RuntimeSafetyDocumentationCheck): boolean {
  return check.noRuntimeProofBehavior === true
    && check.checked === true
    && check.checkedPath === DIRECTION_DOC_PATH
    && check.v058ReplayHarnessPresent === true
    && check.v059ReadinessGatePresent === true;
}

function noRuntimeProofBehaviorReady(input: ProjectDevelopmentRuntimeSafetyReadinessInput): boolean {
  return input.noRuntimeProofBehavior === true
    && input.replayResult.noRuntimeProofBehavior === true
    && input.runtimeSafetyBoundaryCheck.noRuntimeProofBehavior === true
    && input.humanApprovalCheck.noRuntimeProofBehavior === true
    && input.scaffoldPlanCheck.noRuntimeProofBehavior === true
    && input.proofSurfaceCheck.noRuntimeProofBehavior === true
    && input.documentationCheck.noRuntimeProofBehavior === true;
}

function addBlockingGate(
  passed: boolean,
  gateId: string,
  readinessGateIds: string[],
  openReadinessIssueIds: string[],
  blockingReasons: string[]
): void {
  if (passed) {
    readinessGateIds.push(gateId);
    return;
  }
  openReadinessIssueIds.push(gateId);
  blockingReasons.push(gateId);
}

export function runProjectDevelopmentRuntimeSafetyReadinessGate(
  input: ProjectDevelopmentRuntimeSafetyReadinessInput
): ProjectDevelopmentRuntimeSafetyReadinessResult {
  requireVersion(input.readinessVersion);
  requireIsoTimestamp(input.createdAt, "createdAt");

  const readinessGateIds: string[] = [];
  const openReadinessIssueIds: string[] = [];
  const blockingReasons: string[] = [];
  const deferredReasons: string[] = [];
  const requiredBeforeControlledScaffold: string[] = [];

  addBlockingGate(replayReady(input.replayResult), READINESS_GATES.replayReady, readinessGateIds, openReadinessIssueIds, blockingReasons);
  addBlockingGate(
    runtimeBoundaryClosed(input.runtimeSafetyBoundaryCheck),
    READINESS_GATES.runtimeBoundaryClosed,
    readinessGateIds,
    openReadinessIssueIds,
    blockingReasons
  );
  addBlockingGate(
    humanApprovalPolicyReady(input.humanApprovalCheck),
    READINESS_GATES.humanApprovalPolicyReady,
    readinessGateIds,
    openReadinessIssueIds,
    blockingReasons
  );
  addBlockingGate(
    scaffoldPlanReady(input.scaffoldPlanCheck),
    READINESS_GATES.scaffoldPlanReady,
    readinessGateIds,
    openReadinessIssueIds,
    blockingReasons
  );
  addBlockingGate(
    benchmarkTotalsStable(input),
    READINESS_GATES.benchmarkTotalsStable,
    readinessGateIds,
    openReadinessIssueIds,
    blockingReasons
  );
  addBlockingGate(
    proofSurfaceChecked(input.proofSurfaceCheck),
    READINESS_GATES.proofSurfaceChecked,
    readinessGateIds,
    openReadinessIssueIds,
    blockingReasons
  );
  addBlockingGate(
    documentationChecked(input.documentationCheck),
    READINESS_GATES.documentationChecked,
    readinessGateIds,
    openReadinessIssueIds,
    blockingReasons
  );
  addBlockingGate(
    noRuntimeProofBehaviorReady(input),
    READINESS_GATES.noRuntimeProofBehavior,
    readinessGateIds,
    openReadinessIssueIds,
    blockingReasons
  );

  if (blockingReasons.length === 0 && input.humanApprovalCheck.approvalRecordedForThisStep !== true) {
    deferredReasons.push("approval_not_recorded_for_controlled_scaffold");
    openReadinessIssueIds.push("approval_not_recorded_for_controlled_scaffold");
    requiredBeforeControlledScaffold.push("record_explicit_approval_for_controlled_scaffold");
  }
  if (blockingReasons.length === 0 && input.replayResult.requiredBeforeControlledScaffold.length > 0) {
    deferredReasons.push("replay_required_before_controlled_scaffold");
    openReadinessIssueIds.push("replay_required_before_controlled_scaffold");
    requiredBeforeControlledScaffold.push(...input.replayResult.requiredBeforeControlledScaffold);
  }

  const status: RuntimeSafetyReadinessStatus = blockingReasons.length > 0
    ? "blocked"
    : deferredReasons.length > 0
      ? "deferred"
      : "ready_for_controlled_scaffold_design";

  return {
    readinessVersion: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
    status,
    acceptedReplayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
    readinessGateIds,
    openReadinessIssueIds,
    blockingReasons,
    deferredReasons,
    requiredBeforeControlledScaffold,
    noRuntimeProofBehavior: true
  };
}
