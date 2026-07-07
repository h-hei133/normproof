import {
  type MinimalActiveHostFeedbackLoopInput,
  validateLoopInput
} from "./input.js";
import {
  observeMinimalActiveHostFeedbackMetadata
} from "./observed-metadata.js";
import {
  buildMinimalActiveHostFeedbackLoopFailedResult,
  buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata,
  type MinimalActiveHostFeedbackLoopResult
} from "./result.js";

export type {
  MinimalActiveHostFeedbackLoopInput,
  MinimalActiveHostFeedbackLoopUpstreamMetadata,
  MinimalActiveHostFeedbackStepKind
} from "./input.js";
export type {
  MinimalActiveHostFeedbackObservedMetadata
} from "./observed-metadata.js";
export type {
  MinimalActiveHostFeedbackRepairAction,
  MinimalActiveHostFeedbackRepairItem,
  MinimalActiveHostFeedbackRepairReason
} from "./repairs.js";
export type {
  MinimalActiveHostFeedbackLoopStatus,
  MinimalActiveHostFeedbackNextAction
} from "./blocked-reasons.js";
export {
  PROJECT_DEVELOPMENT_FEEDBACK_MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_VERSION,
  MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_CONTRACT_NAME,
  buildMinimalActiveHostFeedbackLoopFailedResult,
  buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata
} from "./result.js";
export type {
  MinimalActiveHostFeedbackLoopResult
} from "./result.js";

export async function runMinimalActiveHostFeedbackLoop(input: MinimalActiveHostFeedbackLoopInput): Promise<MinimalActiveHostFeedbackLoopResult> {
  let validated: ReturnType<typeof validateLoopInput>;
  try {
    validated = validateLoopInput(input);
  } catch {
    return buildMinimalActiveHostFeedbackLoopFailedResult(input);
  }

  try {
    return buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata(input, await observeMinimalActiveHostFeedbackMetadata(input, validated));
  } catch {
    return buildMinimalActiveHostFeedbackLoopFailedResult(input);
  }
}
