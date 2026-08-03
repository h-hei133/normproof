import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireHash,
  requireInt,
  requireIsoTimestamp,
  requireObj,
  requireStr
} from "../../contracts/v2/common.js";
import { identityFromCanonicalValue } from "../../core/canonical-json.js";
import { deriveRoundStorageId } from "../repair-control/identity.js";

export const OPERATOR_HANDOFF_SCHEMA_VERSION = "1" as const;
export const OPERATOR_HANDOFF_PREPARATION_TYPE = "normproof.operator_handoff_preparation" as const;
export const OPERATOR_HANDOFF_CONFIRMATION_TYPE = "normproof.operator_handoff_confirmation" as const;

export type HandoffKind = "task" | "repair";

export type HandoffRepairBinding = {
  loopId: string;
  roundStorageId: string;
  roundNumber: number;
  repairRoundId: string;
};

export function deriveHandoffRepairBinding(input: {
  loopId: string;
  roundNumber: number;
  repairRoundId: string;
}): HandoffRepairBinding {
  const loopId = requireCompactId(input.loopId, "HandoffRepairBinding.loopId");
  const roundNumber = requireInt(input.roundNumber, "HandoffRepairBinding.roundNumber");
  if (!Number.isSafeInteger(roundNumber) || roundNumber <= 0) {
    throw new Error("HandoffRepairBinding.roundNumber must be positive");
  }
  return {
    loopId,
    roundStorageId: deriveRoundStorageId(loopId, roundNumber),
    roundNumber,
    repairRoundId: requireCompactId(input.repairRoundId, "HandoffRepairBinding.repairRoundId")
  };
}

export type HandoffPreparation = {
  type: typeof OPERATOR_HANDOFF_PREPARATION_TYPE;
  version: typeof OPERATOR_HANDOFF_SCHEMA_VERSION;
  handoffId: string;
  handoffKind: HandoffKind;
  runId: string;
  sessionId: string;
  manifestHash: string;
  normContextIdentity: string | null;
  packetId: string;
  packetHash: string;
  packetBytesHash: string;
  packetPath: string;
  repairBinding: HandoffRepairBinding | null;
  hostIdentity: string;
  userIdentity: string;
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type HandoffConfirmation = {
  type: typeof OPERATOR_HANDOFF_CONFIRMATION_TYPE;
  version: typeof OPERATOR_HANDOFF_SCHEMA_VERSION;
  confirmationId: string;
  handoffId: string;
  preparationId: string;
  handoffKind: HandoffKind;
  runId: string;
  sessionId: string;
  manifestHash: string;
  normContextIdentity: string | null;
  packetId: string;
  packetHash: string;
  packetBytesHash: string;
  packetPath: string;
  repairBinding: HandoffRepairBinding | null;
  claimKind: "operator_claimed_delivered";
  hostIdentity: string;
  userIdentity: string;
  confirmedAt: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type HandoffPreparationInput = {
  runRoot: string;
  runId: string;
  sessionId: string;
  handoffKind: HandoffKind;
  manifestHash: string;
  normContextIdentity?: string | null;
  packetId: string;
  packetHash: string;
  packetPath: string;
  repairBinding?: HandoffRepairBinding | null;
  hostIdentity: string;
  userIdentity: string;
  createdAt?: string;
};

export type HandoffConfirmationInput = {
  runRoot: string;
  handoffId: string;
  sessionId: string;
  hostIdentity: string;
  userIdentity: string;
  confirmedAt?: string;
  expectedRunId?: string;
  expectedManifestHash?: string;
  expectedNormContextIdentity?: string | null;
  expectedPacketId?: string;
  expectedPacketHash?: string;
  expectedRepairBinding?: HandoffRepairBinding | null;
};

const REPAIR_BINDING_KEYS = new Set([
  "loopId",
  "roundStorageId",
  "roundNumber",
  "repairRoundId"
]);

const PREPARATION_KEYS = new Set([
  "type",
  "version",
  "handoffId",
  "handoffKind",
  "runId",
  "sessionId",
  "manifestHash",
  "normContextIdentity",
  "packetId",
  "packetHash",
  "packetBytesHash",
  "packetPath",
  "repairBinding",
  "hostIdentity",
  "userIdentity",
  "createdAt",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

const CONFIRMATION_KEYS = new Set([
  "type",
  "version",
  "confirmationId",
  "handoffId",
  "preparationId",
  "handoffKind",
  "runId",
  "sessionId",
  "manifestHash",
  "normContextIdentity",
  "packetId",
  "packetHash",
  "packetBytesHash",
  "packetPath",
  "repairBinding",
  "claimKind",
  "hostIdentity",
  "userIdentity",
  "confirmedAt",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

function requireBoundedIdentity(value: unknown, label: string): string {
  const identity = requireStr(value, label);
  if (identity.length > 256 || /[\u0000\r\n]/u.test(identity)) {
    throw new Error(`${label} is outside the bounded local identity format`);
  }
  return identity;
}

export function normalizeHandoffPacketPath(value: unknown, label = "packetPath"): string {
  const path = requireStr(value, label).replaceAll("\\", "/");
  if (
    path.startsWith("/")
    || /^[a-zA-Z]:\//u.test(path)
    || path.split("/").some((segment) => segment === ".." || segment.length === 0)
    || path === "."
  ) {
    throw new Error(`${label} must be a normalized relative path`);
  }
  return path;
}

export function validateHandoffRepairBinding(data: unknown): HandoffRepairBinding {
  rejectRawAndSecretCarriers(data, "HandoffRepairBinding");
  const obj = requireObj(data, "HandoffRepairBinding");
  rejectUnknown(obj, REPAIR_BINDING_KEYS, "HandoffRepairBinding");
  const roundNumber = requireInt(obj.roundNumber, "HandoffRepairBinding.roundNumber");
  if (!Number.isSafeInteger(roundNumber) || roundNumber <= 0) {
    throw new Error("HandoffRepairBinding.roundNumber must be positive");
  }
  const loopId = requireCompactId(obj.loopId, "HandoffRepairBinding.loopId");
  const roundStorageId = requireCompactId(
    obj.roundStorageId,
    "HandoffRepairBinding.roundStorageId"
  );
  const expectedRoundStorageId = deriveRoundStorageId(loopId, roundNumber);
  if (roundStorageId !== expectedRoundStorageId) {
    throw new Error("HandoffRepairBinding.roundStorageId is not derived from loopId and roundNumber");
  }
  return {
    loopId,
    roundStorageId,
    roundNumber,
    repairRoundId: requireCompactId(obj.repairRoundId, "HandoffRepairBinding.repairRoundId")
  };
}

function optionalHash(value: unknown, label: string): string | null {
  if (value === undefined || value === null) return null;
  return requireHash(value, label);
}

function optionalRepairBinding(value: unknown, label: string): HandoffRepairBinding | null {
  if (value === undefined || value === null) return null;
  return validateHandoffRepairBinding(value);
}

function stablePreparationFields(input: {
  runId: string;
  sessionId: string;
  handoffKind: HandoffKind;
  manifestHash: string;
  normContextIdentity: string | null;
  packetId: string;
  packetHash: string;
  packetPath: string;
  repairBinding: HandoffRepairBinding | null;
}): Record<string, unknown> {
  return {
    runId: input.runId,
    sessionId: input.sessionId,
    handoffKind: input.handoffKind,
    manifestHash: input.manifestHash,
    normContextIdentity: input.normContextIdentity,
    packetId: input.packetId,
    packetHash: input.packetHash,
    repairBinding: input.repairBinding
  };
}

export function deriveHandoffId(input: {
  runId: string;
  sessionId: string;
  handoffKind: HandoffKind;
  manifestHash: string;
  normContextIdentity?: string | null;
  packetId: string;
  packetHash: string;
  packetPath: string;
  repairBinding?: HandoffRepairBinding | null;
}): string {
  const stable = stablePreparationFields({
    runId: requireCompactId(input.runId, "runId"),
    sessionId: requireCompactId(input.sessionId, "sessionId"),
    handoffKind: input.handoffKind,
    manifestHash: requireHash(input.manifestHash, "manifestHash"),
    normContextIdentity: optionalHash(input.normContextIdentity, "normContextIdentity"),
    packetId: requireCompactId(input.packetId, "packetId"),
    packetHash: requireHash(input.packetHash, "packetHash"),
    packetPath: normalizeHandoffPacketPath(input.packetPath),
    repairBinding: optionalRepairBinding(input.repairBinding, "repairBinding")
  });
  if (stable.handoffKind === "task" && stable.repairBinding !== null) {
    throw new Error("task handoff cannot carry repair binding");
  }
  if (stable.handoffKind === "repair" && stable.repairBinding === null) {
    throw new Error("repair handoff requires repair binding");
  }
  return `handoff_${identityFromCanonicalValue("operator-handoff", stable)}`;
}

export function deriveConfirmationId(input: {
  handoffId: string;
  handoffKind: HandoffKind;
  runId: string;
  sessionId: string;
  manifestHash: string;
  normContextIdentity: string | null;
  packetId: string;
  packetHash: string;
  packetBytesHash: string;
  packetPath: string;
  repairBinding: HandoffRepairBinding | null;
}): string {
  const stable = {
    handoffId: requireCompactId(input.handoffId, "handoffId"),
    handoffKind: input.handoffKind,
    runId: requireCompactId(input.runId, "runId"),
    sessionId: requireCompactId(input.sessionId, "sessionId"),
    manifestHash: requireHash(input.manifestHash, "manifestHash"),
    normContextIdentity: optionalHash(input.normContextIdentity, "normContextIdentity"),
    packetId: requireCompactId(input.packetId, "packetId"),
    packetHash: requireHash(input.packetHash, "packetHash"),
    packetBytesHash: requireHash(input.packetBytesHash, "packetBytesHash"),
    packetPath: normalizeHandoffPacketPath(input.packetPath),
    repairBinding: optionalRepairBinding(input.repairBinding, "repairBinding"),
    claimKind: "operator_claimed_delivered" as const
  };
  return `confirmation_${identityFromCanonicalValue("operator-handoff-confirmation", stable)}`;
}

export function validateHandoffPreparation(data: unknown): HandoffPreparation {
  rejectRawAndSecretCarriers(data, "HandoffPreparation");
  const obj = requireObj(data, "HandoffPreparation");
  rejectUnknown(obj, PREPARATION_KEYS, "HandoffPreparation");
  const handoffKind = obj.handoffKind;
  if (handoffKind !== "task" && handoffKind !== "repair") {
    throw new Error("HandoffPreparation.handoffKind must be task or repair");
  }
  const normContextIdentity = optionalHash(obj.normContextIdentity, "HandoffPreparation.normContextIdentity");
  const repairBinding = optionalRepairBinding(obj.repairBinding, "HandoffPreparation.repairBinding");
  if (handoffKind === "task" && repairBinding !== null) {
    throw new Error("task handoff cannot carry repair binding");
  }
  if (handoffKind === "repair" && repairBinding === null) {
    throw new Error("repair handoff requires repair binding");
  }
  const record: HandoffPreparation = {
    type: obj.type === OPERATOR_HANDOFF_PREPARATION_TYPE
      ? OPERATOR_HANDOFF_PREPARATION_TYPE
      : (() => { throw new Error("HandoffPreparation.type is invalid"); })(),
    version: obj.version === OPERATOR_HANDOFF_SCHEMA_VERSION
      ? OPERATOR_HANDOFF_SCHEMA_VERSION
      : (() => { throw new Error("HandoffPreparation.version is invalid"); })(),
    handoffId: requireCompactId(obj.handoffId, "HandoffPreparation.handoffId"),
    handoffKind,
    runId: requireCompactId(obj.runId, "HandoffPreparation.runId"),
    sessionId: requireCompactId(obj.sessionId, "HandoffPreparation.sessionId"),
    manifestHash: requireHash(obj.manifestHash, "HandoffPreparation.manifestHash"),
    normContextIdentity,
    packetId: requireCompactId(obj.packetId, "HandoffPreparation.packetId"),
    packetHash: requireHash(obj.packetHash, "HandoffPreparation.packetHash"),
    packetBytesHash: requireHash(obj.packetBytesHash, "HandoffPreparation.packetBytesHash"),
    packetPath: normalizeHandoffPacketPath(obj.packetPath, "HandoffPreparation.packetPath"),
    repairBinding,
    hostIdentity: requireBoundedIdentity(obj.hostIdentity, "HandoffPreparation.hostIdentity"),
    userIdentity: requireBoundedIdentity(obj.userIdentity, "HandoffPreparation.userIdentity"),
    createdAt: requireIsoTimestamp(obj.createdAt, "HandoffPreparation.createdAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "HandoffPreparation.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "HandoffPreparation.proofTruth"),
    finalizationAllowed: requireFalse(
      obj.finalizationAllowed,
      "HandoffPreparation.finalizationAllowed"
    )
  };
  if (deriveHandoffId(record) !== record.handoffId) {
    throw new Error("HandoffPreparation.handoffId does not match its binding");
  }
  return record;
}

export function validateHandoffConfirmation(data: unknown): HandoffConfirmation {
  rejectRawAndSecretCarriers(data, "HandoffConfirmation");
  const obj = requireObj(data, "HandoffConfirmation");
  rejectUnknown(obj, CONFIRMATION_KEYS, "HandoffConfirmation");
  const handoffKind = obj.handoffKind;
  if (handoffKind !== "task" && handoffKind !== "repair") {
    throw new Error("HandoffConfirmation.handoffKind must be task or repair");
  }
  const normContextIdentity = optionalHash(obj.normContextIdentity, "HandoffConfirmation.normContextIdentity");
  const repairBinding = optionalRepairBinding(obj.repairBinding, "HandoffConfirmation.repairBinding");
  if (handoffKind === "task" && repairBinding !== null) {
    throw new Error("task handoff cannot carry repair binding");
  }
  if (handoffKind === "repair" && repairBinding === null) {
    throw new Error("repair handoff requires repair binding");
  }
  const record: HandoffConfirmation = {
    type: obj.type === OPERATOR_HANDOFF_CONFIRMATION_TYPE
      ? OPERATOR_HANDOFF_CONFIRMATION_TYPE
      : (() => { throw new Error("HandoffConfirmation.type is invalid"); })(),
    version: obj.version === OPERATOR_HANDOFF_SCHEMA_VERSION
      ? OPERATOR_HANDOFF_SCHEMA_VERSION
      : (() => { throw new Error("HandoffConfirmation.version is invalid"); })(),
    confirmationId: requireCompactId(obj.confirmationId, "HandoffConfirmation.confirmationId"),
    handoffId: requireCompactId(obj.handoffId, "HandoffConfirmation.handoffId"),
    preparationId: requireCompactId(obj.preparationId, "HandoffConfirmation.preparationId"),
    handoffKind,
    runId: requireCompactId(obj.runId, "HandoffConfirmation.runId"),
    sessionId: requireCompactId(obj.sessionId, "HandoffConfirmation.sessionId"),
    manifestHash: requireHash(obj.manifestHash, "HandoffConfirmation.manifestHash"),
    normContextIdentity,
    packetId: requireCompactId(obj.packetId, "HandoffConfirmation.packetId"),
    packetHash: requireHash(obj.packetHash, "HandoffConfirmation.packetHash"),
    packetBytesHash: requireHash(obj.packetBytesHash, "HandoffConfirmation.packetBytesHash"),
    packetPath: normalizeHandoffPacketPath(obj.packetPath, "HandoffConfirmation.packetPath"),
    repairBinding,
    claimKind: obj.claimKind === "operator_claimed_delivered"
      ? "operator_claimed_delivered"
      : (() => { throw new Error("HandoffConfirmation.claimKind is invalid"); })(),
    hostIdentity: requireBoundedIdentity(obj.hostIdentity, "HandoffConfirmation.hostIdentity"),
    userIdentity: requireBoundedIdentity(obj.userIdentity, "HandoffConfirmation.userIdentity"),
    confirmedAt: requireIsoTimestamp(obj.confirmedAt, "HandoffConfirmation.confirmedAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "HandoffConfirmation.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "HandoffConfirmation.proofTruth"),
    finalizationAllowed: requireFalse(
      obj.finalizationAllowed,
      "HandoffConfirmation.finalizationAllowed"
    )
  };
  if (record.preparationId !== record.handoffId) {
    throw new Error("HandoffConfirmation.preparationId must match handoffId");
  }
  if (deriveConfirmationId(record) !== record.confirmationId) {
    throw new Error("HandoffConfirmation.confirmationId does not match its binding");
  }
  return record;
}

export function confirmationMatchesPreparation(
  confirmation: HandoffConfirmation,
  preparation: HandoffPreparation
): boolean {
  return confirmation.handoffId === preparation.handoffId
    && confirmation.preparationId === preparation.handoffId
    && confirmation.handoffKind === preparation.handoffKind
    && confirmation.runId === preparation.runId
    && confirmation.sessionId === preparation.sessionId
    && confirmation.manifestHash === preparation.manifestHash
    && confirmation.normContextIdentity === preparation.normContextIdentity
    && confirmation.packetId === preparation.packetId
    && confirmation.packetHash === preparation.packetHash
    && confirmation.packetBytesHash === preparation.packetBytesHash
    && confirmation.packetPath === preparation.packetPath
    && JSON.stringify(confirmation.repairBinding) === JSON.stringify(preparation.repairBinding)
    && confirmation.hostIdentity === preparation.hostIdentity
    && confirmation.userIdentity === preparation.userIdentity;
}

export function preparationBindingEqual(left: HandoffPreparation, right: HandoffPreparation): boolean {
  return JSON.stringify({ ...left, createdAt: undefined }) === JSON.stringify({ ...right, createdAt: undefined });
}

export function confirmationBindingEqual(left: HandoffConfirmation, right: HandoffConfirmation): boolean {
  return JSON.stringify({ ...left, confirmedAt: undefined }) === JSON.stringify({ ...right, confirmedAt: undefined });
}
