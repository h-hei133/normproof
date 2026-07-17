import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildFinalCandidateObservation
} from "../../../src/runtime/final-candidate-observation/index.js";
import {
  loadFinalCandidateObservations,
  storeFinalCandidateObservation
} from "../../../src/runtime/final-candidate-observation/store.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function record(overrides: Partial<Parameters<typeof buildFinalCandidateObservation>[0]> = {}) {
  return buildFinalCandidateObservation({
    runId: "run_final_observation",
    manifestHash: "a".repeat(64),
    normContextIdentity: "b".repeat(64),
    completionClaimRecordId: `completion_claim_${"c".repeat(64)}`,
    loopId: `repair_loop_${"d".repeat(64)}`,
    committedSequence: 7,
    roundStorageId: `repair_round_record_${"e".repeat(64)}`,
    roundNumber: 2,
    candidateGateId: "gate_reconcile_2",
    candidateGateDecisionId: `gate_decision_${"f".repeat(64)}`,
    candidateIdentity: "1".repeat(64),
    sourceCandidateCheckpointId: "checkpoint_repair_2",
    finalCheckpointId: "checkpoint_final_3",
    finalWorkspaceRevision: { headSha: "2".repeat(40), dirtyDiffHash: "3".repeat(64) },
    finalVerificationRecordIds: ["verification_final_check"],
    finalGateId: "gate_final_3",
    finalGateStatus: "continue_allowed",
    ...overrides
  });
}

describe("final candidate observation store", () => {
  it("stores one deterministic non-proof record and reuses exact content", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "normproof-final-observation-"));
    roots.push(runRoot);
    const observation = record();
    expect(observation).toMatchObject({
      eligibility: "eligible",
      proofEvidence: false,
      proofTruth: false,
      admissionAllowed: false,
      proofArtifactsWritten: false
    });
    expect(observation.observationId).toBe(`final_observation_${observation.observationFingerprint}`);
    expect(await storeFinalCandidateObservation({ runRoot, observation })).toMatchObject({
      status: "ok",
      reused: false
    });
    expect(await storeFinalCandidateObservation({ runRoot, observation })).toMatchObject({
      status: "ok",
      reused: true
    });
    expect(await loadFinalCandidateObservations({ runRoot, runId: observation.runId })).toMatchObject({
      status: "ok",
      records: [observation]
    });

    expect(await storeFinalCandidateObservation({
      runRoot,
      observation: record({ finalGateId: "gate_conflict" })
    })).toMatchObject({ status: "failed", reason: "final_observation_conflict" });
  });

  it("rejects partial, tampered, unexpected, and cross-run records", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "normproof-final-observation-invalid-"));
    roots.push(runRoot);
    const observation = record();
    const directory = join(runRoot, "final-candidate-observations");
    await mkdir(directory, { recursive: true });
    const path = join(directory, `${observation.candidateIdentity}.json`);
    await writeFile(path, "{\"runId\":\"partial\"}\n");
    expect(await loadFinalCandidateObservations({ runRoot, runId: observation.runId })).toMatchObject({
      status: "failed",
      reason: "final_observation_invalid"
    });

    await writeFile(path, `${JSON.stringify(observation)}\n`);
    const tampered = JSON.parse(await readFile(path, "utf8"));
    tampered.finalGateStatus = "repair_required";
    await writeFile(path, `${JSON.stringify(tampered)}\n`);
    expect(await loadFinalCandidateObservations({ runRoot, runId: observation.runId })).toMatchObject({
      status: "failed",
      reason: "final_observation_invalid"
    });

    await writeFile(path, `${JSON.stringify(observation)}\n`);
    await writeFile(join(directory, "extra.json"), "{}\n");
    expect(await loadFinalCandidateObservations({ runRoot, runId: observation.runId })).toMatchObject({
      status: "failed",
      reason: "final_observation_ambiguous"
    });
    await rm(join(directory, "extra.json"));
    expect(await loadFinalCandidateObservations({ runRoot, runId: "another_run" })).toMatchObject({
      status: "failed",
      reason: "final_observation_run_mismatch"
    });
  });
});
