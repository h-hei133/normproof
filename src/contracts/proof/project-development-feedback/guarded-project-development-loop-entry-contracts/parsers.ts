import type {
  GuardedLoopEntryAudit,
  GuardedLoopEntryBlockedReason,
  GuardedLoopEntryPolicy,
  GuardedLoopEntryRepairItem,
  GuardedLoopEntryResult,
  GuardedLoopEntryStageSummary
} from "./types.js";
import {
  validateGuardedLoopEntryAudit,
  validateGuardedLoopEntryBlockedReason,
  validateGuardedLoopEntryPolicy,
  validateGuardedLoopEntryRepairItem,
  validateGuardedLoopEntryResult,
  validateGuardedLoopEntryStageSummary
} from "./validators.js";

function parseJsonText(text: string, name: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${name} must be valid JSON`);
  }
}
export function parseGuardedLoopEntryPolicyText(text: string): GuardedLoopEntryPolicy {
  return validateGuardedLoopEntryPolicy(parseJsonText(text, "GuardedLoopEntryPolicy"));
}

export function parseGuardedLoopEntryStageSummaryText(text: string): GuardedLoopEntryStageSummary {
  return validateGuardedLoopEntryStageSummary(parseJsonText(text, "GuardedLoopEntryStageSummary"));
}

export function parseGuardedLoopEntryRepairItemText(text: string): GuardedLoopEntryRepairItem {
  return validateGuardedLoopEntryRepairItem(parseJsonText(text, "GuardedLoopEntryRepairItem"));
}

export function parseGuardedLoopEntryBlockedReasonText(text: string): GuardedLoopEntryBlockedReason {
  return validateGuardedLoopEntryBlockedReason(parseJsonText(text, "GuardedLoopEntryBlockedReason"));
}

export function parseGuardedLoopEntryResultText(text: string): GuardedLoopEntryResult {
  return validateGuardedLoopEntryResult(parseJsonText(text, "GuardedLoopEntryResult"));
}

export function parseGuardedLoopEntryAuditText(text: string): GuardedLoopEntryAudit {
  return validateGuardedLoopEntryAudit(parseJsonText(text, "GuardedLoopEntryAudit"));
}
