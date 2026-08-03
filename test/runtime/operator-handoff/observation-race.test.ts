import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const fault = vi.hoisted(() => ({
  mode: "none" as "none" | "replace" | "resize",
  path: null as string | null,
  replacement: Buffer.from("replacement\n", "utf8")
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    open: async (...args: Parameters<typeof actual.open>) => {
      const handle = await actual.open(...args);
      return new Proxy(handle, {
        get(target, property) {
          if (property === "read") {
            return async (...readArgs: Parameters<typeof target.read>) => {
              const result = await target.read(...readArgs);
              if (fault.path !== String(args[0]) || fault.mode === "none") return result;
              if (fault.mode === "replace") {
                await actual.rename(fault.path!, `${fault.path}.old`);
                await actual.writeFile(fault.path!, fault.replacement);
              } else {
                await actual.writeFile(fault.path!, Buffer.concat([Buffer.alloc(result.bytesRead), Buffer.from("x", "utf8")]));
              }
              fault.mode = "none";
              return result;
            };
          }
          const value = Reflect.get(target, property, target);
          return typeof value === "function" ? value.bind(target) : value;
        }
      });
    }
  };
});

import { validateTaskPacket } from "../../../src/contracts/v2/agent-protocol/index.js";
import { hashTaskPacket } from "../../../src/runtime/agent-task/index.js";
import { observeHandoffPacket } from "../../../src/runtime/operator-handoff/index.js";

const roots: string[] = [];

afterEach(async () => {
  fault.mode = "none";
  fault.path = null;
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture(): Promise<{ runRoot: string; packetPath: string; packet: ReturnType<typeof validateTaskPacket> }> {
  const root = await mkdtemp(join(tmpdir(), "normproof-handoff-observation-race-"));
  roots.push(root);
  const runRoot = join(root, ".normproof", "runs", "run_observation_race");
  const packetPath = join(runRoot, "task", "task-packet.json");
  const packet = validateTaskPacket({
    type: "normproof.task_packet",
    version: "2.1",
    runId: "run_observation_race",
    task: {
      goal: "Observe a packet while its path changes.",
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
  return { runRoot, packetPath, packet };
}

describe("operator handoff packet observation read-time identity", () => {
  it("rejects replacement and size changes after the packet read", async () => {
    const data = await fixture();
    const expected = {
      runRoot: data.runRoot,
      packetPath: "task/task-packet.json",
      handoffKind: "task" as const,
      packetId: data.packet.runId,
      packetHash: hashTaskPacket(data.packet)
    };

    fault.path = data.packetPath;
    fault.mode = "replace";
    await expect(observeHandoffPacket(expected)).resolves.toMatchObject({
      status: "changed",
      reason: "packet_changed"
    });

    await writeFile(data.packetPath, `${JSON.stringify(data.packet)}\n`, "utf8");
    fault.path = data.packetPath;
    fault.mode = "resize";
    await expect(observeHandoffPacket(expected)).resolves.toMatchObject({
      status: "changed",
      reason: "packet_changed"
    });
  });
});
