import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireEnum,
  requireFalse,
  requireHash,
  requireInt,
  requireIsoTimestamp,
  requireObj
} from "../../contracts/v2/common.js";
import { requireByteLimit } from "../run-records/byte-limits.js";

const ATTEMPT_KEYS = new Set([
  "deliveryId",
  "runId",
  "sessionId",
  "childProcessId",
  "packetType",
  "packetId",
  "packetHash",
  "projectionHash",
  "projectionByteSize",
  "attemptedAt",
  "proofEvidence",
  "proofTruth"
]);
const RESULT_KEYS = new Set([
  "deliveryId",
  "runId",
  "sessionId",
  "status",
  "completedAt",
  "errorCode",
  "proofEvidence",
  "proofTruth"
]);

export type DeliveryAttemptRecord = {
  deliveryId: string;
  runId: string;
  sessionId: string;
  childProcessId: number;
  packetType: "task" | "repair";
  packetId: string;
  packetHash: string;
  projectionHash: string;
  projectionByteSize: number;
  attemptedAt: string;
  proofEvidence: false;
  proofTruth: false;
};

export type DeliveryResultRecord = {
  deliveryId: string;
  runId: string;
  sessionId: string;
  status: "sent" | "failed";
  completedAt: string;
  errorCode?: string;
  proofEvidence: false;
  proofTruth: false;
};

/**
 * An attempt and its result as loaded together from the record store, with the outcome that pair implies.
 *
 * It lives beside the two records it pairs rather than in the store that loads it. While the store owned it,
 * the binding step had to import the store to name the shape, and the store imports the binding step to run
 * it — a cycle between two modules over a type neither of them defines the parts of.
 *
 * `partially_persisted` is a real outcome rather than an error: an attempt can be durable while its result
 * is not, and that state must stay attributable instead of collapsing into `unknown`.
 */
export type LoadedDeliveryRecord = {
  attempt: DeliveryAttemptRecord;
  result: DeliveryResultRecord | null;
  outcome: "sent" | "failed" | "unknown" | "partially_persisted";
  attemptPath: string;
  resultPath: string;
};

export function validateDeliveryAttempt(data: unknown): DeliveryAttemptRecord {  rejectRawAndSecretCarriers(data, "DeliveryAttemptRecord");
  const obj = requireObj(data, "DeliveryAttemptRecord");
  rejectUnknown(obj, ATTEMPT_KEYS, "DeliveryAttemptRecord");
  const childProcessId = requireInt(obj.childProcessId, "DeliveryAttemptRecord.childProcessId");
  if (childProcessId <= 0) throw new Error("DeliveryAttemptRecord.childProcessId must be positive");
  return {
    deliveryId: requireCompactId(obj.deliveryId, "DeliveryAttemptRecord.deliveryId"),
    runId: requireCompactId(obj.runId, "DeliveryAttemptRecord.runId"),
    sessionId: requireCompactId(obj.sessionId, "DeliveryAttemptRecord.sessionId"),
    childProcessId,
    packetType: requireEnum(obj.packetType, ["task", "repair"] as const, "DeliveryAttemptRecord.packetType"),
    packetId: requireCompactId(obj.packetId, "DeliveryAttemptRecord.packetId"),
    packetHash: requireHash(obj.packetHash, "DeliveryAttemptRecord.packetHash"),
    projectionHash: requireHash(obj.projectionHash, "DeliveryAttemptRecord.projectionHash"),
    projectionByteSize: requireByteLimit(
      requireInt(obj.projectionByteSize, "DeliveryAttemptRecord.projectionByteSize"),
      "DeliveryAttemptRecord.projectionByteSize"
    ),
    attemptedAt: requireIsoTimestamp(obj.attemptedAt, "DeliveryAttemptRecord.attemptedAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "DeliveryAttemptRecord.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "DeliveryAttemptRecord.proofTruth")
  };
}

export function validateDeliveryResult(data: unknown): DeliveryResultRecord {
  rejectRawAndSecretCarriers(data, "DeliveryResultRecord");
  const obj = requireObj(data, "DeliveryResultRecord");
  rejectUnknown(obj, RESULT_KEYS, "DeliveryResultRecord");
  const status = requireEnum(obj.status, ["sent", "failed"] as const, "DeliveryResultRecord.status");
  const errorCode = obj.errorCode === undefined
    ? undefined
    : requireCompactId(obj.errorCode, "DeliveryResultRecord.errorCode");
  if (status === "failed" && errorCode === undefined) {
    throw new Error("DeliveryResultRecord.errorCode is required when status is failed");
  }
  if (status === "sent" && errorCode !== undefined) {
    throw new Error("DeliveryResultRecord.errorCode is not allowed when status is sent");
  }
  return {
    deliveryId: requireCompactId(obj.deliveryId, "DeliveryResultRecord.deliveryId"),
    runId: requireCompactId(obj.runId, "DeliveryResultRecord.runId"),
    sessionId: requireCompactId(obj.sessionId, "DeliveryResultRecord.sessionId"),
    status,
    completedAt: requireIsoTimestamp(obj.completedAt, "DeliveryResultRecord.completedAt"),
    ...(errorCode === undefined ? {} : { errorCode }),
    proofEvidence: requireFalse(obj.proofEvidence, "DeliveryResultRecord.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "DeliveryResultRecord.proofTruth")
  };
}
