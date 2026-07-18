import { describe, expect, it } from "vitest";
import { observeFinalCandidate } from "../../../src/runtime/final-candidate-observation/index.js";
import { executeSupervisorAdmission } from "../../../src/adapters/cli-supervisor/supervisor-admission/execution.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import { createFinalObservationFixture } from "../../runtime/final-candidate-observation/fixture.js";
import { loadSupervisorAdmissionRecords } from "../../../src/runtime/supervisor-evidence-admission/store.js";
import { buildDurableProcessProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";

describe("Supervisor admission control", () => {
  it("stores and reuses one eligible audited admission from the canonical final state", async () => {
    const runId = "run_supervisor_admission";
    const fixture = await createFinalObservationFixture(runId);
    const observed = await observeFinalCandidate(fixture.input);
    expect(observed.status).toBe("stored");

    const normContext = fixture.input.expectedNormContext;
    const session = createSession({
      sessionId: "session_supervisor_admission",
      runId,
      agentCommand: ["agent"],
      workspaceRoot: fixture.workspace,
      runRoot: fixture.input.runRoot,
      activeRunBinding: createActiveRunBinding({
        runId,
        manifestHash: fixture.input.manifestHash,
        normContext
      }),
      profileResourceRoot: fixture.input.profileResourceRoot
    });
    const ownership = {
      runId,
      sessionId: session.sessionId,
      leaseToken: "a".repeat(64),
      childProcessId: process.pid
    };
    const before = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId,
      durableStateRestored: true,
      activeRunBinding: session.activeRunBinding!,
      profileResourceRoot: session.profileResourceRoot!
    });
    expect(before).toMatchObject({
      status: "ok",
      projection: {
        supervisorAdmissionPresent: false,
        supervisorAdmissionAttemptId: null,
        proofArtifactsWritten: false
      }
    });
    expect(await executeSupervisorAdmission({ session, ownership: null })).toMatchObject({
      status: "blocked",
      reason: "ownership_missing",
      mutationPerformed: false
    });
    expect(await executeSupervisorAdmission({
      session,
      ownership: { ...ownership, sessionId: "session_other" }
    })).toMatchObject({
      status: "blocked",
      reason: "ownership_mismatch",
      mutationPerformed: false
    });
    const first = await executeSupervisorAdmission({ session, ownership });
    const loaded = await loadSupervisorAdmissionRecords(fixture.input.runRoot, runId);
    expect(loaded.status).toBe("ok");
    if (loaded.status === "ok") expect(loaded.records[0]!.eligibility.reasonIds).toEqual([]);
    const second = await executeSupervisorAdmission({ session, ownership });
    const restored = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId,
      durableStateRestored: true,
      activeRunBinding: session.activeRunBinding!,
      profileResourceRoot: session.profileResourceRoot!
    });

    expect(first).toMatchObject({
      status: "stored",
      eligibility: "eligible",
      decision: "admitted",
      auditStatus: "passed",
      mutationPerformed: true,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
    expect(first.admittedCount).toBeGreaterThan(0);
    expect(second).toMatchObject({
      status: "reused",
      attemptId: first.attemptId,
      mutationPerformed: false
    });
    expect(restored).toMatchObject({
      status: "ok",
      projection: {
        supervisorAdmissionPresent: true,
        supervisorAdmissionAttemptId: first.attemptId,
        supervisorAdmissionEligibility: "eligible",
        supervisorAdmissionDecision: "admitted",
        supervisorAdmissionAuditStatus: "passed",
        proofArtifactsWritten: false
      }
    });
  }, 45_000);

  it("requires exact current ownership before canonical admission work", async () => {
    const session = createSession({ agentCommand: ["agent"] });
    expect(await executeSupervisorAdmission({ session, ownership: null })).toMatchObject({
      status: "failed",
      reason: "supervisor_admission_not_configured",
      mutationPerformed: false
    });
  });
});
