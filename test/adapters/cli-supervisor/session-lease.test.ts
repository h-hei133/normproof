import { hostname } from "node:os";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  acquireSessionLease,
  bindSessionLeaseChildProcess,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function runRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "normproof-session-lease-"));
  roots.push(root);
  const runRoot = join(root, "run");
  await mkdir(runRoot, { recursive: true });
  return runRoot;
}

describe("supervisor session lease", () => {
  it("acquires one validated non-proof lease and rejects a live second owner", async () => {
    const root = await runRoot();
    const first = await acquireSessionLease({ runRoot: root, runId: "run_lease" });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;

    const stored = JSON.parse(await readFile(join(root, "session-lease.json"), "utf8"));
    expect(stored).toEqual({
      runId: "run_lease",
      sessionId: first.lease.record.sessionId,
      processId: process.pid,
      hostName: hostname(),
      startedAt: expect.any(String),
      leaseToken: first.lease.record.leaseToken,
      proofEvidence: false,
      proofTruth: false
    });
    expect(stored.childProcessId).toBeUndefined();

    const second = await acquireSessionLease({ runRoot: root, runId: "run_lease" });
    expect(second).toMatchObject({ status: "failed", reason: "run_in_use" });
  });

  it("fails closed for another host and recovers only an absent local process", async () => {
    const root = await runRoot();
    const first = await acquireSessionLease({ runRoot: root, runId: "run_lease" });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;

    await writeFile(
      first.lease.path,
      `${JSON.stringify({ ...first.lease.record, hostName: "another-host" }, null, 2)}\n`
    );
    const remote = await acquireSessionLease({ runRoot: root, runId: "run_lease" });
    expect(remote).toMatchObject({ status: "failed", reason: "run_in_use" });

    await writeFile(
      first.lease.path,
      `${JSON.stringify({
        ...first.lease.record,
        hostName: hostname(),
        processId: 2_147_483_647
      }, null, 2)}\n`
    );
    const recovered = await acquireSessionLease({ runRoot: root, runId: "run_lease" });
    expect(recovered.status).toBe("ok");
    if (recovered.status !== "ok") return;
    expect(recovered.lease.record.leaseToken).not.toBe(first.lease.record.leaseToken);
    expect(recovered.lease.record.processId).toBe(process.pid);
  });

  it("requires the matching token for idempotent release", async () => {
    const root = await runRoot();
    const acquired = await acquireSessionLease({ runRoot: root, runId: "run_lease" });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;

    const mismatched = await releaseSessionLease({
      runRoot: root,
      leaseToken: "0".repeat(64)
    });
    expect(mismatched.status).toBe("not_owner");
    expect(await readFile(acquired.lease.path, "utf8")).toContain(acquired.lease.record.leaseToken);

    expect(await releaseSessionLease(acquired.lease)).toEqual({ status: "released" });
    expect(await releaseSessionLease(acquired.lease)).toEqual({ status: "missing" });
  });

  it("binds a positive child process id only for the matching lease token", async () => {
    const root = await runRoot();
    const acquired = await acquireSessionLease({ runRoot: root, runId: "run_lease" });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;

    const rejected = await bindSessionLeaseChildProcess(
      { ...acquired.lease, leaseToken: "0".repeat(64) },
      process.pid
    );
    expect(rejected.status).toBe("not_owner");
    expect(JSON.parse(await readFile(acquired.lease.path, "utf8")).childProcessId).toBeUndefined();

    const bound = await bindSessionLeaseChildProcess(acquired.lease, process.pid);
    expect(bound.status).toBe("updated");
    expect(JSON.parse(await readFile(acquired.lease.path, "utf8"))).toMatchObject({
      leaseToken: acquired.lease.leaseToken,
      childProcessId: process.pid
    });
    await releaseSessionLease(acquired.lease);
  });

  it("requires both an abandoned owner and child to be definitely absent", async () => {
    const root = await runRoot();
    const acquired = await acquireSessionLease({ runRoot: root, runId: "run_lease" });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;

    await writeFile(
      acquired.lease.path,
      `${JSON.stringify({
        ...acquired.lease.record,
        processId: 2_147_483_647,
        childProcessId: process.pid
      }, null, 2)}\n`
    );
    expect(await acquireSessionLease({ runRoot: root, runId: "run_lease" })).toMatchObject({
      status: "failed",
      reason: "run_in_use"
    });

    await writeFile(
      acquired.lease.path,
      `${JSON.stringify({
        ...acquired.lease.record,
        processId: 2_147_483_647,
        childProcessId: 2_147_483_646
      }, null, 2)}\n`
    );
    const recovered = await acquireSessionLease({ runRoot: root, runId: "run_lease" });
    expect(recovered.status).toBe("ok");
    if (recovered.status === "ok") await releaseSessionLease(recovered.lease);
  });

  it("leaves no temporary lease name after success or rejected acquisition", async () => {
    const root = await runRoot();
    const acquired = await acquireSessionLease({ runRoot: root, runId: "run_lease" });
    expect(acquired.status).toBe("ok");
    expect((await readdir(root)).filter((name) => name.endsWith(".tmp"))).toEqual([]);

    expect(await acquireSessionLease({ runRoot: root, runId: "run_lease" })).toMatchObject({
      status: "failed",
      reason: "run_in_use"
    });
    expect((await readdir(root)).filter((name) => name.endsWith(".tmp"))).toEqual([]);
    if (acquired.status === "ok") await releaseSessionLease(acquired.lease);
  });
});
