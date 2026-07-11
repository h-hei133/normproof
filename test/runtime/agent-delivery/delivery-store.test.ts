import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  beginDeliveryAttempt,
  completeDeliveryAttempt,
  loadDeliveryRecords
} from "../../../src/runtime/agent-delivery/index.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function runRoot() {
  const root = await mkdtemp(join(tmpdir(), "normproof-delivery-store-"));
  roots.push(root);
  return root;
}

function attemptInput(root: string, overrides: Record<string, unknown> = {}) {
  return {
    runRoot: root,
    runId: "run_delivery_store",
    sessionId: "session_delivery_store",
    childProcessId: 12345,
    packetType: "task" as const,
    packetId: "run_delivery_store",
    packetHash: "1".repeat(64),
    projectionHash: "2".repeat(64),
    projectionByteSize: 512,
    attemptedAt: "2026-07-11T00:00:00.000Z",
    deliveryId: "delivery_store_1",
    ...overrides
  };
}

describe("delivery process records", () => {
  it("stores an attempt before any result and loads its outcome as unknown", async () => {
    const root = await runRoot();

    const begun = await beginDeliveryAttempt(attemptInput(root));

    expect(begun.status).toBe("ok");
    if (begun.status !== "ok") return;
    expect(JSON.parse(await readFile(begun.attemptPath, "utf8"))).toEqual(begun.attempt);
    await expect(readFile(begun.resultPath, "utf8")).rejects.toMatchObject({ code: "ENOENT" });
    expect(await loadDeliveryRecords(root, "run_delivery_store")).toMatchObject({
      status: "ok",
      records: [{ attempt: begun.attempt, result: null, outcome: "unknown" }]
    });
  });

  it("stores matching sent and failed results only after completion", async () => {
    const root = await runRoot();
    const sentAttempt = await beginDeliveryAttempt(attemptInput(root));
    expect(sentAttempt.status).toBe("ok");
    if (sentAttempt.status !== "ok") return;
    const sent = await completeDeliveryAttempt({
      runRoot: root,
      attempt: sentAttempt.attempt,
      status: "sent",
      completedAt: "2026-07-11T00:00:01.000Z"
    });
    expect(sent).toMatchObject({ status: "ok", result: { status: "sent" } });

    const failedAttempt = await beginDeliveryAttempt(attemptInput(root, {
      deliveryId: "delivery_store_2",
      packetHash: "3".repeat(64),
      attemptedAt: "2026-07-11T00:00:02.000Z"
    }));
    expect(failedAttempt.status).toBe("ok");
    if (failedAttempt.status !== "ok") return;
    const failed = await completeDeliveryAttempt({
      runRoot: root,
      attempt: failedAttempt.attempt,
      status: "failed",
      errorCode: "child_input_closed",
      completedAt: "2026-07-11T00:00:03.000Z"
    });
    expect(failed).toMatchObject({
      status: "ok",
      result: { status: "failed", errorCode: "child_input_closed" }
    });
  });

  it("fails closed for result-only, mismatched, cross-run, and cross-session records", async () => {
    const root = await runRoot();
    const resultOnlyDir = join(root, "delivery", "delivery_result_only");
    await mkdir(resultOnlyDir, { recursive: true });
    await writeFile(join(resultOnlyDir, "result.json"), `${JSON.stringify({
      deliveryId: "delivery_result_only",
      runId: "run_delivery_store",
      sessionId: "session_delivery_store",
      status: "sent",
      completedAt: "2026-07-11T00:00:01.000Z",
      proofEvidence: false,
      proofTruth: false
    }, null, 2)}\n`);
    expect(await loadDeliveryRecords(root, "run_delivery_store")).toMatchObject({
      status: "failed",
      reason: "delivery_result_without_attempt"
    });

    await rm(join(root, "delivery"), { recursive: true, force: true });
    const begun = await beginDeliveryAttempt(attemptInput(root));
    expect(begun.status).toBe("ok");
    if (begun.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot: root,
      attempt: begun.attempt,
      status: "sent",
      completedAt: "2026-07-11T00:00:01.000Z"
    });
    const result = JSON.parse(await readFile(begun.resultPath, "utf8")) as Record<string, unknown>;
    await writeFile(begun.resultPath, `${JSON.stringify({ ...result, sessionId: "other_session" }, null, 2)}\n`);
    expect(await loadDeliveryRecords(root, "run_delivery_store")).toMatchObject({
      status: "failed",
      reason: "delivery_record_mismatch"
    });

    await writeFile(begun.resultPath, `${JSON.stringify({ ...result, runId: "other_run" }, null, 2)}\n`);
    expect(await loadDeliveryRecords(root, "run_delivery_store")).toMatchObject({
      status: "failed",
      reason: "delivery_run_mismatch"
    });
  });

  it("rejects duplicate sent packet hashes but permits retry after a failed result", async () => {
    const root = await runRoot();
    const first = await beginDeliveryAttempt(attemptInput(root));
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot: root,
      attempt: first.attempt,
      status: "sent",
      completedAt: "2026-07-11T00:00:01.000Z"
    });
    expect(await beginDeliveryAttempt(attemptInput(root, { deliveryId: "delivery_store_duplicate" }))).toMatchObject({
      status: "failed",
      reason: "packet_already_sent"
    });

    const failedHash = "4".repeat(64);
    const failed = await beginDeliveryAttempt(attemptInput(root, {
      deliveryId: "delivery_store_failed",
      packetHash: failedHash,
      attemptedAt: "2026-07-11T00:00:02.000Z"
    }));
    expect(failed.status).toBe("ok");
    if (failed.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot: root,
      attempt: failed.attempt,
      status: "failed",
      errorCode: "child_input_error",
      completedAt: "2026-07-11T00:00:03.000Z"
    });
    expect(await beginDeliveryAttempt(attemptInput(root, {
      deliveryId: "delivery_store_retry",
      packetHash: failedHash,
      attemptedAt: "2026-07-11T00:00:04.000Z"
    }))).toMatchObject({ status: "ok" });
  });

  it("orders records deterministically and stores no projection or child output bodies", async () => {
    const root = await runRoot();
    for (const [deliveryId, attemptedAt, packetHash] of [
      ["delivery_order_b", "2026-07-11T00:00:00.000Z", "5".repeat(64)],
      ["delivery_order_a", "2026-07-11T00:00:00.000Z", "6".repeat(64)],
      ["delivery_order_c", "2026-07-11T00:00:01.000Z", "7".repeat(64)]
    ] as const) {
      const begun = await beginDeliveryAttempt(attemptInput(root, { deliveryId, attemptedAt, packetHash }));
      expect(begun.status).toBe("ok");
      if (begun.status !== "ok") continue;
      const stored = await readFile(begun.attemptPath, "utf8");
      expect(stored).not.toMatch(/projectionBody|childOutput|NORMPROOF TASK PACKET/);
    }
    const loaded = await loadDeliveryRecords(root, "run_delivery_store");
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;
    expect(loaded.records.map(({ attempt }) => attempt.deliveryId)).toEqual([
      "delivery_order_a",
      "delivery_order_b",
      "delivery_order_c"
    ]);
  });

  it("rejects unsafe ids and reports storage failures without throwing", async () => {
    const root = await runRoot();
    expect(await beginDeliveryAttempt(attemptInput(root, { deliveryId: "../escape" }))).toMatchObject({
      status: "failed",
      reason: "delivery_invalid"
    });

    const fileRoot = join(root, "not-a-directory");
    await writeFile(fileRoot, "file\n");
    expect(await beginDeliveryAttempt(attemptInput(fileRoot))).toMatchObject({
      status: "failed",
      reason: "delivery_write_failed"
    });
  });
});
