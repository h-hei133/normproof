import {
  validateAgentResultIntake,
  validateAgentResultIntakeInput,
  validateAgentStructuredResult,
  validatePostWorkReconciliationResult
} from "./validators.js";

function parseJson(text: string, label: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${label} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function parseAgentStructuredResultText(text: string) {
  return validateAgentStructuredResult(parseJson(text, "AgentStructuredResult"));
}

export function parseAgentResultIntakeInputText(text: string) {
  return validateAgentResultIntakeInput(parseJson(text, "AgentResultIntakeInput"));
}

export function parseAgentResultIntakeText(text: string) {
  return validateAgentResultIntake(parseJson(text, "AgentResultIntake"));
}

export function parsePostWorkReconciliationResultText(text: string) {
  return validatePostWorkReconciliationResult(parseJson(text, "PostWorkReconciliationResult"));
}
