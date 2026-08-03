import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireEnum,
  requireObj
} from "../../contracts/v2/common.js";

export const REPAIR_DISPATCH_KINDS = [
  "supervisor_delivery",
  "operator_handoff"
] as const;

export type RepairDispatchBinding =
  | { kind: "supervisor_delivery"; deliveryId: string }
  | { kind: "operator_handoff"; handoffId: string; confirmationId: string };

const DISPATCH_KEYS = {
  supervisor_delivery: new Set(["kind", "deliveryId"]),
  operator_handoff: new Set(["kind", "handoffId", "confirmationId"])
} as const;

export function validateRepairDispatchBinding(value: unknown): RepairDispatchBinding {
  rejectRawAndSecretCarriers(value, "RepairDispatchBinding");
  const obj = requireObj(value, "RepairDispatchBinding");
  const kind = requireEnum(obj.kind, REPAIR_DISPATCH_KINDS, "RepairDispatchBinding.kind");
  rejectUnknown(obj, DISPATCH_KEYS[kind], "RepairDispatchBinding");
  if (kind === "supervisor_delivery") {
    return { kind, deliveryId: requireCompactId(obj.deliveryId, "RepairDispatchBinding.deliveryId") };
  }
  return {
    kind,
    handoffId: requireCompactId(obj.handoffId, "RepairDispatchBinding.handoffId"),
    confirmationId: requireCompactId(
      obj.confirmationId,
      "RepairDispatchBinding.confirmationId"
    )
  };
}

export function repairDispatchEqual(
  left: RepairDispatchBinding,
  right: RepairDispatchBinding
): boolean {
  return left.kind === right.kind
    && (left.kind === "supervisor_delivery"
      ? right.kind === "supervisor_delivery" && left.deliveryId === right.deliveryId
      : right.kind === "operator_handoff"
        && left.handoffId === right.handoffId
        && left.confirmationId === right.confirmationId);
}
