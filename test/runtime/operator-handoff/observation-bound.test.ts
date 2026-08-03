import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const fault = vi.hoisted(() => ({
  path: null as string | null,
  growBytes: 0
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    open: async (...args: Parameters<typeof actual.open>) => {
      const handle = await actual.open(...args);
      if (fault.path === String(args[0]) && fault.growBytes > 0) {
        await actual.writeFile(fault.path, Buffer.alloc(fault.growBytes, 0x78));
        fault.path = null;
        fault.growBytes = 0;
      }
      return handle;
    }
  };
});

import { validateTaskPacket } from "../../../src/contracts/v2/agent-protocol/index.js";
import { hashTaskPacket } from "../../../src/runtime/agent-task/index.js";
import {
  MAX_HANDOFF_RECORD_BYTE_LIMIT,
  observeHandoffPacket
} from "../../../src/runtime/operator-handoff/index.js";

const roots: string[] = [];

afterEach(async () => {
  fault.path = null;
  fault.growBytes = 0;
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("operator handoff packet observation bounds", () => {
  it("rejects growth after the initial size check before reading the grown bytes", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-handoff-observation-bound-"));
    roots.push(root);
    const runRoot = join(root, ".normproof", "runs", "run_observation_bound");
    const packetPath = join(runRoot, "task", "task-packet.json");
    const packet = validateTaskPacket({
      type: "normproof.task_packet",
      version: "2.1",
      runId: "run_observation_bound",
      task: {
        goal: "Observe a bounded packet.",
        domain: "software-dev",
        allowedMutationPaths: ["src/**"],
        forbiddenMutationPaths: ["package.json"]
      },
      requiredEvidenceIds: [],
      allowedVerificationCommands: [],
      completionRule: "Do not claim completion until proof passes."
    });
    await mkdir(join(runRoot, "task"), { recursive: true });
    await writeFile(packetPath, `${JSON.stringify(packet)}\n`, "utf8");

    fault.path = packetPath;
    fault.growBytes = MAX_HANDOFF_RECORD_BYTE_LIMIT + 1;
    const observed = await observeHandoffPacket({
      runRoot,
      packetPath: "task/task-packet.json",
      handoffKind: "task",
      packetId: packet.runId,
      packetHash: hashTaskPacket(packet)
    });
    expect(observed).toMatchObject({ status: "changed", reason: "packet_changed" });
  });
});
