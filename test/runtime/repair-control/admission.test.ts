import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { withRepairControlAdmission } from "../../../src/runtime/repair-control/admission.js";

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

function marker(token = "a".repeat(64)) {
  return {
    loopId,
    acquisitionToken: token,
    holderProcessId: process.pid,
    acquiredAt: "2026-07-13T00:00:00.000Z",
    operational: true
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
    const busy = await markerPath();
    await writeFile(busy.path, `${JSON.stringify(marker())}\n`);
    expect(await withRepairControlAdmission({ runRoot: busy.root, loopId, mutate: async () => "never" }))
      .toMatchObject({ status: "failed", reason: "repair_control_busy" });

    const malformed = await markerPath();
    await writeFile(malformed.path, "{}\n");
    expect(await withRepairControlAdmission({ runRoot: malformed.root, loopId, mutate: async () => "never" }))
      .toMatchObject({ status: "failed", reason: "repair_control_recovery_required" });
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
        await writeFile(fixture.path, `${JSON.stringify(marker("b".repeat(64)))}\n`);
        return "committed";
      }
    });
    expect(result).toMatchObject({ status: "ownership_lost", value: "committed", releaseSettlement: "ownership_lost" });
    expect(JSON.parse(await readFile(fixture.path, "utf8"))).toMatchObject({ acquisitionToken: "b".repeat(64) });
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
    expect(second).toMatchObject({ status: "failed", reason: "repair_control_busy" });
    expect(await first).toMatchObject({ status: "settled", value: "first" });
  });
});
