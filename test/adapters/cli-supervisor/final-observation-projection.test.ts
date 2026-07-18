import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { observeFinalCandidate } from "../../../src/runtime/final-candidate-observation/index.js";
import { loadCurrentCompletionClaim } from "../../../src/runtime/agent-completion/index.js";
import { loadLatestTrustedGateBinding } from "../../../src/runtime/agent-gate/gate-store.js";
import { loadCheckpointRecordsOrdered } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { loadStoredVerificationResults } from "../../../src/runtime/verification/verification-store.js";
import { buildDurableProcessProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";
import { projectFinalObservation } from "../../../src/adapters/cli-supervisor/final-candidate-observation/projection.js";
import { createFinalObservationFixture } from "../../runtime/final-candidate-observation/fixture.js";
import { boundProjectionFields } from "./active-run-fixture.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("final observation durable projection", () => {
  async function projectionInput(runId: string) {
    const fixture = await createFinalObservationFixture(runId);
    roots.push(fixture.workspace);
    const observed = await observeFinalCandidate(fixture.input);
    if (observed.status !== "stored" && observed.status !== "reused") {
      throw new Error(observed.message);
    }
    const claim = await loadCurrentCompletionClaim({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId
    });
    const checkpoints = await loadCheckpointRecordsOrdered(
      fixture.input.runRoot,
      fixture.input.runId
    );
    const verification = await loadStoredVerificationResults(
      fixture.input.runRoot,
      fixture.input.runId
    );
    const gate = await loadLatestTrustedGateBinding({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId
    });
    if (claim.status !== "ok" || claim.record === null
        || checkpoints.status !== "ok" || verification.status !== "ok"
        || gate.status !== "ok") {
      throw new Error("canonical final observation fixture is incomplete");
    }
    return { fixture, observed, claim: claim.record, checkpoints, verification, gate };
  }

  it("rejects an active manifest mismatch in the pure final projection", async () => {
    const input = await projectionInput("run_final_projection_manifest_mismatch");
    const projected = projectFinalObservation({
      runId: input.fixture.input.runId,
      manifestHash: "b".repeat(64),
      normContextIdentity: input.fixture.input.expectedNormContext.normContextIdentity,
      requiredFinalCommandIds: input.fixture.input.expectedNormContext.verificationPlan.requiredFinalCommandIds,
      records: [input.observed.observation],
      currentClaim: input.claim,
      checkpoints: input.checkpoints.records,
      verification: input.verification.records,
      latestGate: input.gate
    } as Parameters<typeof projectFinalObservation>[0] & {
      manifestHash: string;
      normContextIdentity: string;
    });

    expect(projected).toMatchObject({
      status: "failed",
      reason: "final_observation_binding_invalid"
    });
  }, 30_000);

  it("rejects an active norm context mismatch in the pure final projection", async () => {
    const input = await projectionInput("run_final_projection_context_mismatch");
    const projected = projectFinalObservation({
      runId: input.fixture.input.runId,
      manifestHash: input.fixture.input.manifestHash,
      normContextIdentity: "b".repeat(64),
      requiredFinalCommandIds: input.fixture.input.expectedNormContext.verificationPlan.requiredFinalCommandIds,
      records: [input.observed.observation],
      currentClaim: input.claim,
      checkpoints: input.checkpoints.records,
      verification: input.verification.records,
      latestGate: input.gate
    } as Parameters<typeof projectFinalObservation>[0] & {
      manifestHash: string;
      normContextIdentity: string;
    });

    expect(projected).toMatchObject({
      status: "failed",
      reason: "final_observation_binding_invalid"
    });
  }, 30_000);

  it("projects the same canonical final observation for live refresh and reattach", async () => {
    const fixture = await createFinalObservationFixture("run_final_projection");
    roots.push(fixture.workspace);
    const observed = await observeFinalCandidate(fixture.input);
    expect(observed.status).toBe("stored");
    if (observed.status !== "stored" && observed.status !== "reused") return;
    const bound = boundProjectionFields(fixture.input);
    let loads = 0;
    const live = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId,
      durableStateRestored: false,
      ...bound,
      onStoreLoadBoundary: async (boundary) => {
        if ((boundary as string) === "after_final_observations") loads += 1;
      }
    });
    const restored = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId,
      durableStateRestored: true,
      ...bound
    });
    expect(loads).toBe(1);
    expect(live).toMatchObject({
      status: "ok",
      projection: {
        currentFinalObservationId: observed.observation.observationId,
        currentFinalVerificationEligibility: "eligible",
        currentFinalObservationCheckpointId: observed.observation.finalCheckpointId,
        currentFinalObservationGateId: observed.observation.finalGateId,
        currentFinalObservationGateStatus: "continue_allowed",
        proofArtifactsWritten: false
      }
    });
    expect(restored).toMatchObject({ status: "ok" });
    if (live.status !== "ok" || restored.status !== "ok") return;
    expect({ ...restored.projection, durableStateRestored: false }).toEqual(live.projection);
  }, 30_000);

  it("fails confirmation when the final observation changes after loading", async () => {
    const fixture = await createFinalObservationFixture("run_final_projection_changed");
    roots.push(fixture.workspace);
    const observed = await observeFinalCandidate(fixture.input);
    expect(observed.status).toBe("stored");
    if (observed.status !== "stored" && observed.status !== "reused") return;
    const path = join(
      fixture.input.runRoot,
      "final-candidate-observations",
      `${observed.observation.candidateIdentity}.json`
    );
    const bound = boundProjectionFields(fixture.input);
    const projected = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId,
      durableStateRestored: false,
      ...bound,
      onSnapshotBoundary: async () => {
        const text = await readFile(path, "utf8");
        await writeFile(path, text.replace("\n", " \n"));
      }
    });
    expect(projected).toMatchObject({
      status: "failed",
      reason: "repair_control_snapshot_changed"
    });
  }, 30_000);

  it("keeps the final Gate latest when the source Gate has a future timestamp", async () => {
    const fixture = await createFinalObservationFixture("run_final_gate_order");
    roots.push(fixture.workspace);
    const claim = await loadCurrentCompletionClaim({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId
    });
    expect(claim.status).toBe("ok");
    if (claim.status !== "ok" || claim.record === null) return;
    const metaPath = join(fixture.input.runRoot, "gate", `${claim.record.meta.gateId}.meta.json`);
    const meta = JSON.parse(await readFile(metaPath, "utf8"));
    meta.createdAt = "2099-01-01T00:00:00.000Z";
    await writeFile(metaPath, `${JSON.stringify(meta)}\n`);

    const observed = await observeFinalCandidate(fixture.input);
    expect(observed.status).toBe("stored");
    const bound = boundProjectionFields(fixture.input);
    const projected = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId,
      durableStateRestored: false,
      ...bound
    });
    expect(projected).toMatchObject({
      status: "ok",
      projection: { currentFinalObservationGateId: observed.status === "stored" ? observed.observation.finalGateId : null }
    });
  }, 30_000);

  it("fails reattach when an observation no longer has its current CompletionClaim", async () => {
    const fixture = await createFinalObservationFixture("run_final_claim_missing");
    roots.push(fixture.workspace);
    const observed = await observeFinalCandidate(fixture.input);
    expect(observed.status).toBe("stored");
    await rm(join(fixture.input.runRoot, "completion-claim"), { recursive: true, force: true });
    const bound = boundProjectionFields(fixture.input);
    const projected = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId,
      durableStateRestored: true,
      ...bound
    });
    expect(projected).toMatchObject({
      status: "failed",
      reason: "final_observation_binding_invalid"
    });
  }, 30_000);
});
