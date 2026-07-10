import { createHash } from "node:crypto";
import {
  AGENT_PROTOCOL_VERSION,
  validateTaskPacket,
  type TaskPacket
} from "../../contracts/v2/agent-protocol/index.js";
import {
  parseTaskManifest,
  type TaskManifest,
  type VerificationCommand
} from "../../manifest/task-manifest.js";

export const TASK_COMPLETION_RULE =
  "Do not claim completion until the gate and final proof pass.";

export type TaskCommandMapping = {
  commandId: string;
  argv: string[];
};

export function hashTaskPacket(packet: TaskPacket): string {
  return createHash("sha256").update(JSON.stringify(packet)).digest("hex");
}

export function parseTaskManifestBytes(
  text: string,
  path = "task.json"
): { manifest: TaskManifest; manifestHash: string } {
  return {
    manifest: parseTaskManifest(text, path),
    manifestHash: createHash("sha256").update(text).digest("hex")
  };
}

export function deriveVerificationCommandMappings(
  commands: VerificationCommand[]
): TaskCommandMapping[] {
  const mappings = new Map<string, { canonicalArgv: string; mapping: TaskCommandMapping }>();
  for (const argv of commands) {
    const canonicalArgv = JSON.stringify(argv);
    const commandId = `verify_${createHash("sha256").update(canonicalArgv).digest("hex")}`;
    const existing = mappings.get(commandId);
    if (existing !== undefined) {
      if (existing.canonicalArgv !== canonicalArgv) {
        throw new Error(`verification command id collision: ${commandId}`);
      }
      continue;
    }
    mappings.set(commandId, { canonicalArgv, mapping: { commandId, argv: [...argv] } });
  }
  return [...mappings.values()].map(({ mapping }) => mapping);
}

export function buildTaskPacket(
  manifest: TaskManifest,
  commandMappings: TaskCommandMapping[]
): TaskPacket {
  const commandIds = commandMappings.map(({ commandId }) => commandId);
  return validateTaskPacket({
    type: "normproof.task_packet",
    version: AGENT_PROTOCOL_VERSION,
    runId: manifest.taskId,
    task: {
      goal: manifest.goal,
      domain: manifest.mode,
      allowedMutationPaths: manifest.constraints?.allowedPaths ?? [],
      forbiddenMutationPaths: manifest.constraints?.forbiddenPaths ?? []
    },
    requiredEvidenceIds: manifest.verification.required ? commandIds : [],
    allowedVerificationCommands: commandIds,
    completionRule: TASK_COMPLETION_RULE
  });
}
