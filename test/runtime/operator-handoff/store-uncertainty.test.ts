import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const fault = vi.hoisted(() => ({ afterWrite: false }));

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    lstat: async (...args: Parameters<typeof actual.lstat>) => {
      if (fault.afterWrite && String(args[0]).endsWith(".json")) {
        throw new Error("simulated post-write reload failure");
      }
      return actual.lstat(...args);
    }
  };
});

vi.mock("../../../src/runtime/run-records/json-files.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../src/runtime/run-records/json-files.js")>();
  return {
    ...actual,
    writeContainedJsonFileExclusive: async (
      ...args: Parameters<typeof actual.writeContainedJsonFileExclusive>
    ) => {
      await actual.writeContainedJsonFileExclusive(...args);
      fault.afterWrite = true;
    }
  };
});

import {
  prepareHandoff,
  type HandoffPreparationInput
} from "../../../src/runtime/operator-handoff/index.js";

const roots: string[] = [];

afterEach(async () => {
  fault.afterWrite = false;
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("operator handoff durable mutation uncertainty", () => {
  it("reports a possible write when post-write validation cannot reload the record", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-operator-handoff-uncertain-"));
    roots.push(root);
    const runRoot = join(root, ".normproof", "runs", "run_uncertain");
    const packet = {
      type: "normproof.task_packet",
      version: "2.1",
      runId: "run_uncertain",
      task: {
        goal: "Exercise uncertain handoff storage.",
        domain: "software-dev",
        allowedMutationPaths: ["src/**", "test/**"],
        forbiddenMutationPaths: ["package.json"]
      },
      requiredEvidenceIds: [],
      allowedVerificationCommands: [],
      completionRule: "Do not claim completion until the gate and final proof pass."
    };
    const packetPath = join(runRoot, "task", "task-packet.json");
    await mkdir(join(runRoot, "task"), { recursive: true });
    await writeFile(packetPath, `${JSON.stringify(packet, null, 2)}\n`, "utf8");
    const input: HandoffPreparationInput = {
      runRoot,
      runId: "run_uncertain",
      sessionId: "session_uncertain",
      handoffKind: "task",
      manifestHash: "a".repeat(64),
      normContextIdentity: "b".repeat(64),
      packetId: "run_uncertain",
      packetHash: createHash("sha256").update(JSON.stringify(packet)).digest("hex"),
      packetPath: "task/task-packet.json",
      hostIdentity: "host-uncertain",
      userIdentity: "user-uncertain",
      createdAt: "2026-08-03T08:00:00.000Z"
    };

    const result = await prepareHandoff(input);

    expect(result).toMatchObject({
      status: "failed",
      reason: "handoff_write_uncertain",
      mutation: "may_have_occurred"
    });
  });
});
