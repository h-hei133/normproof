import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import {
  buildTaskPacket,
  deriveVerificationCommandMappings,
  parseTaskManifestBytes
} from "../../../src/runtime/agent-task/task-packet-builder.js";

function manifest(overrides: Partial<TaskManifest> = {}): TaskManifest {
  return {
    version: "0.5",
    taskId: "run_v26_task",
    mode: "software-dev",
    goal: "Exercise the v2 supervisor on NormProof itself.",
    workspace: ".",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [
        ["npm", "run", "typecheck"],
        ["npm", "test", "--", "test/runtime/agent-task/"]
      ]
    },
    constraints: {
      allowedPaths: ["src/**", "test/**", "docs/**"],
      forbiddenPaths: ["src/contracts/v2/**"]
    },
    ...overrides
  };
}

describe("v2 task packet builder", () => {
  it("parses through the existing manifest parser and hashes the exact bytes", () => {
    const text = `${JSON.stringify(manifest(), null, 2)}\n`;
    const parsed = parseTaskManifestBytes(text, "task.json");

    expect(parsed.manifest.taskId).toBe("run_v26_task");
    expect(parsed.manifestHash).toBe(createHash("sha256").update(text).digest("hex"));
  });

  it("derives stable distinct compact command ids from canonical argv arrays", () => {
    const commands = manifest().verification.commands;
    const first = deriveVerificationCommandMappings(commands);
    const second = deriveVerificationCommandMappings(commands);

    expect(second).toEqual(first);
    expect(first).toHaveLength(2);
    expect(first[0]?.commandId).toMatch(/^verify_[a-f0-9]+$/);
    expect(first[0]?.commandId).not.toBe(first[1]?.commandId);
  });

  it("builds the existing task packet with manifest paths and required commands", () => {
    const input = manifest();
    const mappings = deriveVerificationCommandMappings(input.verification.commands);
    const packet = buildTaskPacket(input, mappings);

    expect(packet).toEqual({
      type: "normproof.task_packet",
      version: "2.1",
      runId: "run_v26_task",
      task: {
        goal: input.goal,
        domain: input.mode,
        allowedMutationPaths: ["src/**", "test/**", "docs/**"],
        forbiddenMutationPaths: ["src/contracts/v2/**"]
      },
      requiredEvidenceIds: mappings.map((mapping) => mapping.commandId),
      allowedVerificationCommands: mappings.map((mapping) => mapping.commandId),
      completionRule: "Do not claim completion until the gate and final proof pass."
    });
  });

  it("keeps optional verification commands allowlisted but not required", () => {
    const input = manifest({
      verification: {
        required: false,
        commands: [["npm", "run", "typecheck"]]
      }
    });
    const mappings = deriveVerificationCommandMappings(input.verification.commands);
    const packet = buildTaskPacket(input, mappings);

    expect(packet.requiredEvidenceIds).toEqual([]);
    expect(packet.allowedVerificationCommands).toEqual([mappings[0]?.commandId]);
  });
});
