import {
  validateControlledProofReevaluationInput,
  validateControlledProofReevaluationPolicy,
  validateControlledProofReevaluationResult
} from "./validators.js";

function parseJson(text: string, label: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`${label} must be valid JSON: ${(error as Error).message}`);
  }
}

export function parseControlledProofReevaluationPolicyText(text: string) {
  return validateControlledProofReevaluationPolicy(parseJson(text, "ControlledProofReevaluationPolicy"));
}

export function parseControlledProofReevaluationInputText(text: string) {
  return validateControlledProofReevaluationInput(parseJson(text, "ControlledProofReevaluationInput"));
}

export function parseControlledProofReevaluationResultText(text: string) {
  return validateControlledProofReevaluationResult(parseJson(text, "ControlledProofReevaluationResult"));
}
