import type {
  GuardedCommandEntryAudit,
  GuardedCommandEntryInput,
  GuardedCommandEntryOutput,
  GuardedCommandEntryPolicy
} from "./types.js";
import {
  validateGuardedCommandEntryAudit,
  validateGuardedCommandEntryInput,
  validateGuardedCommandEntryOutput,
  validateGuardedCommandEntryPolicy
} from "./validators.js";

function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : String(error));
  }
}
export function parseGuardedCommandEntryPolicyText(text: string): GuardedCommandEntryPolicy {
  return validateGuardedCommandEntryPolicy(parseJsonText(text));
}

export function parseGuardedCommandEntryInputText(text: string): GuardedCommandEntryInput {
  return validateGuardedCommandEntryInput(parseJsonText(text));
}

export function parseGuardedCommandEntryOutputText(text: string): GuardedCommandEntryOutput {
  return validateGuardedCommandEntryOutput(parseJsonText(text));
}

export function parseGuardedCommandEntryAuditText(text: string): GuardedCommandEntryAudit {
  return validateGuardedCommandEntryAudit(parseJsonText(text));
}

export function stringifyGuardedCommandEntryOutput(output: unknown): string {
  return `${JSON.stringify(validateGuardedCommandEntryOutput(output), null, 2)}\n`;
}
