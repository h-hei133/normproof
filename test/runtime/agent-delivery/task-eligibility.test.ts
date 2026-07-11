import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { initializeStoredTaskRecord, taskRecordPaths } from "../../../src/runtime/agent-task/index.js";
import { checkTaskDeliveryEligibility } from "../../../src/runtime/agent-delivery/index.js";

const roots: string[] = [];
const manifestHash = "1".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function manifest(): TaskManifest {
  return {
    version: "0.5",
    taskId: "run_task_delivery",
    mode: "software-dev",
    goal: "Check task delivery eligibility.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [["npm", "run", "typecheck"]] },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: ["src/contracts/**"] }
  };
}

async function setup() {
  const root = await mkdtemp(join(tmpdir(), "normproof-task-delivery-"));
  roots.push(root);
  const runRoot = join(root, "run");
  await mkdir(runRoot, { recursive: true });
  const stored = await initializeStoredTaskRecord({ runRoot, manifest: manifest(), manifestHash });
  expect(stored.status).toBe("ok");
  const session = {
    runId: "run_task_delivery",
    sessionId: "session_task_delivery",
    manifestHash,
    ownedLease: {
      runId: "run_task_delivery",
      sessionId: "session_task_delivery",
      leaseToken: "a".repeat(64),
      childProcessId: 12345
    },
    childSettlementStarted: false,
    childInputAvailable: true
  };
  return { runRoot, session };
}

describe("task delivery eligibility", () => {
  it("accepts a valid task record with matching active ownership and child input", async () => {
    const { runRoot, session } = await setup();

    const result = await checkTaskDeliveryEligibility({ runRoot, session });

    expect(result).toMatchObject({
      status: "eligible",
      packetType: "task",
      proofEvidence: false,
      proofTruth: false
    });
  });

  it("fails closed for missing and damaged task records", async () => {
    const { runRoot, session } = await setup();
    const paths = taskRecordPaths(runRoot);
    await rm(paths.taskDir, { recursive: true, force: true });
    expect(await checkTaskDeliveryEligibility({ runRoot, session })).toMatchObject({
      status: "rejected",
      reason: "task_missing"
    });

    await setup();
    const damaged = await setup();
    await writeFile(taskRecordPaths(damaged.runRoot).packetPath, "not-json\n");
    expect(await checkTaskDeliveryEligibility(damaged)).toMatchObject({
      status: "rejected",
      reason: "task_invalid"
    });
  });

  it("fails closed for manifest and task binding conflicts", async () => {
    const { runRoot, session } = await setup();
    expect(
      await checkTaskDeliveryEligibility({
        runRoot,
        session: { ...session, manifestHash: "2".repeat(64) }
      })
    ).toMatchObject({ status: "rejected", reason: "manifest_mismatch" });

    const paths = taskRecordPaths(runRoot);
    const packet = JSON.parse(await readFile(paths.packetPath, "utf8")) as Record<string, unknown>;
    await writeFile(paths.packetPath, `${JSON.stringify({ ...packet, runId: "other_run" }, null, 2)}\n`);
    expect(await checkTaskDeliveryEligibility({ runRoot, session })).toMatchObject({
      status: "rejected",
      reason: "task_conflict"
    });
  });

  it("fails closed for missing or mismatched ownership", async () => {
    const { runRoot, session } = await setup();
    expect(
      await checkTaskDeliveryEligibility({ runRoot, session: { ...session, ownedLease: null } })
    ).toMatchObject({ status: "rejected", reason: "ownership_missing" });
    expect(
      await checkTaskDeliveryEligibility({
        runRoot,
        session: {
          ...session,
          ownedLease: { ...session.ownedLease, sessionId: "session_other" }
        }
      })
    ).toMatchObject({ status: "rejected", reason: "ownership_mismatch" });
  });

  it("fails closed when the child is unbound, input is closed, or settlement started", async () => {
    const { runRoot, session } = await setup();
    expect(
      await checkTaskDeliveryEligibility({
        runRoot,
        session: { ...session, ownedLease: { ...session.ownedLease, childProcessId: undefined } }
      })
    ).toMatchObject({ status: "rejected", reason: "child_unavailable" });
    expect(
      await checkTaskDeliveryEligibility({
        runRoot,
        session: { ...session, childInputAvailable: false }
      })
    ).toMatchObject({ status: "rejected", reason: "child_unavailable" });
    expect(
      await checkTaskDeliveryEligibility({
        runRoot,
        session: { ...session, childSettlementStarted: true }
      })
    ).toMatchObject({ status: "rejected", reason: "delivery_not_allowed" });
  });
});
