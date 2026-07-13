import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { inspectRepairControlAdmission, withRepairControlAdmission } from "../../../src/runtime/repair-control/admission.js";

const roots: string[] = [];
const loopId = "repair_loop_marker_test";

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function markerPath() {
  const root = await mkdtemp(join(tmpdir(), "np-repair-control-admission-"));
  roots.push(root);
  const path = join(root, "repair-control", loopId, ".admission.json");
  await mkdir(dirname(path), { recursive: true });
  return { root, path };
}

async function marker(token = "a".repeat(64), holderProcessId = process.pid) {
  const stat = await readFile(`/proc/${holderProcessId}/stat`, "utf8").catch(() => null);
  const closing = stat?.lastIndexOf(")") ?? -1;
  return {
    loopId,
    acquisitionToken: token,
    holderProcessId,
    holderProcessStartIdentity: stat === null ? "missing" : stat.slice(closing + 2).trim().split(/\s+/)[19],
    acquiredAt: "2026-07-13T00:00:00.000Z",
    operational: true,
    recoveryRequired: false
  };
}

describe("repair control admission settlement", () => {
  it("settles confirmed release after an admitted mutation", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "committed"
    });
    expect(result).toMatchObject({ status: "settled", value: "committed", releaseSettlement: "confirmed" });
    await expect(readFile(fixture.path, "utf8")).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("distinguishes valid active and malformed abandoned markers", async () => {
    const processStartIdentity = async (processId: number) =>
      processId === process.pid ? "active-process-instance" : null;
    const busy = await markerPath();
    await writeFile(busy.path, `${JSON.stringify({ ...(await marker()), holderProcessStartIdentity: "active-process-instance" })}\n`);
    expect(await withRepairControlAdmission({ runRoot: busy.root, loopId, mutate: async () => "never", io: { processStartIdentity } }))
      .toMatchObject({
        status: "failed",
        reason: "repair_control_busy",
        releaseSettlement: "not_acquired",
        recoveryRequired: false
      });

    const malformed = await markerPath();
    await writeFile(malformed.path, "{}\n");
    expect(await withRepairControlAdmission({ runRoot: malformed.root, loopId, mutate: async () => "never", io: { processStartIdentity } }))
      .toMatchObject({
        status: "failed",
        reason: "repair_control_recovery_required",
        releaseSettlement: "existing_recovery_retained",
        recoveryRequired: true
      });

    const abandoned = await markerPath();
    await writeFile(abandoned.path, `${JSON.stringify({ ...(await marker()), holderProcessId: 2147483647, holderProcessStartIdentity: "abandoned-instance" })}\n`);
    expect(await withRepairControlAdmission({ runRoot: abandoned.root, loopId, mutate: async () => "never", io: { processStartIdentity } }))
      .toMatchObject({
        status: "failed",
        reason: "repair_control_recovery_required",
        releaseSettlement: "existing_recovery_retained",
        recoveryRequired: true
      });

    const reused = await markerPath();
    await writeFile(reused.path, `${JSON.stringify({ ...(await marker()), holderProcessStartIdentity: "prior-process-instance" })}\n`);
    expect(await withRepairControlAdmission({ runRoot: reused.root, loopId, mutate: async () => "never", io: { processStartIdentity } }))
      .toMatchObject({ status: "failed", reason: "repair_control_recovery_required", recoveryRequired: true });

    const unavailable = await markerPath();
    await writeFile(unavailable.path, `${JSON.stringify({ ...(await marker()), holderProcessStartIdentity: "recorded-instance" })}\n`);
    expect(await withRepairControlAdmission({
      runRoot: unavailable.root,
      loopId,
      mutate: async () => "never",
      io: { processStartIdentity: async () => null }
    })).toMatchObject({ status: "failed", reason: "repair_control_recovery_required", recoveryRequired: true });
  });

  it("reports unconfirmed release without hiding the committed mutation", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => {
        await unlink(fixture.path);
        return "committed";
      }
    });
    expect(result).toMatchObject({ status: "release_unconfirmed", value: "committed", releaseSettlement: "unconfirmed" });
  });

  it("does not remove a marker after ownership changes", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => {
        await writeFile(fixture.path, `${JSON.stringify(await marker("b".repeat(64)))}\n`);
        return "committed";
      },
      durableMutation: () => "committed"
    });
    expect(result).toMatchObject({ status: "ownership_lost", value: "committed", releaseSettlement: "ownership_lost" });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({ acquisitionToken: "b".repeat(64), recoveryRequired: false });
  });

  it("allows exactly one concurrent holder", async () => {
    const fixture = await markerPath();
    let release: (() => void) | undefined;
    let entered: (() => void) | undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const acquired = new Promise<void>((resolve) => { entered = resolve; });
    const first = withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => { entered?.(); await held; return "first"; }
    });
    await acquired;
    const second = await withRepairControlAdmission({ runRoot: fixture.root, loopId, mutate: async () => "second" });
    release?.();
    expect(second).toMatchObject({ status: "failed", reason: process.platform === "linux" ? "repair_control_busy" : "repair_control_recovery_required" });
    expect(await first).toMatchObject({ status: "settled", value: "first" });
  });

  it("retains an unknown mutation marker for manual recovery", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => ({ durableMutation: "unknown" as const }),
      durableMutation: (value) => value.durableMutation
    });
    expect(result).toMatchObject({ status: "retained", releaseSettlement: "retained_for_recovery" });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({ recoveryRequired: true });
    expect(await inspectRepairControlAdmission({ runRoot: fixture.root, loopId })).toEqual({ status: "recovery_required" });
    expect(await withRepairControlAdmission({ runRoot: fixture.root, loopId, mutate: async () => "never" }))
      .toMatchObject({ status: "failed", reason: "repair_control_recovery_required" });
  });

  it("reports unconfirmed retention when the marker is missing", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => {
        await unlink(fixture.path);
        return { durableMutation: "unknown" as const };
      },
      durableMutation: (value) => value.durableMutation
    });
    expect(result).toMatchObject({
      status: "retention_unconfirmed",
      releaseSettlement: "unconfirmed",
      recoveryRequired: true,
      retentionError: "repair control admission marker is missing during retention"
    });
    await expect(readFile(fixture.path, "utf8")).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("reports unconfirmed retention when the marker update fails", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => ({ durableMutation: "unknown" as const }),
      durableMutation: (value) => value.durableMutation,
      io: { writeAtomic: async () => { throw new Error("forced retention write failure"); } }
    });
    expect(result).toMatchObject({
      status: "retention_unconfirmed",
      releaseSettlement: "unconfirmed",
      recoveryRequired: true,
      retentionError: "Error: forced retention write failure"
    });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({ recoveryRequired: false });
  });

  it("preserves another owner's marker when ownership changes during retention", async () => {
    const fixture = await markerPath();
    const other = await marker("b".repeat(64));
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => {
        await writeFile(fixture.path, `${JSON.stringify(other)}\n`);
        return { durableMutation: "unknown" as const };
      },
      durableMutation: (value) => value.durableMutation
    });
    expect(result).toMatchObject({
      status: "ownership_lost",
      releaseSettlement: "ownership_lost",
      recoveryRequired: true
    });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toEqual(other);
  });

  it("treats an uncaught mutation exception as unknown and preserves its message", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => { throw new Error("forced admitted mutation exception"); }
    });
    expect(result).toMatchObject({
      status: "retained",
      releaseSettlement: "retained_for_recovery",
      recoveryRequired: true,
      mutationError: "Error: forced admitted mutation exception"
    });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({ recoveryRequired: true });
  });

  it("settles from explicit durable mutation rather than operation status", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => ({ status: "failed" as const, durableMutation: "committed" as const }),
      durableMutation: (value) => value.durableMutation,
      io: { remove: async () => { throw new Error("forced explicit-settlement release failure"); } }
    });
    expect(result).toMatchObject({
      status: "release_unconfirmed",
      value: { status: "failed", durableMutation: "committed" },
      releaseSettlement: "unconfirmed"
    });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({ recoveryRequired: true });
  });
});
