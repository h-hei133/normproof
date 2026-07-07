export const MINIMAL_ACTIVE_HOST_FEEDBACK_STAGE_NAMES = [
  "inventory",
  "selected_evidence_read",
  "binding_candidate",
  "feedback"
] as const;

export type MinimalActiveHostFeedbackStageName = typeof MINIMAL_ACTIVE_HOST_FEEDBACK_STAGE_NAMES[number];

export type MinimalActiveHostFeedbackStageIds = Record<MinimalActiveHostFeedbackStageName, string>;

export function minimalActiveHostFeedbackStageIds(ids: {
  inventoryResultId: string;
  selectedReadResultId: string;
  candidateResultId: string;
  feedbackResultId: string;
}): MinimalActiveHostFeedbackStageIds {
  return {
    inventory: ids.inventoryResultId,
    selected_evidence_read: ids.selectedReadResultId,
    binding_candidate: ids.candidateResultId,
    feedback: ids.feedbackResultId
  };
}
