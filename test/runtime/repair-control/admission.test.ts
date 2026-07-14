import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { inspectRepairControlAdmission, withRepairControlAdmission } from "../../../src/runtime/repair-control/admission.js";
import { writeContainedJsonFileExclusive } from "../../../src/runtime/run-records/json-files.js";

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

  it("returns a structured admission failure when process identity construction throws", async () => {
    const fixture = await markerPath();
    let writes = 0;
    let mutated = false;
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => { mutated = true; },
      io: {
        processStartIdentity: async () => { throw new Error("forced process identity failure"); },
        writeExclusive: async () => { writes += 1; }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "Error: forced process identity failure",
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    });
    expect(writes).toBe(0);
    expect(mutated).toBe(false);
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

  it("does not confirm a retention writer that resolves without writing", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => ({ durableMutation: "unknown" as const }),
      durableMutation: (value) => value.durableMutation,
      io: { writeAtomic: async () => undefined }
    });
    expect(result).toMatchObject({
      status: "retention_unconfirmed",
      releaseSettlement: "unconfirmed",
      recoveryRequired: true,
      retentionError: "repair control admission marker recovery flag was not confirmed"
    });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({ recoveryRequired: false });
  });

  it("reports a marker removed after the retention write as unconfirmed", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => ({ durableMutation: "unknown" as const }),
      durableMutation: (value) => value.durableMutation,
      io: { writeAtomic: async (_root, path) => { await unlink(path); } }
    });
    expect(result).toMatchObject({
      status: "retention_unconfirmed",
      releaseSettlement: "unconfirmed",
      retentionError: "repair control admission marker is missing after retention write"
    });
  });

  it("reports an invalid marker after the retention write as unconfirmed", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => ({ durableMutation: "unknown" as const }),
      durableMutation: (value) => value.durableMutation,
      io: { writeAtomic: async (_root, path) => { await writeFile(path, "{}\n"); } }
    });
    expect(result).toMatchObject({
      status: "retention_unconfirmed",
      releaseSettlement: "unconfirmed",
      retentionError: "record file contains invalid data"
    });
  });

  it("reports an unreadable marker after the retention write as unconfirmed", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => ({ durableMutation: "unknown" as const }),
      durableMutation: (value) => value.durableMutation,
      io: {
        writeAtomic: async (_root, path) => {
          await rm(path, { force: true });
          await mkdir(path);
        }
      }
    });
    expect(result).toMatchObject({
      status: "retention_unconfirmed",
      releaseSettlement: "unconfirmed",
      retentionError: "record file is unreadable"
    });
  });

  it("reports changed token or loop ownership after the retention write", async () => {
    for (const replacement of [
      { acquisitionToken: "b".repeat(64) },
      { loopId: "repair_loop_other" }
    ]) {
      const fixture = await markerPath();
      const result = await withRepairControlAdmission({
        runRoot: fixture.root,
        loopId,
        mutate: async () => ({ durableMutation: "unknown" as const }),
        durableMutation: (value) => value.durableMutation,
        io: {
          writeAtomic: async (_root, path, value) => {
            await writeFile(path, `${JSON.stringify({ ...(value as object), ...replacement, recoveryRequired: true })}\n`);
          }
        }
      });
      expect(result).toMatchObject({
        status: "ownership_lost",
        releaseSettlement: "ownership_lost",
        recoveryRequired: true
      });
      expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject(replacement);
    }
  });

  it("reports a false recovery flag after the retention write as unconfirmed", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => ({ durableMutation: "unknown" as const }),
      durableMutation: (value) => value.durableMutation,
      io: {
        writeAtomic: async (_root, path, value) => {
          await writeFile(path, `${JSON.stringify({ ...(value as object), recoveryRequired: false })}\n`);
        }
      }
    });
    expect(result).toMatchObject({
      status: "retention_unconfirmed",
      releaseSettlement: "unconfirmed",
      retentionError: "repair control admission marker recovery flag was not confirmed"
    });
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

  it("retains a same-token marker after exclusive creation throws", async () => {
    const fixture = await markerPath();
    let candidateToken = "";
    let mutated = false;
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => { mutated = true; },
      io: {
        processStartIdentity: async () => "same-token-instance",
        writeExclusive: async (_root, path, value) => {
          candidateToken = (value as { acquisitionToken: string }).acquisitionToken;
          await writeContainedJsonFileExclusive(_root, path, value);
          throw new Error("forced same-token creation failure");
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "Error: forced same-token creation failure",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_retained",
      recoveryRequired: true
    });
    expect(mutated).toBe(false);
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({
      acquisitionToken: candidateToken,
      recoveryRequired: true
    });

    let nextMutationRan = false;
    const next = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => {
        nextMutationRan = true;
        return "must-not-run";
      }
    });
    expect(next).toMatchObject({
      status: "failed",
      reason: "repair_control_recovery_required",
      releaseSettlement: "existing_recovery_retained",
      recoveryRequired: true
    });
    expect(nextMutationRan).toBe(false);
  });

  it("reports unconfirmed same-token retention when the recovery write throws", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        writeExclusive: async (_root, path, value) => {
          await writeContainedJsonFileExclusive(_root, path, value);
          throw new Error("forced same-token creation failure");
        },
        writeAtomic: async () => { throw new Error("forced same-token retention failure"); }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_unconfirmed",
      recoveryRequired: true,
      message: "Error: forced same-token creation failure",
      creationError: "Error: forced same-token creation failure",
      retentionError: "Error: forced same-token retention failure"
    });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({ recoveryRequired: false });
  });

  it("keeps creation, inspection, and retention errors separately observable", async () => {
    const fixture = await markerPath();
    let inspections = 0;
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        processStartIdentity: async () => {
          inspections += 1;
          if (inspections === 1) return "same-token-instance";
          throw new Error("forced inspection error");
        },
        writeExclusive: async (_root, path, value) => {
          await writeContainedJsonFileExclusive(_root, path, value);
          throw new Error("forced creation error");
        },
        writeAtomic: async () => {
          throw new Error("forced retention error");
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "Error: forced creation error",
      creationError: "Error: forced creation error",
      inspectionError: "Error: forced inspection error",
      retentionError: "Error: forced retention error",
      releaseSettlement: "acquisition_recovery_unconfirmed",
      recoveryRequired: true
    });
  });

  it("reports unconfirmed same-token retention when the writer resolves without setting recovery", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        writeExclusive: async (_root, path, value) => {
          await writeFile(path, `${JSON.stringify(value)}\n`);
          throw new Error("forced same-token creation failure");
        },
        writeAtomic: async () => undefined
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_unconfirmed",
      recoveryRequired: true,
      retentionError: "repair control admission marker recovery flag was not confirmed"
    });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({ recoveryRequired: false });
  });

  it("reports unconfirmed same-token retention when the marker disappears", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        writeExclusive: async (_root, path, value) => {
          await writeFile(path, `${JSON.stringify(value)}\n`);
          throw new Error("forced same-token creation failure");
        },
        writeAtomic: async (_root, path) => { await unlink(path); }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_unconfirmed",
      recoveryRequired: true,
      retentionError: "repair control admission marker is missing after retention write"
    });
  });

  it("reports unconfirmed same-token retention when the marker becomes invalid", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        writeExclusive: async (_root, path, value) => {
          await writeFile(path, `${JSON.stringify(value)}\n`);
          throw new Error("forced same-token creation failure");
        },
        writeAtomic: async (_root, path) => { await writeFile(path, "{}\n"); }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_unconfirmed",
      recoveryRequired: true,
      retentionError: "record file contains invalid data"
    });
  });

  it("reports ownership loss when a same-token marker changes during retention", async () => {
    const fixture = await markerPath();
    const replacement = { ...(await marker("b".repeat(64))), recoveryRequired: true };
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        writeExclusive: async (_root, path, value) => {
          await writeFile(path, `${JSON.stringify(value)}\n`);
          throw new Error("forced same-token creation failure");
        },
        writeAtomic: async (_root, path) => {
          await writeFile(path, `${JSON.stringify(replacement)}\n`);
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_ownership_lost",
      durableMutation: "not_committed",
      releaseSettlement: "ownership_lost",
      recoveryRequired: true
    });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toEqual(replacement);
  });

  it("preserves ownership loss when the retention writer changes the marker before throwing", async () => {
    const fixture = await markerPath();
    const replacement = { ...(await marker("c".repeat(64))), recoveryRequired: false };
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        writeExclusive: async (_root, path, value) => {
          await writeFile(path, `${JSON.stringify(value)}\n`);
          throw new Error("forced same-token creation failure");
        },
        writeAtomic: async (_root, path) => {
          await writeFile(path, `${JSON.stringify(replacement)}\n`);
          throw new Error("forced retention write failure after ownership change");
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_ownership_lost",
      durableMutation: "not_committed",
      releaseSettlement: "ownership_lost",
      recoveryRequired: true,
      retentionError: expect.stringContaining("forced retention write failure after ownership change")
    });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toEqual(replacement);
  });

  it("returns busy only when failed creation leaves a proven active marker", async () => {
    const fixture = await markerPath();
    let mutated = false;
    let racedMarker: unknown;
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => { mutated = true; },
      io: {
        processStartIdentity: async () => "active-instance",
        writeExclusive: async (_root, path, value) => {
          racedMarker = {
            ...(value as object),
            acquisitionToken: "b".repeat(64),
            holderProcessStartIdentity: "active-instance"
          };
          await writeFile(path, `${JSON.stringify(racedMarker)}\n`);
          throw new Error("forced active-marker creation race");
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_busy",
      message: "Error: forced active-marker creation race",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    });
    expect(mutated).toBe(false);
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toEqual(racedMarker);
  });

  it("returns recovery required when failed creation leaves a validated recovery marker", async () => {
    const fixture = await markerPath();
    let mutated = false;
    let racedMarker: unknown;
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => { mutated = true; },
      io: {
        processStartIdentity: async () => "active-instance",
        writeExclusive: async (_root, path, value) => {
          racedMarker = {
            ...(value as object),
            acquisitionToken: "b".repeat(64),
            recoveryRequired: true
          };
          await writeFile(path, `${JSON.stringify(racedMarker)}\n`);
          throw new Error("forced recovery-marker creation race");
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_recovery_required",
      message: "Error: forced recovery-marker creation race",
      releaseSettlement: "existing_recovery_retained",
      recoveryRequired: true
    });
    expect(mutated).toBe(false);
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toEqual(racedMarker);
  });

  it("requires recovery when a different-token marker cannot prove liveness", async () => {
    const fixture = await markerPath();
    let inspections = 0;
    let racedMarker: unknown;
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        processStartIdentity: async () => {
          inspections += 1;
          if (inspections === 1) return "candidate-instance";
          throw new Error("forced residual process inspection failure");
        },
        writeExclusive: async (_root, path, value) => {
          racedMarker = { ...(value as object), acquisitionToken: "b".repeat(64) };
          await writeFile(path, `${JSON.stringify(racedMarker)}\n`);
          throw new Error("forced different-token creation failure");
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_recovery_required",
      durableMutation: "not_committed",
      releaseSettlement: "existing_recovery_retained",
      recoveryRequired: true,
      message: "Error: forced different-token creation failure",
      inspectionError: "Error: forced residual process inspection failure"
    });
    expect(result).not.toHaveProperty("retentionError");
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toEqual(racedMarker);
  });

  it("returns admission failed when failed creation leaves no marker", async () => {
    const fixture = await markerPath();
    let mutated = false;
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => { mutated = true; },
      io: { writeExclusive: async () => { throw new Error("forced marker-absent creation failure"); } }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "Error: forced marker-absent creation failure",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    });
    expect(mutated).toBe(false);
    await expect(readFile(fixture.path, "utf8")).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("preserves a genuine acquisition I/O failure without claiming contention", async () => {
    const fixture = await markerPath();
    const error = Object.assign(new Error("forced admission permission failure"), { code: "EACCES" });
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: { writeExclusive: async () => { throw error; } }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "Error: forced admission permission failure",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    });
  });

  it("returns admission failed when creation reinspection cannot classify the marker", async () => {
    const fixture = await markerPath();
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        writeExclusive: async (_root, path) => {
          await writeFile(path, "{}\n");
          throw new Error("forced creation failure with invalid marker");
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "Error: forced creation failure with invalid marker",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_unconfirmed",
      recoveryRequired: true,
      inspectionError: "record file contains invalid data"
    });
    expect(result).not.toHaveProperty("retentionError");
    expect(await readFile(fixture.path, "utf8")).toBe("{}\n");
  });

  it("requires recovery when creation leaves an unreadable marker", async () => {
    const fixture = await markerPath();
    await rm(fixture.path, { force: true });
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        writeExclusive: async (_root, path) => {
          await mkdir(path);
          throw new Error("forced creation failure with unreadable marker");
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "Error: forced creation failure with unreadable marker",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_unconfirmed",
      recoveryRequired: true,
      inspectionError: "record file is unreadable"
    });
    expect(result).not.toHaveProperty("retentionError");
  });

  it("returns admission failed when process inspection fails after marker creation", async () => {
    const fixture = await markerPath();
    let racedMarker: unknown;
    let processInspections = 0;
    const result = await withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => "never",
      io: {
        processStartIdentity: async () => {
          processInspections += 1;
          if (processInspections === 1) return "created-process-instance";
          throw new Error("forced process inspection failure");
        },
        writeExclusive: async (_root, path, value) => {
          racedMarker = value;
          await writeFile(path, `${JSON.stringify(value)}\n`);
          throw new Error("forced creation failure before process inspection");
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "Error: forced creation failure before process inspection",
      creationError: "Error: forced creation failure before process inspection",
      inspectionError: "Error: forced process inspection failure",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_retained",
      recoveryRequired: true
    });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({
      ...racedMarker as object,
      recoveryRequired: true
    });
  });

  it("classifies an exclusive creation race with exactly one holder", async () => {
    const fixture = await markerPath();
    let arrivals = 0;
    let openBarrier: (() => void) | undefined;
    const barrier = new Promise<void>((resolve) => { openBarrier = resolve; });
    let releaseHolder: (() => void) | undefined;
    const held = new Promise<void>((resolve) => { releaseHolder = resolve; });
    const writeExclusive = async (...args: Parameters<typeof writeContainedJsonFileExclusive>) => {
      arrivals += 1;
      if (arrivals === 2) openBarrier?.();
      await barrier;
      return writeContainedJsonFileExclusive(...args);
    };
    const operation = () => withRepairControlAdmission({
      runRoot: fixture.root,
      loopId,
      mutate: async () => { await held; return "holder"; },
      io: { writeExclusive, processStartIdentity: async () => "race-instance" }
    });
    const first = operation();
    const second = operation();
    const rejected = await Promise.race([first, second]);
    expect(rejected).toMatchObject({ status: "failed", reason: "repair_control_busy" });
    releaseHolder?.();
    const results = await Promise.all([first, second]);
    expect(results.filter((entry) => entry.status === "settled")).toHaveLength(1);
    expect(results.filter((entry) => entry.status === "failed" && entry.reason === "repair_control_busy")).toHaveLength(1);
  });
});
