import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import {
  beginDeliveryAttempt,
  buildTaskProjection,
  completeDeliveryAttempt,
  loadDeliveryRecords
} from "../../../src/runtime/agent-delivery/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";

const roots: string[] = [];
const manifestHash = "8".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function setupTaskRun(runId = "run_delivery_store") {
  const workspaceRoot = await mkdtemp(join(tmpdir(), "normproof-delivery-store-"));
  roots.push(workspaceRoot);
  const runRoot = join(workspaceRoot, "run");
  await mkdir(runRoot, { recursive: true });
  const manifest: TaskManifest = {
    version: "0.5",
    taskId: runId,
    mode: "software-dev",
    goal: "Delivery store binding.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [["npm", "run", "typecheck"]] },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: ["src/contracts/**"] }
  };
  const stored = await initializeStoredTaskRecord({ runRoot, manifest, manifestHash });
  expect(stored.status).toBe("ok");
  if (stored.status !== "ok") throw new Error("task setup failed");
  const projection = buildTaskProjection(stored.packet);
  expect(projection.status).toBe("ok");
  if (projection.status !== "ok") throw new Error("projection setup failed");
  return { workspaceRoot, runRoot, packet: stored.packet, projection };
}

function attemptInput(
  root: string,
  projection: { packetHash: string; projectionHash: string; projectionByteSize: number; packetId: string },
  overrides: Record<string, unknown> = {}
) {
  return {
    runRoot: root,
    runId: projection.packetId,
    sessionId: "session_delivery_store",
    childProcessId: 12345,
    packetType: "task" as const,
    packetId: projection.packetId,
    packetHash: projection.packetHash,
    projectionHash: projection.projectionHash,
    projectionByteSize: projection.projectionByteSize,
    attemptedAt: "2026-07-11T00:00:00.000Z",
    deliveryId: "delivery_store_1",
    ...overrides
  };
}

describe("delivery process records", () => {
  it("stores an attempt before any result and loads its outcome as unknown", async () => {
    const { runRoot, projection } = await setupTaskRun();

    const begun = await beginDeliveryAttempt(attemptInput(runRoot, projection));

    expect(begun.status).toBe("ok");
    if (begun.status !== "ok") return;
    expect(JSON.parse(await readFile(begun.attemptPath, "utf8"))).toEqual(begun.attempt);
    await expect(readFile(begun.resultPath, "utf8")).rejects.toMatchObject({ code: "ENOENT" });
    expect(await loadDeliveryRecords(runRoot, projection.packetId)).toMatchObject({
      status: "ok",
      records: [{ attempt: begun.attempt, result: null, outcome: "unknown" }]
    });
  });

  it("stores matching sent and failed results only after completion", async () => {
    const { runRoot, projection } = await setupTaskRun();
    const sentAttempt = await beginDeliveryAttempt(attemptInput(runRoot, projection));
    expect(sentAttempt.status).toBe("ok");
    if (sentAttempt.status !== "ok") return;
    const sent = await completeDeliveryAttempt({
      runRoot,
      attempt: sentAttempt.attempt,
      status: "sent",
      completedAt: "2026-07-11T00:00:01.000Z"
    });
    expect(sent).toMatchObject({ status: "ok", result: { status: "sent" } });

    if (sent.status !== "ok") return;
    expect(sent.result.deliveryId).toBe(sentAttempt.attempt.deliveryId);
  });

  it("fails closed for result-only, mismatched, cross-run, and cross-session records", async () => {
    const { runRoot, projection } = await setupTaskRun();
    const resultOnlyDir = join(runRoot, "delivery", "delivery_result_only");
    await mkdir(resultOnlyDir, { recursive: true });
    await writeFile(join(resultOnlyDir, "result.json"), `${JSON.stringify({
      deliveryId: "delivery_result_only",
      runId: projection.packetId,
      sessionId: "session_delivery_store",
      status: "sent",
      completedAt: "2026-07-11T00:00:01.000Z",
      proofEvidence: false,
      proofTruth: false
    }, null, 2)}\n`);
    expect(await loadDeliveryRecords(runRoot, projection.packetId)).toMatchObject({
      status: "failed",
      reason: "delivery_result_without_attempt"
    });

    await rm(join(runRoot, "delivery"), { recursive: true, force: true });
    const begun = await beginDeliveryAttempt(attemptInput(runRoot, projection));
    expect(begun.status).toBe("ok");
    if (begun.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot,
      attempt: begun.attempt,
      status: "sent",
      completedAt: "2026-07-11T00:00:01.000Z"
    });
    const result = JSON.parse(await readFile(begun.resultPath, "utf8")) as Record<string, unknown>;
    await writeFile(begun.resultPath, `${JSON.stringify({ ...result, sessionId: "other_session" }, null, 2)}\n`);
    expect(await loadDeliveryRecords(runRoot, projection.packetId)).toMatchObject({
      status: "failed",
      reason: "delivery_record_mismatch"
    });

    await writeFile(begun.resultPath, `${JSON.stringify({ ...result, runId: "other_run" }, null, 2)}\n`);
    expect(await loadDeliveryRecords(runRoot, projection.packetId)).toMatchObject({
      status: "failed",
      reason: "delivery_run_mismatch"
    });
  });

  it("rejects duplicate sent packet hashes but permits retry after a failed result", async () => {
    const { runRoot, projection } = await setupTaskRun();
    const first = await beginDeliveryAttempt(attemptInput(runRoot, projection));
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot,
      attempt: first.attempt,
      status: "sent",
      completedAt: "2026-07-11T00:00:01.000Z"
    });
    expect(await beginDeliveryAttempt(attemptInput(runRoot, projection, {
      deliveryId: "delivery_store_duplicate"
    }))).toMatchObject({
      status: "failed",
      reason: "packet_already_sent"
    });

    // Failed path: complete a separate delivery as failed requires a new hash that still binds.
    // Use a different session so the same bound packet hash may retry after failure only when prior is failed.
    // First mark a new attempt in another session that fails, then retry same hash in that session.
    const failed = await beginDeliveryAttempt(attemptInput(runRoot, projection, {
      deliveryId: "delivery_store_failed",
      sessionId: "session_retry",
      attemptedAt: "2026-07-11T00:00:02.000Z"
    }));
    expect(failed.status).toBe("ok");
    if (failed.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot,
      attempt: failed.attempt,
      status: "failed",
      errorCode: "child_input_error",
      completedAt: "2026-07-11T00:00:03.000Z"
    });
    expect(await beginDeliveryAttempt(attemptInput(runRoot, projection, {
      deliveryId: "delivery_store_retry",
      sessionId: "session_retry",
      attemptedAt: "2026-07-11T00:00:04.000Z"
    }))).toMatchObject({ status: "ok" });
  });

  it("orders records deterministically and stores no projection or child output bodies", async () => {
    const { runRoot, projection } = await setupTaskRun();
    for (const [deliveryId, attemptedAt, sessionId] of [
      ["delivery_order_b", "2026-07-11T00:00:00.000Z", "session_b"],
      ["delivery_order_a", "2026-07-11T00:00:00.000Z", "session_a"],
      ["delivery_order_c", "2026-07-11T00:00:01.000Z", "session_c"]
    ] as const) {
      const begun = await beginDeliveryAttempt(attemptInput(runRoot, projection, {
        deliveryId,
        attemptedAt,
        sessionId
      }));
      expect(begun.status).toBe("ok");
      if (begun.status !== "ok") continue;
      // Complete as failed so later same-hash unknowns/sent rules do not block ordering setup.
      await completeDeliveryAttempt({
        runRoot,
        attempt: begun.attempt,
        status: "failed",
        errorCode: "child_input_closed",
        completedAt: attemptedAt
      });
      const stored = await readFile(begun.attemptPath, "utf8");
      expect(stored).not.toMatch(/projectionBody|childOutput|NORMPROOF TASK PACKET/);
    }
    const loaded = await loadDeliveryRecords(runRoot, projection.packetId);
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;
    expect(loaded.records.map(({ attempt }) => attempt.deliveryId)).toEqual([
      "delivery_order_a",
      "delivery_order_b",
      "delivery_order_c"
    ]);
  });

  it("rejects unsafe ids and reports storage failures without throwing", async () => {
    const { runRoot, projection } = await setupTaskRun();
    expect(await beginDeliveryAttempt(attemptInput(runRoot, projection, {
      deliveryId: "../escape"
    }))).toMatchObject({
      status: "failed",
      reason: "delivery_invalid"
    });

    const fileRoot = join(runRoot, "not-a-directory");
    await writeFile(fileRoot, "file\n");
    expect(await beginDeliveryAttempt(attemptInput(fileRoot, projection))).toMatchObject({
      status: "failed",
      reason: "delivery_write_failed"
    });
  });

  it("fails closed on invalid binding instead of ignoring it for duplicates", async () => {
    const { runRoot, projection } = await setupTaskRun();
    const begun = await beginDeliveryAttempt(attemptInput(runRoot, projection));
    expect(begun.status).toBe("ok");
    if (begun.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot,
      attempt: begun.attempt,
      status: "sent",
      completedAt: "2026-07-11T00:00:01.000Z"
    });
    // Corrupt the stored packet hash so binding fails closed on the next send.
    const attempt = JSON.parse(await readFile(begun.attemptPath, "utf8")) as Record<string, unknown>;
    await writeFile(
      begun.attemptPath,
      `${JSON.stringify({ ...attempt, packetHash: "9".repeat(64) }, null, 2)}\n`
    );
    expect(await beginDeliveryAttempt(attemptInput(runRoot, projection, {
      deliveryId: "delivery_after_corrupt"
    }))).toMatchObject({
      status: "failed",
      reason: "delivery_packet_hash_mismatch"
    });
  });
});
