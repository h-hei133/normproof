import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadStoredGateRecord } from "../../../src/runtime/agent-gate/index.js";
import { loadCurrentCompletionClaim } from "../../../src/runtime/agent-completion/index.js";
import { loadCheckpointRecordsOrdered } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import {
  observeFinalCandidate,
  type ObserveFinalCandidateInput
} from "../../../src/runtime/final-candidate-observation/index.js";
import { loadStoredVerificationResults } from "../../../src/runtime/verification/verification-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";
import { createFinalObservationFixture } from "./fixture.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function setup(
  runId: string,
  commands: string[][] = [
    [process.execPath, "-e", "process.exit(0)"],
    [process.execPath, "-e", "process.stdout.write('fresh')"]
  ],
  required = true
): Promise<ObserveFinalCandidateInput> {
  const fixture = await createFinalObservationFixture(runId, commands, required);
  roots.push(fixture.workspace);
  return fixture.input;
}

describe("final candidate observation", () => {
  it("creates a fresh final checkpoint, reruns the complete plan, builds its Gate, and stores one record", async () => {
    const input = await setup("run_observe_final_success");
    const before = await loadCheckpointRecordsOrdered(input.runRoot, input.runId);
    expect(before.status).toBe("ok");
    if (before.status !== "ok") return;
    const oldCheckpoint = before.records.at(-1)!;
    const oldVerification = await runAndStoreVerification({
      runId: input.runId,
      workspaceRoot: input.workspaceRoot,
      runRoot: input.runRoot,
      commandId: input.expectedNormContext.verificationPlan.commandIds[0]!,
      allowlist: input.allowlist,
      taskManifestHash: input.manifestHash,
      pathPolicy: input.pathPolicy,
      checkpointId: oldCheckpoint.checkpointId,
      recordId: "verification_from_earlier_checkpoint"
    });
    expect(oldVerification).toMatchObject({ status: "ok" });

    const observed = await observeFinalCandidate(input);
    expect(observed).toMatchObject({
      operation: "final_candidate_observation",
      status: "stored",
      mutationPerformed: true,
      observation: {
        finalGateStatus: "continue_allowed",
        eligibility: "eligible",
        proofEvidence: false,
        proofTruth: false,
        admissionAllowed: false,
        proofArtifactsWritten: false
      }
    });
    if (observed.status !== "stored" && observed.status !== "reused") return;

    const after = await loadCheckpointRecordsOrdered(input.runRoot, input.runId);
    expect(after.status).toBe("ok");
    if (before.status !== "ok" || after.status !== "ok") return;
    expect(after.records).toHaveLength(before.records.length + 1);
    expect(after.records.at(-1)).toMatchObject({
      checkpointId: observed.observation.finalCheckpointId,
      kind: "final",
      taskManifestHash: input.manifestHash
    });
    const verification = await loadStoredVerificationResults(input.runRoot, input.runId);
    expect(verification.status).toBe("ok");
    if (verification.status !== "ok") return;
    const finalRecords = verification.records.filter(
      ({ packet }) => packet.checkpointId === observed.observation.finalCheckpointId
    );
    expect(finalRecords.map(({ meta }) => meta.recordId))
      .toEqual(observed.observation.finalVerificationRecordIds);
    expect(finalRecords.map(({ packet }) => packet.commandId))
      .toEqual(input.expectedNormContext.verificationPlan.commandIds);
    const gate = await loadStoredGateRecord(input.runRoot, observed.observation.finalGateId);
    expect(gate).toMatchObject({
      status: "ok",
      record: {
        packet: { checkpointId: observed.observation.finalCheckpointId },
        meta: { selectedVerificationRecordIds: observed.observation.finalVerificationRecordIds }
      }
    });
    if (gate.status === "ok" && oldVerification.status === "ok") {
      expect(gate.record.meta.selectedVerificationRecordIds)
        .not.toContain(oldVerification.capture.meta.recordId);
    }

    const reused = await observeFinalCandidate(input);
    expect(reused).toMatchObject({
      status: "reused",
      mutationPerformed: false,
      observation: observed.observation
    });
    const afterReuse = await loadCheckpointRecordsOrdered(input.runRoot, input.runId);
    expect(afterReuse).toMatchObject({ status: "ok", records: { length: after.records.length } });
    let manifestConfirmations = 0;
    const changedDuringReuse = await observeFinalCandidate({
      ...input,
      confirmCurrentManifest: async () => {
        manifestConfirmations += 1;
        return manifestConfirmations === 1;
      }
    });
    expect(changedDuringReuse).toMatchObject({
      status: "failed",
      reason: "manifest_changed",
      mutationPerformed: false
    });
    expect(manifestConfirmations).toBe(2);
    const firstCommandId = input.expectedNormContext.verificationPlan.commandIds[0]!;
    const firstRecordId = observed.observation.finalVerificationRecordIds[0]!;
    await rm(join(
      input.runRoot,
      "verification",
      firstCommandId,
      firstRecordId,
      "meta.json"
    ));
    const damagedReuse = await observeFinalCandidate(input);
    expect(damagedReuse).toMatchObject({
      status: "failed",
      mutationPerformed: false
    });
  }, 20_000);

  it("stores an ineligible non-proof observation for a complete failed final Gate", async () => {
    const input = await setup("run_observe_final_failed_gate", [
      [process.execPath, "-e", "process.exit(1)"]
    ]);
    const claimBefore = await loadCurrentCompletionClaim({ runRoot: input.runRoot, runId: input.runId });
    const result = await observeFinalCandidate(input);
    expect(result).toMatchObject({
      status: "stored",
      observation: {
        finalGateStatus: "repair_required",
        eligibility: "ineligible",
        admissionAllowed: false,
        proofArtifactsWritten: false
      }
    });
    const claimAfter = await loadCurrentCompletionClaim({ runRoot: input.runRoot, runId: input.runId });
    expect(claimAfter).toEqual(claimBefore);
    expect(existsSync(join(input.runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(input.runRoot, "ledger.json"))).toBe(false);
  }, 20_000);

  it("does not execute optional allowlisted commands during final observation", async () => {
    const input = await setup("run_observe_final_optional", [
      [process.execPath, "-e", "require('node:fs').writeFileSync('optional-ran.txt','x')"]
    ], false);

    const observed = await observeFinalCandidate(input);

    expect(observed).toMatchObject({
      status: "stored",
      observation: {
        finalVerificationRecordIds: [],
        finalGateStatus: "continue_allowed",
        eligibility: "eligible"
      }
    });
    expect(existsSync(join(input.workspaceRoot, "optional-ran.txt"))).toBe(false);
  }, 20_000);

  it("fails closed without an observation when verification changes the workspace", async () => {
    const input = await setup("run_observe_final_workspace_changed", [
      [process.execPath, "-e", "require('node:fs').writeFileSync('changed-during-final.txt','x')"]
    ]);
    const result = await observeFinalCandidate(input);
    expect(result).toMatchObject({
      status: "failed",
      reason: "final_workspace_changed",
      mutationPerformed: true,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
    expect(existsSync(join(input.runRoot, "final-candidate-observations"))).toBe(false);
  }, 20_000);

  it("attempts every required command and fails without a Gate when one cannot start", async () => {
    const input = await setup("run_observe_final_command_failure", [
      ["normproof-command-does-not-exist"],
      [process.execPath, "-e", "require('node:fs').writeFileSync('.normproof/final-command-attempted','x')"]
    ]);
    const result = await observeFinalCandidate(input);
    expect(result).toMatchObject({ status: "failed", mutationPerformed: true });
    expect(existsSync(join(input.workspaceRoot, ".normproof", "final-command-attempted"))).toBe(true);
    expect(existsSync(join(input.runRoot, "final-candidate-observations"))).toBe(false);
  }, 20_000);
});
