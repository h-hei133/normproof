import {
  HOST_FEEDBACK_CONTRACT_NAME,
  HOST_FEEDBACK_CONTRACT_VERSION,
  validateGateFeedbackPacket,
  validateHostStepRequest,
  type GateFeedbackItem,
  type GateFeedbackPacket,
  type HostStepRequest,
  type RepairInstruction
} from "../host-feedback-contracts.js";
import {
  validateProjectDevelopmentFeedbackProfile,
  type ProjectDevelopmentFeedbackProfile,
  type ProjectDevelopmentFeedbackTemplate
} from "../project-development-feedback-profile-contracts.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION = "0.47";

export type ProjectDevelopmentFeedbackPacketBuildInput = {
  builderVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION;
  request: HostStepRequest;
  profile: ProjectDevelopmentFeedbackProfile;
  packetId: string;
  sourceTemplateIds: string[];
  iteration: number;
  maxRetryHint: number;
};

const VERIFICATION_ALLOWED_ACTIONS: Readonly<Record<string, readonly string[]>> = {
  missing_typecheck_evidence: ["run_typecheck", "attach_evidence_pointers"],
  missing_test_evidence: ["run_tests", "attach_evidence_pointers"],
  missing_benchmark_evidence: ["run_benchmark", "attach_evidence_pointers"]
};

function itemIdForTemplate(templateId: string): string {
  return `item-${templateId.replaceAll("_", "-")}`;
}

function repairIdForTemplate(templateId: string): string {
  return `repair-${templateId.replaceAll("_", "-")}`;
}

function rejectDuplicateIds(ids: string[], name: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`duplicate ${name}: ${id}`);
    seen.add(id);
  }
}

function uniqueInOrder(ids: string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    output.push(id);
  }
  return output;
}

function requireNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer`);
}

function requireSelectedTemplates(
  profile: ProjectDevelopmentFeedbackProfile,
  sourceTemplateIds: string[]
): ProjectDevelopmentFeedbackTemplate[] {
  if (sourceTemplateIds.length === 0) throw new Error("sourceTemplateIds must not be empty");
  rejectDuplicateIds(sourceTemplateIds, "sourceTemplateIds");

  const templatesById = new Map(profile.feedbackTemplates.map((template) => [template.id, template]));
  return sourceTemplateIds.map((templateId) => {
    const template = templatesById.get(templateId);
    if (!template) throw new Error(`unknown sourceTemplateIds entry: ${templateId}`);
    return template;
  });
}

function assertTemplateApplicable(request: HostStepRequest, template: ProjectDevelopmentFeedbackTemplate): void {
  if (!request.openObligationIds.includes(template.obligationId)) {
    throw new Error(`source template ${template.id} obligationId is not open: ${template.obligationId}`);
  }

  const evidenceById = new Map(request.evidenceSummary.map((entry) => [entry.evidenceId, entry]));
  for (const evidenceId of template.missingEvidenceIds) {
    const evidence = evidenceById.get(evidenceId);
    if (!evidence || evidence.present !== false || evidence.status !== "missing") {
      throw new Error(`source template ${template.id} missing evidence is not marked missing: ${evidenceId}`);
    }
  }
}

function allowedActionsForTemplate(template: ProjectDevelopmentFeedbackTemplate): string[] {
  return [...(VERIFICATION_ALLOWED_ACTIONS[template.id] ?? ["attach_evidence_pointers"])];
}

function forbiddenActionsForTemplate(template: ProjectDevelopmentFeedbackTemplate): string[] {
  if (template.id in VERIFICATION_ALLOWED_ACTIONS) return ["attach_raw_output"];
  return [];
}

function buildItem(template: ProjectDevelopmentFeedbackTemplate): GateFeedbackItem {
  const repairId = repairIdForTemplate(template.id);
  return {
    id: itemIdForTemplate(template.id),
    obligationId: template.obligationId,
    severity: template.severity,
    status: "open",
    reasonCode: template.reasonCode,
    message: template.message,
    missingEvidenceIds: [...template.missingEvidenceIds],
    suggestedRepairInstructionIds: [repairId],
    blockingUntilResolved: template.severity === "blocking",
    source: "gate"
  };
}

function buildRepairInstruction(template: ProjectDevelopmentFeedbackTemplate): RepairInstruction {
  return {
    id: repairIdForTemplate(template.id),
    obligationId: template.obligationId,
    instruction: template.repairInstruction,
    expectedEvidenceIds: [...template.missingEvidenceIds],
    allowedActions: allowedActionsForTemplate(template),
    forbiddenActions: forbiddenActionsForTemplate(template),
    resumeHint: template.resumeHint,
    requiresHumanApproval: template.requiresHumanApproval
  };
}

export function buildProjectDevelopmentFeedbackPacket(input: ProjectDevelopmentFeedbackPacketBuildInput): GateFeedbackPacket {
  if (input.builderVersion !== PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION) {
    throw new Error(`builderVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION}`);
  }
  requireNonNegativeInteger(input.iteration, "iteration");
  requireNonNegativeInteger(input.maxRetryHint, "maxRetryHint");

  const request = validateHostStepRequest(input.request);
  const profile = validateProjectDevelopmentFeedbackProfile(input.profile);
  const selectedTemplates = requireSelectedTemplates(profile, input.sourceTemplateIds);
  for (const template of selectedTemplates) assertTemplateApplicable(request, template);

  const items = selectedTemplates.map(buildItem);
  const repairInstructions = selectedTemplates.map(buildRepairInstruction);
  const openObligationIds = uniqueInOrder(selectedTemplates.map((template) => template.obligationId));
  const requiredEvidenceBeforeRetry = uniqueInOrder(selectedTemplates.flatMap((template) => template.missingEvidenceIds));

  return validateGateFeedbackPacket({
    contract: HOST_FEEDBACK_CONTRACT_NAME,
    version: HOST_FEEDBACK_CONTRACT_VERSION,
    packetId: input.packetId,
    requestId: request.requestId,
    runId: request.runId,
    loopId: request.loopId,
    status: "repair_required",
    items,
    repairInstructions,
    loopState: {
      loopId: request.loopId,
      iteration: input.iteration,
      satisfiedObligationIds: [],
      openObligationIds,
      blockedObligationIds: [],
      deferredObligationIds: [],
      lastFeedbackPacketId: input.packetId,
      canFinalize: false
    },
    resumePolicy: {
      resumeAllowed: true,
      nextExpectedAction: "provide_verification_evidence",
      requiredEvidenceBeforeRetry,
      maxRetryHint: input.maxRetryHint,
      humanApprovalRequired: selectedTemplates.some((template) => template.requiresHumanApproval)
    },
    noRuntimeProofBehavior: true
  });
}
