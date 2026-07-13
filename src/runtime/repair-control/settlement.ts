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

function admissionSettlementIsConsistent<T>(result: AdmissionResult<StoreResult<T>>): boolean {
  const facts = result as {
    status: string;
    reason?: string;
    durableMutation?: DurableMutation;
    releaseSettlement: string;
    recoveryRequired: boolean;
  };
  if (facts.status === "settled") {
    if (facts.releaseSettlement !== "confirmed" || facts.recoveryRequired !== false || result.status !== "settled") {
      return false;
    }
    return result.value.status === "ok" || (
      result.value.durableMutation !== "unknown" && result.value.recoveryRequired !== true
    );
  }
  if (facts.status === "failed") {
    return (
      (facts.reason === "repair_control_busy" && facts.releaseSettlement === "not_acquired" && facts.recoveryRequired === false) ||
      (facts.reason === "repair_control_recovery_required" && facts.releaseSettlement === "existing_recovery_retained" && facts.recoveryRequired === true) ||
      (facts.reason === "repair_control_admission_failed" && facts.releaseSettlement === "not_acquired" && facts.recoveryRequired === false)
    );
  }
  if (facts.status === "retained") {
    return facts.releaseSettlement === "retained_for_recovery" && facts.recoveryRequired === true;
  }
  if (facts.status === "ownership_lost") {
    return facts.releaseSettlement === "ownership_lost" && facts.recoveryRequired === true;
  }
  if (facts.status === "release_unconfirmed") {
    return facts.releaseSettlement === "unconfirmed" &&
      facts.recoveryRequired === true &&
      facts.durableMutation !== "unknown";
  }
  return (
    facts.status === "retention_unconfirmed" &&
    facts.releaseSettlement === "unconfirmed" &&
    facts.recoveryRequired === true
  );
}

function durableMutationFromAdmission<T>(result: AdmissionResult<StoreResult<T>>): DurableMutation {
  if (result.status === "settled") return result.value.durableMutation ?? "not_committed";
  if (result.status === "failed") return "not_committed";
  return result.durableMutation;
}

export function settleRepairControlMutation<T>(
  result: AdmissionResult<StoreResult<T>>
): RepairControlMutationResult<T> {
  if (!admissionSettlementIsConsistent(result)) {
    return {
      status: "failed",
      reason: "repair_control_settlement_invalid",
      message: "repair control admission settlement facts are contradictory",
      durableMutation: durableMutationFromAdmission(result),
      releaseSettlement: "unconfirmed",
      recoveryRequired: true
    };
  }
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
