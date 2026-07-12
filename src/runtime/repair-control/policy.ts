import { createHash } from "node:crypto";
import {
  rejectUnknown,
  requireEnum,
  requireInt,
  requireObj
} from "../../contracts/v2/common.js";

const POLICY_KEYS = new Set([
  "maximumRounds",
  "maximumElapsedMs",
  "maximumVerificationDurationMs",
  "maximumRepeatedGateDecisions",
  "maximumConsecutiveNoProgressRounds",
  "maximumStorageBytes",
  "approvalBoundary"
]);

export const REPAIR_CONTROL_POLICY_CEILINGS = {
  maximumRounds: 100,
  maximumElapsedMs: 7 * 24 * 60 * 60 * 1000,
  maximumVerificationDurationMs: 24 * 60 * 60 * 1000,
  maximumRepeatedGateDecisions: 100,
  maximumConsecutiveNoProgressRounds: 100,
  maximumStorageBytes: 1024 * 1024 * 1024
} as const;

export const APPROVAL_BOUNDARIES = ["never", "before_repair", "before_delivery"] as const;
export type ApprovalBoundary = (typeof APPROVAL_BOUNDARIES)[number];

export type RepairControlPolicy = {
  maximumRounds: number;
  maximumElapsedMs: number;
  maximumVerificationDurationMs: number;
  maximumRepeatedGateDecisions: number;
  maximumConsecutiveNoProgressRounds: number;
  maximumStorageBytes: number;
  approvalBoundary: ApprovalBoundary;
};

function boundedPositiveInteger(
  value: unknown,
  key: keyof typeof REPAIR_CONTROL_POLICY_CEILINGS
): number {
  const parsed = requireInt(value, `RepairControlPolicy.${key}`);
  if (parsed <= 0 || parsed > REPAIR_CONTROL_POLICY_CEILINGS[key]) {
    throw new Error(
      `RepairControlPolicy.${key} must be positive and no greater than ${REPAIR_CONTROL_POLICY_CEILINGS[key]}`
    );
  }
  return parsed;
}

export function validateRepairControlPolicy(value: unknown): RepairControlPolicy {
  const obj = requireObj(value, "RepairControlPolicy");
  rejectUnknown(obj, POLICY_KEYS, "RepairControlPolicy");
  return {
    maximumRounds: boundedPositiveInteger(obj.maximumRounds, "maximumRounds"),
    maximumElapsedMs: boundedPositiveInteger(obj.maximumElapsedMs, "maximumElapsedMs"),
    maximumVerificationDurationMs: boundedPositiveInteger(
      obj.maximumVerificationDurationMs,
      "maximumVerificationDurationMs"
    ),
    maximumRepeatedGateDecisions: boundedPositiveInteger(
      obj.maximumRepeatedGateDecisions,
      "maximumRepeatedGateDecisions"
    ),
    maximumConsecutiveNoProgressRounds: boundedPositiveInteger(
      obj.maximumConsecutiveNoProgressRounds,
      "maximumConsecutiveNoProgressRounds"
    ),
    maximumStorageBytes: boundedPositiveInteger(obj.maximumStorageBytes, "maximumStorageBytes"),
    approvalBoundary: requireEnum(
      obj.approvalBoundary,
      APPROVAL_BOUNDARIES,
      "RepairControlPolicy.approvalBoundary"
    )
  };
}

export function hashRepairControlPolicy(policy: RepairControlPolicy): string {
  const canonical = validateRepairControlPolicy(policy);
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}
