import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireHash,
  requireIsoTimestamp,
  requireObj,
  requireStringArray
} from "../../contracts/v2/common.js";
import {
  deriveVerificationCommandMappings,
  type TaskCommandMapping
} from "./task-packet-builder.js";

const TASK_META_KEYS = new Set([
  "runId",
  "manifestHash",
  "taskPacketHash",
  "commandMappings",
  "createdAt",
  "proofEvidence",
  "proofTruth"
]);
const COMMAND_MAPPING_KEYS = new Set(["commandId", "argv"]);

export type TaskRecordMeta = {
  runId: string;
  manifestHash: string;
  taskPacketHash: string;
  commandMappings: TaskCommandMapping[];
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
};

function validateCommandMappings(value: unknown): TaskCommandMapping[] {
  if (!Array.isArray(value)) throw new Error("TaskRecordMeta.commandMappings must be an array");
  const mappings = value.map((entry, index) => {
    const label = `TaskRecordMeta.commandMappings[${index}]`;
    const obj = requireObj(entry, label);
    rejectUnknown(obj, COMMAND_MAPPING_KEYS, label);
    return {
      commandId: requireCompactId(obj.commandId, `${label}.commandId`),
      argv: requireStringArray(obj.argv, `${label}.argv`)
    };
  });
  const derived = deriveVerificationCommandMappings(mappings.map(({ argv }) => argv));
  if (JSON.stringify(derived) !== JSON.stringify(mappings)) {
    throw new Error("TaskRecordMeta.commandMappings must match canonical command ids");
  }
  return mappings;
}

export function validateTaskMeta(value: unknown): TaskRecordMeta {
  rejectRawAndSecretCarriers(value, "TaskRecordMeta");
  const obj = requireObj(value, "TaskRecordMeta");
  rejectUnknown(obj, TASK_META_KEYS, "TaskRecordMeta");
  return {
    runId: requireCompactId(obj.runId, "TaskRecordMeta.runId"),
    manifestHash: requireHash(obj.manifestHash, "TaskRecordMeta.manifestHash"),
    taskPacketHash: requireHash(obj.taskPacketHash, "TaskRecordMeta.taskPacketHash"),
    commandMappings: validateCommandMappings(obj.commandMappings),
    createdAt: requireIsoTimestamp(obj.createdAt, "TaskRecordMeta.createdAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "TaskRecordMeta.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "TaskRecordMeta.proofTruth")
  };
}

export function buildTaskMeta(input: {
  runId: string;
  manifestHash: string;
  taskPacketHash: string;
  commandMappings: TaskCommandMapping[];
  createdAt: string;
}): TaskRecordMeta {
  return validateTaskMeta({ ...input, proofEvidence: false, proofTruth: false });
}
