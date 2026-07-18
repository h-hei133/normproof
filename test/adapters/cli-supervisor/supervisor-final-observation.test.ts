import { existsSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { executeControlAction } from "../../../src/adapters/cli-supervisor/control-actions.js";
import { handleControlCommand } from "../../../src/adapters/cli-supervisor/command-handler.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import { createFinalObservationFixture } from "../../runtime/final-candidate-observation/fixture.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("typed Supervisor final observation", () => {
  it("delegates the exact operation and finalizes one safe durable projection", async () => {
    const fixture = await createFinalObservationFixture("run_supervisor_final_observation");
    roots.push(fixture.workspace);
    const session = createSession({
      runId: fixture.input.runId,
      agentCommand: [process.execPath, "-e", "process.exit(0)"],
      workspaceRoot: fixture.input.workspaceRoot,
      runRoot: fixture.input.runRoot,
      activeRunBinding: createActiveRunBinding({
        runId: fixture.input.runId,
        manifestHash: fixture.input.manifestHash,
        normContext: fixture.input.expectedNormContext
      }),
      profileResourceRoot: fixture.input.profileResourceRoot
    });
    const action = await executeControlAction(session, { kind: "observe_final" }, {
      workspaceRoot: fixture.input.workspaceRoot,
      runRoot: fixture.input.runRoot,
      manifestPath: fixture.manifestPath,
      taskManifestHash: fixture.input.manifestHash,
      runNormContext: fixture.input.expectedNormContext,
      profileResourceRoot: fixture.input.profileResourceRoot,
      pathPolicy: fixture.input.pathPolicy,
      verification: {
        allowlist: fixture.input.allowlist,
        requiredEvidenceIds: fixture.input.expectedNormContext.verificationPlan.requiredFinalCommandIds
      }
    } as Parameters<typeof executeControlAction>[2] & {
      manifestPath: string;
      runNormContext: typeof fixture.input.expectedNormContext;
    });
    expect(action).toMatchObject({
      operation: "observe_final",
      output: "completed",
      result: { operation: "final_candidate_observation", status: "stored" }
    });
    if (action.operation !== "observe_final" || action.output !== "completed") return;
    const handled = await handleControlCommand(session, action);
    expect(handled).toMatchObject({
      forwardToAgent: false,
      shouldStopInput: false,
      session: {
        currentFinalObservationId: action.result.status === "stored"
          ? action.result.observation.observationId
          : null,
        currentFinalVerificationEligibility: "eligible",
        durableStateValid: true,
        proofArtifactsWritten: false
      }
    });
    expect(handled.messages).toHaveLength(1);
    expect(handled.messages[0]).toContain("normproof final candidate observation stored");
    expect(handled.messages[0]).toContain("proofEvidence=false");
    expect(handled.messages[0]).toContain("admissionAllowed=false");
    expect(handled.messages[0]).not.toContain("work completed");
    expect(handled.messages[0]).not.toContain("fresh");
    const status = await handleControlCommand(handled.session, {
      operation: "status",
      output: "completed"
    });
    expect(status.messages[0]).toContain(
      `currentFinalObservationId=${handled.session.currentFinalObservationId}`
    );
    expect(status.messages[0]).toContain("currentFinalVerificationEligibility=eligible");
    expect(status.messages[0]).not.toContain("currentFinalObservationEligibility=");
    expect(handled.messages[0]).toContain("finalVerificationEligibility=eligible");
  }, 30_000);

  it("rejects a missing mismatched result without refreshing durable state", async () => {
    const session = createSession({ agentCommand: ["agent"] });
    const handled = await handleControlCommand(session, {
      operation: "observe_final",
      output: "missing"
    } as Parameters<typeof handleControlCommand>[1]);
    expect(handled.messages).toEqual([
      "error: final candidate observation did not return a result"
    ]);
    expect(handled.session.checkpointCount).toBe(0);
  });

  it("fails before mutation when current manifest bytes differ", async () => {
    const fixture = await createFinalObservationFixture("run_supervisor_manifest_changed");
    roots.push(fixture.workspace);
    await writeFile(fixture.manifestPath, `${await readFile(fixture.manifestPath, "utf8")} `);
    const session = createSession({
      runId: fixture.input.runId,
      agentCommand: ["agent"],
      workspaceRoot: fixture.input.workspaceRoot,
      runRoot: fixture.input.runRoot,
      activeRunBinding: createActiveRunBinding({
        runId: fixture.input.runId,
        manifestHash: fixture.input.manifestHash,
        normContext: fixture.input.expectedNormContext
      }),
      profileResourceRoot: fixture.input.profileResourceRoot
    });
    const action = await executeControlAction(session, { kind: "observe_final" }, {
      manifestPath: fixture.manifestPath,
      taskManifestHash: fixture.input.manifestHash,
      runNormContext: fixture.input.expectedNormContext,
      profileResourceRoot: fixture.input.profileResourceRoot,
      verification: {
        allowlist: fixture.input.allowlist,
        requiredEvidenceIds: fixture.input.expectedNormContext.verificationPlan.requiredFinalCommandIds
      },
      pathPolicy: fixture.input.pathPolicy
    });
    expect(action).toMatchObject({
      operation: "observe_final",
      output: "completed",
      result: { status: "failed", reason: "manifest_changed", mutationPerformed: false }
    });
    expect(existsSync(join(fixture.input.runRoot, "final-candidate-observations"))).toBe(false);
  }, 20_000);

  it("keeps safe operation output and invalidates durable state when finalization detects tampering", async () => {
    const fixture = await createFinalObservationFixture("run_supervisor_final_tampered");
    roots.push(fixture.workspace);
    const session = createSession({
      runId: fixture.input.runId,
      agentCommand: ["agent"],
      workspaceRoot: fixture.input.workspaceRoot,
      runRoot: fixture.input.runRoot,
      activeRunBinding: createActiveRunBinding({
        runId: fixture.input.runId,
        manifestHash: fixture.input.manifestHash,
        normContext: fixture.input.expectedNormContext
      }),
      profileResourceRoot: fixture.input.profileResourceRoot
    });
    const action = await executeControlAction(session, { kind: "observe_final" }, {
      workspaceRoot: fixture.input.workspaceRoot,
      runRoot: fixture.input.runRoot,
      manifestPath: fixture.manifestPath,
      taskManifestHash: fixture.input.manifestHash,
      runNormContext: fixture.input.expectedNormContext,
      profileResourceRoot: fixture.input.profileResourceRoot,
      pathPolicy: fixture.input.pathPolicy,
      verification: {
        allowlist: fixture.input.allowlist,
        requiredEvidenceIds: fixture.input.expectedNormContext.verificationPlan.requiredFinalCommandIds
      }
    });
    expect(action).toMatchObject({ operation: "observe_final", output: "completed", result: { status: "stored" } });
    if (action.operation !== "observe_final" || action.output !== "completed" || action.result.status !== "stored") return;
    const path = join(
      fixture.input.runRoot,
      "final-candidate-observations",
      `${action.result.observation.candidateIdentity}.json`
    );
    const record = JSON.parse(await readFile(path, "utf8"));
    record.finalGateId = "gate_tampered";
    await writeFile(path, `${JSON.stringify(record)}\n`);

    const handled = await handleControlCommand(session, action);
    expect(handled.session).toMatchObject({
      durableStateValid: false,
      mutationsBlocked: true,
      proofArtifactsWritten: false
    });
    expect(handled.messages[0]).toContain("normproof final candidate observation stored");
    expect(handled.messages[0]).toContain("normproof durable state invalid");
    expect(handled.messages[0]).not.toContain("work completed");
  }, 30_000);
});
