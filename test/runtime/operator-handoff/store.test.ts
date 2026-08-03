import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  MAX_HANDOFF_RECORD_COUNT,
  confirmHandoff,
  deriveHandoffRepairBinding,
  handoffPaths,
  loadHandoffHistory,
  prepareHandoff,
  validateHandoffRepairBinding,
  type HandoffPreparationInput
} from "../../../src/runtime/operator-handoff/index.js";
import { deriveRoundStorageId } from "../../../src/runtime/repair-control/identity.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function newRunRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "normproof-operator-handoff-"));
  roots.push(root);
  const runRoot = join(root, ".normproof", "runs", "run_handoff");
  await mkdir(runRoot, { recursive: true });
  return runRoot;
}

async function packetFixture(runRoot: string, relativePath = "task/task-packet.json") {
  const packet = {
    type: "normproof.task_packet",
    version: "2.1",
    runId: "run_handoff",
    task: {
      goal: "Use the packet through an operator handoff.",
      domain: "software-dev",
      allowedMutationPaths: ["src/**", "test/**"],
      forbiddenMutationPaths: ["package.json"]
    },
    requiredEvidenceIds: [],
    allowedVerificationCommands: [],
    completionRule: "Do not claim completion until the gate and final proof pass."
  };
  const path = join(runRoot, relativePath);
  await mkdir(join(path, ".."), { recursive: true });
  const bytes = `${JSON.stringify(packet, null, 2)}\n`;
  await writeFile(path, bytes, "utf8");
  return {
    packet,
    path,
    packetHash: createHash("sha256").update(JSON.stringify(packet)).digest("hex")
  };
}

function input(runRoot: string, packet: Awaited<ReturnType<typeof packetFixture>>): HandoffPreparationInput {
  return {
    runRoot,
    runId: "run_handoff",
    sessionId: "session_handoff",
    handoffKind: "task",
    manifestHash: "a".repeat(64),
    normContextIdentity: "b".repeat(64),
    packetId: "run_handoff",
    packetHash: packet.packetHash,
    packetPath: "task/task-packet.json",
    hostIdentity: "host-test",
    userIdentity: "user-test",
    createdAt: "2026-08-03T08:00:00.000Z"
  };
}

describe("operator handoff runtime store", () => {
  it("derives repair bindings with the canonical repair-control round identity", () => {
    expect(deriveHandoffRepairBinding({
      loopId: "repair_loop_handoff_binding",
      roundNumber: 2,
      repairRoundId: "repair_round_handoff_binding"
    })).toEqual({
      loopId: "repair_loop_handoff_binding",
      roundStorageId: deriveRoundStorageId("repair_loop_handoff_binding", 2),
      roundNumber: 2,
      repairRoundId: "repair_round_handoff_binding"
    });
  });

  it("stores an immutable preparation bound to packet bytes without packet content", async () => {
    const runRoot = await newRunRoot();
    const packet = await packetFixture(runRoot);

    const result = await prepareHandoff(input(runRoot, packet));

    expect(result).toMatchObject({
      status: "ok",
      reused: false,
      mutation: "stored",
      record: {
        type: "normproof.operator_handoff_preparation",
        handoffKind: "task",
        runId: "run_handoff",
        sessionId: "session_handoff",
        packetId: "run_handoff",
        packetHash: packet.packetHash,
        packetPath: "task/task-packet.json",
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }
    });
    if (result.status !== "ok") return;
    const text = await readFile(result.path, "utf8");
    expect(text).not.toContain("Use the packet through an operator handoff.");
    expect(text).toContain("packetBytesHash");
  });

  it("reuses exact preparation identity and rejects a conflicting replay", async () => {
    const runRoot = await newRunRoot();
    const packet = await packetFixture(runRoot);
    const first = await prepareHandoff(input(runRoot, packet));
    const replay = await prepareHandoff({ ...input(runRoot, packet), createdAt: "2026-08-03T08:01:00.000Z" });
    const conflicting = await prepareHandoff({
      ...input(runRoot, packet),
      packetPath: "task/alternate-task-packet.json"
    });

    expect(first).toMatchObject({ status: "ok", reused: false, mutation: "stored" });
    expect(replay).toMatchObject({ status: "ok", reused: true, mutation: "not_started" });
    expect(conflicting).toMatchObject({ status: "failed", reason: "handoff_conflict" });
  });

  it("rejects packet path escape and symbolic-link escape before writing", async () => {
    const runRoot = await newRunRoot();
    const packet = await packetFixture(runRoot);
    const outside = await mkdtemp(join(tmpdir(), "normproof-handoff-outside-"));
    roots.push(outside);
    const outsidePacket = join(outside, "packet.json");
    await writeFile(outsidePacket, "outside\n", "utf8");

    const escaped = await prepareHandoff({ ...input(runRoot, packet), packetPath: "../packet.json" });
    const linkPath = join(runRoot, "task", "link.json");
    await symlink(outsidePacket, linkPath);
    const linked = await prepareHandoff({ ...input(runRoot, packet), packetPath: "task/link.json" });

    expect(escaped).toMatchObject({ status: "failed", reason: "packet_path_invalid" });
    expect(linked).toMatchObject({ status: "failed", reason: "packet_path_invalid" });
  });

  it("rejects a preparation whose supplied packet identity differs from canonical packet bytes", async () => {
    const runRoot = await newRunRoot();
    const packet = await packetFixture(runRoot);

    const result = await prepareHandoff({
      ...input(runRoot, packet),
      packetId: "packet_forged",
      packetHash: "d".repeat(64)
    });

    expect(result).toMatchObject({
      status: "failed",
      reason: "handoff_packet_binding_invalid",
      mutation: "not_started"
    });
  });

  it("rejects a repair binding whose storage identity is not derived from its round", () => {
    expect(() => validateHandoffRepairBinding({
      loopId: "repair_loop_invalid_storage",
      roundStorageId: "round_storage_forged",
      roundNumber: 2,
      repairRoundId: "repair_round_invalid_storage"
    })).toThrow(/roundStorageId/);
  });

  it("confirms only the prepared binding and reuses exact confirmation", async () => {
    const runRoot = await newRunRoot();
    const packet = await packetFixture(runRoot);
    const prepared = await prepareHandoff(input(runRoot, packet));
    expect(prepared.status).toBe("ok");
    if (prepared.status !== "ok") return;

    const confirmed = await confirmHandoff({
      runRoot,
      handoffId: prepared.record.handoffId,
      sessionId: "session_handoff",
      hostIdentity: "host-test",
      userIdentity: "user-test",
      confirmedAt: "2026-08-03T08:02:00.000Z"
    });
    const replay = await confirmHandoff({
      runRoot,
      handoffId: prepared.record.handoffId,
      sessionId: "session_handoff",
      hostIdentity: "host-test",
      userIdentity: "user-test",
      confirmedAt: "2026-08-03T08:03:00.000Z"
    });

    expect(confirmed).toMatchObject({
      status: "ok",
      reused: false,
      mutation: "stored",
      record: {
        handoffId: prepared.record.handoffId,
        claimKind: "operator_claimed_delivered",
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }
    });
    expect(replay).toMatchObject({ status: "ok", reused: true, mutation: "not_started" });
  });

  it("fails closed when the packet changes after preparation", async () => {
    const runRoot = await newRunRoot();
    const packet = await packetFixture(runRoot);
    const prepared = await prepareHandoff(input(runRoot, packet));
    expect(prepared.status).toBe("ok");
    if (prepared.status !== "ok") return;
    await writeFile(packet.path, `${JSON.stringify({ ...packet.packet, changed: true })}\n`, "utf8");

    const confirmed = await confirmHandoff({
      runRoot,
      handoffId: prepared.record.handoffId,
      sessionId: "session_handoff",
      hostIdentity: "host-test",
      userIdentity: "user-test",
      confirmedAt: "2026-08-03T08:02:00.000Z"
    });

    expect(confirmed).toMatchObject({ status: "failed", reason: "handoff_stale" });
  });

  it("rejects unbounded handoff history before parsing records", async () => {
    const runRoot = await newRunRoot();
    const paths = handoffPaths(runRoot, "handoff_bound_probe");
    await mkdir(paths.preparationsDir, { recursive: true });
    await Promise.all(
      Array.from({ length: MAX_HANDOFF_RECORD_COUNT + 1 }, (_, index) =>
        writeFile(join(paths.preparationsDir, `record_${index}.json`), "{}\n", "utf8")
      )
    );

    const loaded = await loadHandoffHistory(runRoot);

    expect(loaded).toMatchObject({ status: "failed", reason: "handoff_history_over_capacity" });
    expect(await readdir(paths.preparationsDir)).toHaveLength(MAX_HANDOFF_RECORD_COUNT + 1);
  });

  it("rejects a new preparation before writing when the bounded history is full", async () => {
    const runRoot = await newRunRoot();
    const packet = await packetFixture(runRoot);
    const paths = handoffPaths(runRoot, "handoff_capacity_probe");
    await mkdir(paths.preparationsDir, { recursive: true });
    await Promise.all(
      Array.from({ length: MAX_HANDOFF_RECORD_COUNT }, (_, index) =>
        writeFile(join(paths.preparationsDir, `existing_${index}.json`), "{}\n", "utf8")
      )
    );

    const result = await prepareHandoff(input(runRoot, packet));

    expect(result).toMatchObject({ status: "failed", reason: "handoff_history_over_capacity" });
    expect(await readdir(paths.preparationsDir)).toHaveLength(MAX_HANDOFF_RECORD_COUNT);
  });
});
