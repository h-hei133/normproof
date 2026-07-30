import { hostname } from "node:os";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  acquireSessionLease,
  bindSessionLeaseChildProcess,
  confirmLiveSessionOwnership,
  inspectProcessPresence,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";

const roots: string[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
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
  it("distinguishes process absence from identity inspection failure", () => {
    vi.spyOn(process, "kill").mockImplementationOnce(() => {
      throw Object.assign(new Error("not permitted"), { code: "EPERM" });
    });
    expect(inspectProcessPresence(1234)).toEqual({ status: "inspection_failed" });

    vi.mocked(process.kill).mockImplementationOnce(() => {
      throw Object.assign(new Error("missing"), { code: "ESRCH" });
    });
    expect(inspectProcessPresence(1234)).toEqual({ status: "absent" });

    vi.mocked(process.kill).mockImplementationOnce(() => true);
    expect(inspectProcessPresence(1234)).toEqual({ status: "present" });
  });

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

  it("binds and validates a controlled process group with the child identity", async () => {
    const root = await runRoot();
    const acquired = await acquireSessionLease({ runRoot: root, runId: "run_terminal_lease" });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;

    expect(await bindSessionLeaseChildProcess(acquired.lease, 4101, 4101)).toMatchObject({
      status: "updated"
    });
    expect(JSON.parse(await readFile(acquired.lease.path, "utf8"))).toMatchObject({
      childProcessMayExist: true,
      childProcessId: 4101,
      controlledProcessGroupId: 4101
    });
  });

  it("does not recover an abandoned lease while its controlled process group may remain", async () => {
    const root = await runRoot();
    const acquired = await acquireSessionLease({ runRoot: root, runId: "run_terminal_recovery" });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    await writeFile(
      acquired.lease.path,
      `${JSON.stringify({
        ...acquired.lease.record,
        processId: 2_147_483_647,
        childProcessMayExist: true,
        childProcessId: 2_147_483_646,
        controlledProcessGroupId: 4102
      }, null, 2)}\n`
    );
    vi.spyOn(process, "kill").mockImplementation((processId) => {
      if (processId === -4102) return true;
      throw Object.assign(new Error("missing"), { code: "ESRCH" });
    });

    expect(await acquireSessionLease({ runRoot: root, runId: "run_terminal_recovery" }))
      .toMatchObject({ status: "failed", reason: "run_in_use" });
    expect(process.kill).toHaveBeenCalledWith(-4102, 0);
  });

  it("does not recover an abandoned lease while its controlled Linux session remains", async () => {
    const root = await runRoot();
    const acquired = await acquireSessionLease({ runRoot: root, runId: "run_terminal_session" });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
      detached: true,
      stdio: "ignore"
    });
    await new Promise<void>((resolve, reject) => {
      child.once("spawn", resolve);
      child.once("error", reject);
    });
    const controlledSessionId = child.pid;
    expect(controlledSessionId).toBeTypeOf("number");

    try {
      await writeFile(
        acquired.lease.path,
        `${JSON.stringify({
          ...acquired.lease.record,
          processId: 2_147_483_647,
          childProcessMayExist: true,
          childProcessId: 2_147_483_646,
          controlledProcessGroupId: 2_147_483_645,
          controlledSessionId
        }, null, 2)}\n`
      );

      expect(await acquireSessionLease({ runRoot: root, runId: "run_terminal_session" }))
        .toMatchObject({ status: "failed", reason: "run_in_use" });
    } finally {
      try { process.kill(-controlledSessionId!, "SIGKILL"); } catch { /* already absent */ }
    }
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

  it("confirms matching live ownership without writing the lease", async () => {
    const root = await runRoot();
    const acquired = await acquireSessionLease({ runRoot: root, runId: "run_live_own" });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    const bound = await bindSessionLeaseChildProcess(acquired.lease, process.pid);
    expect(bound.status).toBe("updated");
    const before = await readFile(acquired.lease.path, "utf8");

    const confirmed = await confirmLiveSessionOwnership({
      runRoot: root,
      expected: {
        leaseToken: acquired.lease.record.leaseToken,
        runId: "run_live_own",
        sessionId: acquired.lease.record.sessionId,
        childProcessId: process.pid
      }
    });
    expect(confirmed.status).toBe("ok");
    expect(await readFile(acquired.lease.path, "utf8")).toBe(before);
    await releaseSessionLease(acquired.lease);
  });

  it("rejects missing, replaced, mismatched, and unbound ownership without writes", async () => {
    const root = await runRoot();
    const acquired = await acquireSessionLease({ runRoot: root, runId: "run_live_reject" });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    const expectedBase = {
      leaseToken: acquired.lease.record.leaseToken,
      runId: "run_live_reject",
      sessionId: acquired.lease.record.sessionId,
      childProcessId: process.pid
    };

    expect(await confirmLiveSessionOwnership({
      runRoot: root,
      expected: expectedBase
    })).toMatchObject({ status: "failed", reason: "child_unbound" });

    const bound = await bindSessionLeaseChildProcess(acquired.lease, process.pid);
    expect(bound.status).toBe("updated");
    const before = await readFile(acquired.lease.path, "utf8");

    expect(await confirmLiveSessionOwnership({
      runRoot: root,
      expected: { ...expectedBase, leaseToken: "0".repeat(64) }
    })).toMatchObject({ status: "failed", reason: "lease_token_mismatch" });

    expect(await confirmLiveSessionOwnership({
      runRoot: root,
      expected: { ...expectedBase, runId: "run_other" }
    })).toMatchObject({ status: "failed", reason: "run_id_mismatch" });

    expect(await confirmLiveSessionOwnership({
      runRoot: root,
      expected: { ...expectedBase, sessionId: "session_other" }
    })).toMatchObject({ status: "failed", reason: "session_id_mismatch" });

    expect(await confirmLiveSessionOwnership({
      runRoot: root,
      expected: { ...expectedBase, childProcessId: process.pid + 1 }
    })).toMatchObject({ status: "failed", reason: "child_process_id_mismatch" });

    expect(await readFile(acquired.lease.path, "utf8")).toBe(before);

    await writeFile(
      acquired.lease.path,
      `${JSON.stringify({ ...JSON.parse(before), hostName: "another-host" }, null, 2)}\n`
    );
    expect(await confirmLiveSessionOwnership({
      runRoot: root,
      expected: expectedBase
    })).toMatchObject({ status: "failed", reason: "host_mismatch" });
    // Host mismatch is read-only: no lease rewrite beyond the intentional test mutation above.
    expect(JSON.parse(await readFile(acquired.lease.path, "utf8")).hostName).toBe("another-host");

    await writeFile(acquired.lease.path, before);
    await releaseSessionLease(acquired.lease);
    expect(await confirmLiveSessionOwnership({
      runRoot: root,
      expected: expectedBase
    })).toMatchObject({ status: "failed", reason: "lease_missing" });
  });
});
