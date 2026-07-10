import { hostname } from "node:os";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  acquireSessionLease,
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
});
