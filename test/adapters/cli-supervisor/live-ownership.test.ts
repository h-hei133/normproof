import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  confirmChildBoundOwnership,
  confirmControlOwnership,
  confirmSessionOwnership
} from "../../../src/adapters/cli-supervisor/session-lifecycle/live-ownership.js";
import {
  acquireSessionLease,
  bindSessionLeaseChildProcess,
  confirmSessionLeaseOwnership,
  markSessionLeaseChildProcessPossible,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import {
  operationClass,
  parseSupervisorOperation
} from "../../../src/adapters/cli-supervisor/command/command-model.js";
import type { ControlInputClass } from "../../../src/adapters/cli-supervisor/input-classifier.js";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function access(...args: string[]) {
  const control: ControlInputClass = { kind: "control", command: "/np", args, raw: ["/np", ...args].join(" ") };
  const parsed = parseSupervisorOperation(control);
  if (parsed.status !== "ok") throw new Error("expected supported command");
  return operationClass(parsed.operation);
}

describe("production ownership for run-mutating controls", () => {
  it("classifies repair control, intake, and reconcile as run mutations", () => {
    for (const command of ["start", "next", "approve", "stop", "execute", "run"]) {
      expect(access(command)).toBe("run_mutating");
    }
    expect(access("intake", "repair", "delivery_x", "result.json")).toBe("run_mutating");
    expect(access("reconcile", "repair", "result_record_x")).toBe("run_mutating");
    expect(access("observe", "final")).toBe("run_mutating");
    expect(access("checkpoint")).toBe("run_mutating");
    expect(access("status")).toBe("read_only");
    expect(access("exit")).toBe("session_exit");
  });

  it("rejects missing ownership before any mutation without the test-only bypass", async () => {
    const denied = await confirmControlOwnership({
      runRoot: "/tmp/normproof-ownership-guard",
      ownership: undefined
    });
    expect(denied).toMatchObject({
      status: "failed",
      failure: { reason: "ownership_missing" }
    });

    const testOnly = await confirmControlOwnership({
      runRoot: "/tmp/normproof-ownership-guard",
      ownership: undefined,
      allowMissingOwnershipForTests: true
    });
    expect(testOnly).toMatchObject({ status: "ok" });
  });

  it("session ownership succeeds without child identity; child-bound rejects unbound child", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-session-own-"));
    roots.push(runRoot);
    const acquired = await acquireSessionLease({ runRoot, runId: "run_session_own" });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;

    const ownership = {
      runId: "run_session_own",
      sessionId: acquired.lease.record.sessionId,
      leaseToken: acquired.lease.record.leaseToken
    };

    const sessionOk = await confirmSessionOwnership({ runRoot, ownership });
    expect(sessionOk).toMatchObject({ status: "ok" });

    const leaseSession = await confirmSessionLeaseOwnership({
      runRoot,
      expected: {
        leaseToken: ownership.leaseToken,
        runId: ownership.runId,
        sessionId: ownership.sessionId
      }
    });
    expect(leaseSession.status).toBe("ok");
    if (leaseSession.status === "ok") {
      expect(leaseSession.record.childProcessMayExist).not.toBe(true);
    }

    const childDenied = await confirmChildBoundOwnership({
      runRoot,
      ownership: { ...ownership, childProcessId: 12345 }
    });
    expect(childDenied).toMatchObject({
      status: "failed",
      failure: { reason: "child_unbound" }
    });

    await markSessionLeaseChildProcessPossible(acquired.lease);
    const stillDenied = await confirmChildBoundOwnership({
      runRoot,
      ownership: { ...ownership, childProcessId: 12345 }
    });
    // Possible but unbound id still fails until bind.
    expect(stillDenied.status).toBe("failed");

    await bindSessionLeaseChildProcess(acquired.lease, process.pid);
    const childOk = await confirmChildBoundOwnership({
      runRoot,
      ownership: { ...ownership, childProcessId: process.pid }
    });
    expect(childOk).toMatchObject({ status: "ok" });

    await releaseSessionLease(acquired.lease);
  });
});
