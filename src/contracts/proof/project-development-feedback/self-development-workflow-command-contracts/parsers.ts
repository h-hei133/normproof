import {
  validateSelfDevelopmentWorkflowCommandInput,
  validateSelfDevelopmentWorkflowCommandPolicy,
  validateSelfDevelopmentWorkflowCommandResult
} from "./validators.js";

function parseJson(text: string, label: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`${label} must be valid JSON: ${(error as Error).message}`);
  }
}

export function parseSelfDevelopmentWorkflowCommandPolicyText(text: string) {
  return validateSelfDevelopmentWorkflowCommandPolicy(parseJson(text, "SelfDevelopmentWorkflowCommandPolicy"));
}

export function parseSelfDevelopmentWorkflowCommandInputText(text: string) {
  return validateSelfDevelopmentWorkflowCommandInput(parseJson(text, "SelfDevelopmentWorkflowCommandInput"));
}

export function parseSelfDevelopmentWorkflowCommandResultText(text: string) {
  return validateSelfDevelopmentWorkflowCommandResult(parseJson(text, "SelfDevelopmentWorkflowCommandResult"));
}
