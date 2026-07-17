import { afterEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { refreshDurableProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-refresh.js";
import { finalizeRunMutation } from "../../../src/adapters/cli-supervisor/session-lifecycle/mutation-finalizer.js";
import {
  createSession,
  markAttached,
  markDurableStateInvalid
} from "../../../src/adapters/cli-supervisor/session.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function invalidSession() {
  const runRoot = await mkdtemp(join(tmpdir(), "np-durable-refresh-"));
  roots.push(runRoot);
  await mkdir(join(runRoot, "gate"));
  await writeFile(join(runRoot, "gate", "unexpected.txt"), "invalid layout\n", "utf8");
  return markAttached(createSession({
    sessionId: "session_durable_refresh",
    runId: "run_durable_refresh",
    runRoot,
    agentCommand: ["node", "agent.js"]
  }));
}

describe("durable projection refresh", () => {
  it("reports read-only refresh failure without applying mutation safety state", async () => {
    const session = await invalidSession();
    const refreshed = await refreshDurableProjection(session, {
      projectFailureReadiness: true
    });

    expect(refreshed).toMatchObject({
      status: "failed",
      reason: "gate_meta_invalid"
    });
    expect(session.durableStateValid).toBe(true);
    expect(session.mutationsBlocked).toBe(false);
    expect(session.proofArtifactsWritten).toBe(false);
  });

  it("lets the mutation finalizer apply fail-closed state and one safe message", async () => {
    const session = await invalidSession();
    const finalized = await finalizeRunMutation({
      session,
      applyLocal: null,
      operationMessage: "operation failed",
      operationOutcome: "failed",
      durableFailureMessage: "safe durable refresh failed",
      projectFailureReadiness: true
    });

    expect(finalized.messages[0]).toContain("operationOutcome=failed");
    expect(finalized.messages[0]).toContain("durableStateInvalidMessage=safe durable refresh failed");
    expect(finalized.messages[0]).toContain("proofArtifactsWritten=false");
    expect(finalized.session).toMatchObject({
      durableStateValid: false,
      mutationsBlocked: true,
      proofArtifactsWritten: false,
      repairControlReadiness: {
        readinessKind: "failed",
        nextControlKind: "none",
        reason: "gate_meta_invalid"
      }
    });
  });

  it("does not clear an existing durable failure when no run root can be refreshed", async () => {
    const session = markDurableStateInvalid(
      markAttached(createSession({
        sessionId: "session_refresh_unavailable",
        runId: "run_refresh_unavailable",
        agentCommand: ["node", "agent.js"]
      })),
      "durable_refresh_unavailable"
    );

    const finalized = await finalizeRunMutation({
      session,
      applyLocal: null,
      operationMessage: "operation failed",
      operationOutcome: "failed"
    });

    expect(finalized.session).toMatchObject({
      durableStateValid: false,
      durableStateInvalidReason: "durable_refresh_unavailable",
      mutationsBlocked: true,
      proofArtifactsWritten: false
    });
  });
});
