import { describe, expect, it, vi } from "vitest";
import { observeFinalCandidate } from "../../../src/runtime/final-candidate-observation/index.js";
import { executeSupervisorAdmission } from "../../../src/adapters/cli-supervisor/supervisor-admission/execution.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import { createFinalObservationFixture } from "../../runtime/final-candidate-observation/fixture.js";
import { loadSupervisorAdmissionRecords } from "../../../src/runtime/supervisor-evidence-admission/store.js";
import { storeSupervisorAdmissionRecord } from "../../../src/runtime/supervisor-evidence-admission/store.js";
import * as admissionStore from "../../../src/runtime/supervisor-evidence-admission/store.js";
import {
  replaySupervisorAdmission,
  type SupervisorAdmissionSource
} from "../../../src/runtime/supervisor-evidence-admission/index.js";
import { buildDurableProcessProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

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
    const projectedSource: { value: SupervisorAdmissionSource | null } = { value: null };
    const before = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      workspaceRoot: fixture.workspace,
      runId,
      durableStateRestored: true,
      activeRunBinding: session.activeRunBinding!,
      profileResourceRoot: session.profileResourceRoot!,
      onCanonicalAdmissionSource: (source) => { projectedSource.value = source; }
    });
    expect(before).toMatchObject({
      status: "ok",
      projection: {
        supervisorAdmissionPresent: false,
        supervisorAdmissionAttemptId: null,
        proofArtifactsWritten: false
      }
    });
    if (projectedSource.value === null) throw new Error("expected canonical admission source");
    const targetPlan = projectedSource.value.evidenceTargetPlan;
    expect(targetPlan.requiredEvidenceTargets).toEqual(expect.arrayContaining([
      { evidenceId: "verification_command", requiredAuthority: "A0" },
      { evidenceId: "verification_exit_code", requiredAuthority: "A0" },
      { evidenceId: "verification_output", requiredAuthority: "A0" }
    ]));
    expect(targetPlan.requiredEvidenceTargets.map(({ evidenceId }) => evidenceId)).not.toEqual(
      expect.arrayContaining(targetPlan.requiredFinalCommandIds)
    );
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
    const loaded = await loadSupervisorAdmissionRecords(
      fixture.input.runRoot,
      runId,
      projectedSource.value
    );
    expect(loaded.status).toBe("ok");
    if (loaded.status === "ok") {
      expect(loaded.records[0]!.eligibility.reasonIds).toEqual([]);
      expect(loaded.records[0]!.result).toMatchObject({
        decision: "admitted",
        rejectedEvidenceItems: []
      });
      const admittedPaths = Object.fromEntries(
        loaded.records[0]!.result.admittedEvidencePointers.map((pointer) => [
          pointer.targetEvidenceId,
          pointer.normalizedPath
        ])
      );
      expect(admittedPaths).toMatchObject({
        verification_command: null,
        verification_exit_code: null,
        verification_output: null
      });
    }
    const second = await executeSupervisorAdmission({ session, ownership });
    const restored = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      workspaceRoot: fixture.workspace,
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

  it("does not use a checkpoint revision when admission history lacks a current workspace observation", async () => {
    const runId = "run_supervisor_admission_requires_workspace";
    const fixture = await createFinalObservationFixture(runId);
    expect(await observeFinalCandidate(fixture.input)).toMatchObject({ status: "stored" });
    const session = createSession({
      sessionId: "session_supervisor_admission_requires_workspace",
      runId,
      agentCommand: ["agent"],
      workspaceRoot: fixture.workspace,
      runRoot: fixture.input.runRoot,
      activeRunBinding: createActiveRunBinding({
        runId,
        manifestHash: fixture.input.manifestHash,
        normContext: fixture.input.expectedNormContext
      }),
      profileResourceRoot: fixture.input.profileResourceRoot
    });
    const ownership = {
      runId,
      sessionId: session.sessionId,
      leaseToken: "d".repeat(64),
      childProcessId: process.pid
    };
    expect(await executeSupervisorAdmission({ session, ownership })).toMatchObject({ status: "stored" });
    expect(await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId,
      durableStateRestored: true,
      activeRunBinding: session.activeRunBinding!,
      profileResourceRoot: session.profileResourceRoot!
    })).toMatchObject({
      status: "failed",
      reason: "supervisor_admission_workspace_unavailable"
    });
  }, 45_000);

  it("requires a workspace observation when canonical admission source construction is requested", async () => {
    const runId = "run_supervisor_admission_source_workspace";
    const fixture = await createFinalObservationFixture(runId);
    expect(await observeFinalCandidate(fixture.input)).toMatchObject({ status: "stored" });
    const activeRunBinding = createActiveRunBinding({
      runId,
      manifestHash: fixture.input.manifestHash,
      normContext: fixture.input.expectedNormContext
    });
    expect(await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId,
      durableStateRestored: true,
      activeRunBinding,
      profileResourceRoot: fixture.input.profileResourceRoot,
      onCanonicalAdmissionSource: () => undefined
    })).toMatchObject({
      status: "failed",
      reason: "supervisor_admission_workspace_unavailable"
    });
  }, 45_000);

  it("keeps an old projection valid without history or canonical admission source construction", async () => {
    const runId = "run_supervisor_admission_legacy_projection";
    const fixture = await createFinalObservationFixture(runId);
    expect(await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId,
      durableStateRestored: true,
      activeRunBinding: createActiveRunBinding({
        runId,
        manifestHash: fixture.input.manifestHash,
        normContext: fixture.input.expectedNormContext
      }),
      profileResourceRoot: fixture.input.profileResourceRoot
    })).toMatchObject({ status: "ok" });
  }, 45_000);

  it("reports unknown publication as a possible durable mutation", async () => {
    const runId = "run_supervisor_admission_unknown_mutation";
    const fixture = await createFinalObservationFixture(runId);
    const session = createSession({
      sessionId: "session_supervisor_admission_unknown_mutation",
      runId,
      agentCommand: ["agent"],
      workspaceRoot: fixture.workspace,
      runRoot: fixture.input.runRoot,
      activeRunBinding: createActiveRunBinding({
        runId,
        manifestHash: fixture.input.manifestHash,
        normContext: fixture.input.expectedNormContext
      }),
      profileResourceRoot: fixture.input.profileResourceRoot
    });
    const stored = vi.spyOn(admissionStore, "storeSupervisorAdmissionRecord").mockResolvedValue({
      status: "failed",
      reason: "supervisor_admission_write_unknown",
      message: "publication outcome is unknown"
    });
    try {
      expect(await executeSupervisorAdmission({
        session,
        ownership: {
          runId,
          sessionId: session.sessionId,
          leaseToken: "e".repeat(64),
          childProcessId: process.pid
        }
      })).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_write_unknown",
        mutationPerformed: true
      });
    } finally {
      stored.mockRestore();
    }
  }, 45_000);

  it("requires exact current ownership before canonical admission work", async () => {
    const session = createSession({ agentCommand: ["agent"] });
    expect(await executeSupervisorAdmission({ session, ownership: null })).toMatchObject({
      status: "failed",
      reason: "supervisor_admission_not_configured",
      mutationPerformed: false
    });
  });

  it("prevents admission when the current workspace no longer matches the final observation", async () => {
    const runId = "run_supervisor_admission_changed";
    const fixture = await createFinalObservationFixture(runId);
    expect(await observeFinalCandidate(fixture.input)).toMatchObject({ status: "stored" });
    const normContext = fixture.input.expectedNormContext;
    const session = createSession({
      sessionId: "session_supervisor_admission_changed",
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
    await writeFile(join(fixture.workspace, "changed-after-observation.txt"), "changed\n");
    expect(await executeSupervisorAdmission({
      session,
      ownership: {
        runId,
        sessionId: session.sessionId,
        leaseToken: "b".repeat(64),
        childProcessId: process.pid
      }
    })).toMatchObject({
      status: "failed",
      reason: "supervisor_admission_workspace_changed",
      mutationPerformed: false
    });
    expect(await loadSupervisorAdmissionRecords(fixture.input.runRoot, runId)).toEqual({
      status: "ok",
      records: []
    });
  }, 45_000);

  it("preserves an old ineligible attempt when the same run later becomes eligible", async () => {
    const runId = "run_supervisor_admission_history";
    const fixture = await createFinalObservationFixture(runId);
    const normContext = fixture.input.expectedNormContext;
    const session = createSession({
      sessionId: "session_supervisor_admission_history",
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
    const sourceHolder: { value: SupervisorAdmissionSource | null } = { value: null };
    expect(await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      workspaceRoot: fixture.workspace,
      runId,
      durableStateRestored: false,
      activeRunBinding: session.activeRunBinding!,
      profileResourceRoot: session.profileResourceRoot!,
      onCanonicalAdmissionSource: (source) => { sourceHolder.value = source; }
    })).toMatchObject({ status: "ok" });
    if (sourceHolder.value === null) throw new Error("expected ineligible source");
    const historical = replaySupervisorAdmission(sourceHolder.value);
    expect(historical.eligibility.eligible).toBe(false);
    expect(await storeSupervisorAdmissionRecord({
      runRoot: fixture.input.runRoot,
      source: historical.source,
      eligibility: historical.eligibility,
      attempt: historical.attempt,
      result: historical.result,
      audit: historical.audit,
      binding: historical.binding
    })).toMatchObject({ status: "ok" });

    expect(await observeFinalCandidate(fixture.input)).toMatchObject({ status: "stored" });
    const admitted = await executeSupervisorAdmission({
      session,
      ownership: {
        runId,
        sessionId: session.sessionId,
        leaseToken: "c".repeat(64),
        childProcessId: process.pid
      }
    });
    expect(admitted).toMatchObject({ status: "stored", eligibility: "eligible" });
    const records = await loadSupervisorAdmissionRecords(
      fixture.input.runRoot,
      runId,
      sourceHolder.value
    );
    expect(records.status).toBe("ok");
    if (records.status === "ok") {
      expect(records.records).toHaveLength(2);
      expect(records.records.map((record) => record.eligibility.eligible).sort()).toEqual([false, true]);
    }
  }, 45_000);
});
