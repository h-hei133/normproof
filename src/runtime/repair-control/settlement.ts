import type { AdmissionResult } from "./admission.js";

export type DurableMutation = "committed" | "not_committed" | "unknown";
export type ReleaseSettlement =
  | "confirmed"
  | "not_acquired"
  | "existing_recovery_retained"
  | "unconfirmed"
  | "ownership_lost"
  | "retained_for_recovery";

export type StoreResult<T> =
  | {
      status: "ok";
      record: T;
      path: string;
      reused: boolean;
      durableMutation?: "committed";
      releaseSettlement?: "confirmed";
      recoveryRequired?: false;
    }
  | {
      status: "failed";
      reason: string;
      message: string;
      durableMutation?: DurableMutation;
      releaseSettlement?: ReleaseSettlement;
      recoveryRequired?: boolean;
      mutationError?: string;
      settlementError?: string;
    };

export type RepairControlMutationResult<T> =
  | {
      status: "ok";
      record: T;
      path: string;
      reused: boolean;
      durableMutation: "committed";
      releaseSettlement: "confirmed";
      recoveryRequired: false;
    }
  | {
      status: "failed";
      reason: string;
      message: string;
      durableMutation: DurableMutation;
      releaseSettlement: ReleaseSettlement;
      recoveryRequired: boolean;
      mutationError?: string;
      settlementError?: string;
    };

export function settleRepairControlMutation<T>(
  result: AdmissionResult<StoreResult<T>>
): RepairControlMutationResult<T> {
  if (result.status === "settled") {
    if (result.value.status === "ok" && result.value.durableMutation === "committed") {
      return {
        ...result.value,
        durableMutation: "committed",
        releaseSettlement: "confirmed",
        recoveryRequired: false
      };
    }
    if (result.value.status === "ok") {
      return {
        status: "failed",
        reason: "repair_control_settlement_invalid",
        message: "successful mutation omitted its durable settlement",
        durableMutation: "not_committed",
        releaseSettlement: "confirmed",
        recoveryRequired: false
      };
    }
    return {
      ...result.value,
      durableMutation: result.value.durableMutation ?? "not_committed",
      releaseSettlement: "confirmed",
      recoveryRequired: false
    };
  }
  if (result.status === "failed") {
    return {
      status: "failed",
      reason: result.reason,
      message: result.message,
      durableMutation: "not_committed",
      releaseSettlement: result.releaseSettlement,
      recoveryRequired: result.recoveryRequired
    };
  }
  const value = result.value;
  const valueFailure = value?.status === "failed" ? value : null;
  const base = {
    status: "failed" as const,
    message: valueFailure?.message ?? result.message,
    durableMutation: result.durableMutation,
    releaseSettlement: result.releaseSettlement,
    recoveryRequired: true as const,
    ...(result.mutationError === undefined ? {} : { mutationError: result.mutationError }),
    ...(!("retentionError" in result) || result.retentionError === undefined
      ? {}
      : { settlementError: result.retentionError })
  };
  if (result.status === "retained") {
    return {
      ...base,
      reason: valueFailure?.reason ?? "repair_control_recovery_required"
    };
  }
  if (result.status === "retention_unconfirmed") {
    return {
      ...base,
      reason: valueFailure?.reason ?? "repair_control_recovery_retention_unconfirmed"
    };
  }
  return {
    ...base,
    reason: result.status === "ownership_lost"
      ? "repair_control_admission_ownership_lost"
      : "repair_control_release_unconfirmed"
  };
}
