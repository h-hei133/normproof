import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { proofPublicationPaths } from "../../../src/runtime/proof-publication-store/internal.js";
import { seedAdmittedPublicationCandidate } from "./proof-publication-process-fixture.js";
import {
  PublicationProcess,
  type PublicationProcessBoundary,
  type PublicationProcessEvent
} from "./proof-publication-process-harness.js";

type Fixture = Awaited<ReturnType<typeof seedAdmittedPublicationCandidate>>;
type JsonRecord = Record<string, unknown>;

const workspaces: string[] = [];
const processes = new Set<PublicationProcess>();

afterEach(async () => {
  await Promise.all([...processes].map(async (worker) => {
    processes.delete(worker);
    await worker.dispose();
  }));
  await Promise.all(workspaces.splice(0).map((workspace) => rm(workspace, {
    recursive: true,
    force: true
  })));
});

async function fixture(runId: string): Promise<Fixture> {
  const value = await seedAdmittedPublicationCandidate(runId);
  workspaces.push(value.workspace);
  return value;
}

function worker(
  fixtureValue: Fixture,
  mode: "publish" | "recover" | "inspect",
  boundaries?: Exclude<PublicationProcessBoundary, "recovery_ready">
    | readonly Exclude<PublicationProcessBoundary, "recovery_ready">[]
): PublicationProcess {
  const value = new PublicationProcess({
    mode,
    manifestPath: fixtureValue.manifestPath,
    profileResourceRoot: fixtureValue.profileResourceRoot,
    ...(boundaries === undefined
      ? {}
      : { boundaries: typeof boundaries === "string" ? [boundaries] : boundaries })
  });
  processes.add(value);
  return value;
}

async function finish(workerValue: PublicationProcess): Promise<PublicationProcessEvent> {
  const result = await workerValue.waitForResult();
  const exit = await workerValue.waitForExit();
  expect(exit).toEqual({ code: 0, signal: null });
  return result;
}

async function optionalJson(path: string): Promise<JsonRecord | null> {
  if (!existsSync(path)) return null;
  return JSON.parse(await readFile(path, "utf8")) as JsonRecord;
}

async function retainedSnapshot(runRoot: string) {
  const paths = proofPublicationPaths(runRoot);
  const candidates = existsSync(paths.committedRoot)
    ? (await readdir(paths.committedRoot)).sort()
    : [];
  const artifactHashes: Record<string, string> = {};
  for (const candidate of candidates) {
    for (const leaf of ["verdict.json", "ledger.json", "final-proof-summary.json"]) {
      const path = join(paths.committedRoot, candidate, leaf);
      if (existsSync(path)) {
        artifactHashes[`${candidate}/${leaf}`] = createHash("sha256")
          .update(await readFile(path))
          .digest("hex");
      }
    }
  }
  return {
    candidates,
    artifactHashes,
    lease: await optionalJson(join(runRoot, "session-lease.json")),
    current: await optionalJson(paths.current),
    uncertainty: await optionalJson(paths.durabilityUncertainty),
    settlement: await optionalJson(paths.durabilitySettlement)
  };
}

function nested<T>(event: PublicationProcessEvent, key: string): T {
  return event[key] as T;
}

const crashCases = [
  ["uncertainty_durable", "uncertainty_without_current"],
  ["current_durable", "uncertainty_matching_current"],
  ["settlement_durable", "settled_current"]
] as const;

describe.runIf(process.platform === "linux")("real process publication acceptance", () => {
  for (const [boundary, classification] of crashCases) {
    it(`recovers exact authority after ${boundary}`, async () => {
      const prepared = await fixture(`run_process_${boundary}`);
      const publisher = worker(prepared, "publish", boundary);
      const publisherReady = await publisher.waitForReady();
      publisher.sendStart();
      await publisher.killAt(boundary);

      const beforeSnapshot = await retainedSnapshot(prepared.runRoot);
      expect(beforeSnapshot.candidates).toHaveLength(1);
      expect(beforeSnapshot.lease).toMatchObject({
        processId: publisherReady.processId,
        proofEvidence: false,
        proofTruth: false
      });
      expect(beforeSnapshot.uncertainty).toMatchObject({
        runId: `run_process_${boundary}`,
        proofEvidence: false,
        proofTruth: false
      });
      if (boundary === "settlement_durable") {
        expect(beforeSnapshot.settlement).toMatchObject({ proofEvidence: false, proofTruth: false });
      } else {
        expect(beforeSnapshot.settlement).toBeNull();
      }
      expect(beforeSnapshot.current === null).toBe(boundary === "uncertainty_durable");

      const beforeInspector = worker(prepared, "inspect");
      const before = await finish(beforeInspector);
      const beforeLifecycle = nested<JsonRecord>(before, "lifecycle");
      const beforeSession = nested<JsonRecord>(before, "session");
      const beforeGuidance = nested<JsonRecord>(before, "guidance");
      expect(before.durableMutationPerformed).toBe(false);
      expect((beforeLifecycle.durability as JsonRecord).classification).toBe(classification);
      expect(beforeGuidance.condition).toBe(classification === "settled_current"
        ? "valid_settled_current"
        : classification);
      if (classification === "settled_current") {
        expect(beforeSession.publicationState).toBe("valid");
        expect(beforeGuidance.proofAuthorityExists).toBe(true);
      } else {
        expect(beforeSession.publicationState).toBe("recovery_required");
        expect(beforeSession.mutationsBlocked).toBe(true);
        expect(beforeGuidance.proofAuthorityExists).toBe(false);
        expect(beforeGuidance.allowedPublicationCommand).toBe("/np recover publication");
      }

      const recovery = worker(prepared, "recover");
      const recoveryReady = await recovery.waitForBoundary("recovery_ready");
      const recoverySnapshot = await retainedSnapshot(prepared.runRoot);
      expect(recoverySnapshot.lease).toMatchObject({
        processId: recoveryReady.processId,
        proofEvidence: false,
        proofTruth: false
      });
      recovery.sendStart();
      const recovered = await finish(recovery);
      const recoveryResult = nested<JsonRecord>(recovered, "result");
      const recoverySession = recoveryResult.session as JsonRecord;
      const recoveryGuidance = nested<JsonRecord>(recovered, "guidance");
      expect(recoveryResult).toMatchObject({
        operation: "recover_publication",
        operationOutcome: "succeeded",
        inspectionStatus: "valid",
        durableMutationPerformed: true
      });
      expect(recoverySession).toMatchObject({
        publicationState: "valid",
        publicationRecoveryRequired: false,
        mutationsBlocked: true
      });
      expect(recoveryGuidance).toMatchObject({
        condition: "valid_settled_current",
        proofAuthorityExists: true,
        allowedPublicationCommand: "none"
      });

      const finalInspector = worker(prepared, "inspect");
      const final = await finish(finalInspector);
      expect(new Set([
        publisherReady.processId,
        before.processId,
        recoveryReady.processId,
        final.processId
      ]).size).toBe(4);
      const finalLifecycle = nested<JsonRecord>(final, "lifecycle");
      const finalSession = nested<JsonRecord>(final, "session");
      const finalGuidance = nested<JsonRecord>(final, "guidance");
      expect(final.durableMutationPerformed).toBe(false);
      expect(finalLifecycle).toMatchObject({
        status: "valid",
        durability: { classification: "settled_current" }
      });
      expect(finalSession).toMatchObject({
        publicationState: "valid",
        publicationRecoveryRequired: false,
        mutationsBlocked: true
      });
      expect(finalGuidance).toMatchObject({
        condition: "valid_settled_current",
        proofAuthorityExists: true,
        allowedPublicationCommand: "none"
      });

      const afterSnapshot = await retainedSnapshot(prepared.runRoot);
      expect(afterSnapshot.lease).toBeNull();
      expect(afterSnapshot.candidates).toEqual(beforeSnapshot.candidates);
      expect(afterSnapshot.artifactHashes).toEqual(beforeSnapshot.artifactHashes);
      expect(afterSnapshot.uncertainty).toBeNull();
      expect(afterSnapshot.settlement).toMatchObject({ proofEvidence: false, proofTruth: false });
      expect(afterSnapshot.current).toMatchObject({
        runId: beforeSnapshot.uncertainty!.runId,
        publicationInputIdentity: beforeSnapshot.uncertainty!.publicationInputIdentity,
        publicationCandidateIdentity: beforeSnapshot.uncertainty!.publicationCandidateIdentity,
        commitRecordIdentity: beforeSnapshot.uncertainty!.commitRecordIdentity
      });
      const currentArtifacts = afterSnapshot.current!.artifacts as Record<string, JsonRecord>;
      const candidate = afterSnapshot.current!.publicationCandidateIdentity as string;
      expect(currentArtifacts.verdict.sha256).toBe(afterSnapshot.artifactHashes[`${candidate}/verdict.json`]);
      expect(currentArtifacts.ledger.sha256).toBe(afterSnapshot.artifactHashes[`${candidate}/ledger.json`]);
      expect(currentArtifacts.finalProofSummary.sha256)
        .toBe(afterSnapshot.artifactHashes[`${candidate}/final-proof-summary.json`]);
    }, 60_000);
  }

  it("keeps one authority when two publishers compete", async () => {
    const prepared = await fixture("run_process_publisher_competition");
    const winner = worker(prepared, "publish", ["committed_ready", "current_created"]);
    const winnerReady = await winner.waitForReady();
    winner.sendStart();
    await winner.waitForBoundary("committed_ready");

    const loser = worker(prepared, "publish", "committed_ready");
    const loserReady = await loser.waitForReady();
    expect(loserReady.processId).not.toBe(winnerReady.processId);
    loser.sendStart();
    await loser.waitForBoundary("committed_ready");

    winner.release("committed_ready");
    await winner.waitForBoundary("current_created");
    loser.release("committed_ready");
    const lost = await finish(loser);
    const lostStore = nested<JsonRecord>(lost, "store");
    const lostAuthority = nested<JsonRecord>(lost, "authority");
    expect(lostStore.status).toBe("unknown");
    expect(lost.durableMutationPerformed).toBe(true);
    expect(lostAuthority).toMatchObject({
      publicationState: "recovery_required",
      publicationRecoveryRequired: true,
      mutationsBlocked: true,
      publicationCandidateIdentity: null,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null
    });

    winner.release("current_created");
    const won = await finish(winner);
    expect(nested<JsonRecord>(won, "store")).toMatchObject({
      status: "published",
      reused: false,
      recoveryRequired: false
    });
    expect(won.durableMutationPerformed).toBe(true);
    expect(nested<JsonRecord>(won, "authority")).toMatchObject({
      publicationState: "valid",
      publicationRecoveryRequired: false,
      mutationsBlocked: true
    });

    const finalInspector = worker(prepared, "inspect");
    const final = await finish(finalInspector);
    expect(nested<JsonRecord>(final, "lifecycle")).toMatchObject({
      status: "valid",
      durability: { classification: "settled_current" }
    });
    const snapshot = await retainedSnapshot(prepared.runRoot);
    expect(snapshot.candidates).toHaveLength(1);
    expect(snapshot.current).not.toBeNull();
    expect(snapshot.uncertainty).toBeNull();
    expect(snapshot.settlement).toMatchObject({ proofEvidence: false, proofTruth: false });
  }, 60_000);

  it("keeps no-replace promotion effective when two publishers compete", async () => {
    const prepared = await fixture("run_process_promotion_competition");
    const winner = worker(prepared, "publish", ["pending_ready", "mutation_acquired"]);
    const loser = worker(prepared, "publish", "pending_ready");
    const [winnerReady, loserReady] = await Promise.all([
      winner.waitForReady(),
      loser.waitForReady()
    ]);
    expect(winnerReady.processId).not.toBe(loserReady.processId);
    winner.sendStart();
    await winner.waitForBoundary("pending_ready");
    loser.sendStart();
    await loser.waitForBoundary("pending_ready");

    winner.release("pending_ready");
    await winner.waitForBoundary("mutation_acquired");
    loser.release("pending_ready");
    const lost = await finish(loser);
    expect(nested<JsonRecord>(lost, "store")).toMatchObject({
      status: "unknown",
      reason: "publication_mutation_in_progress",
      recoveryRequired: true
    });
    expect(nested<JsonRecord>(lost, "authority")).toMatchObject({
      publicationState: "recovery_required",
      publicationRecoveryRequired: true,
      mutationsBlocked: true,
      publicationCandidateIdentity: null,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null
    });

    winner.release("mutation_acquired");
    const won = await finish(winner);
    expect(nested<JsonRecord>(won, "store")).toMatchObject({
      status: "published",
      reused: false,
      recoveryRequired: false
    });

    const finalInspector = worker(prepared, "inspect");
    const final = await finish(finalInspector);
    expect(nested<JsonRecord>(final, "lifecycle")).toMatchObject({
      status: "valid",
      durability: { classification: "settled_current" }
    });
    const snapshot = await retainedSnapshot(prepared.runRoot);
    expect(snapshot.candidates).toHaveLength(1);
    expect(snapshot.current).not.toBeNull();
  }, 60_000);

  it("blocks a publisher while fresh recovery owns recovery-required state", async () => {
    const prepared = await fixture("run_process_publication_recovery_competition");
    const interrupted = worker(prepared, "publish", "uncertainty_durable");
    await interrupted.waitForReady();
    interrupted.sendStart();
    await interrupted.killAt("uncertainty_durable");

    const publisher = worker(prepared, "publish");
    const publisherReady = await publisher.waitForReady();
    const recovery = worker(prepared, "recover");
    const recoveryReady = await recovery.waitForBoundary("recovery_ready");
    expect(recoveryReady.processId).not.toBe(publisherReady.processId);
    expect((nested<JsonRecord>(recoveryReady, "before").durability as JsonRecord).classification)
      .toBe("uncertainty_without_current");

    publisher.sendStart();
    const restricted = await finish(publisher);
    expect(nested<JsonRecord>(restricted, "store")).toMatchObject({
      status: "unknown",
      reason: "commit_durability_recovery_required",
      recoveryRequired: true
    });
    expect(restricted.durableMutationPerformed).toBe(false);
    expect(nested<JsonRecord>(restricted, "authority")).toMatchObject({
      publicationState: "recovery_required",
      publicationRecoveryRequired: true,
      mutationsBlocked: true,
      publicationCandidateIdentity: null,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null
    });

    recovery.sendStart();
    const recovered = await finish(recovery);
    expect(nested<JsonRecord>(recovered, "result")).toMatchObject({
      operation: "recover_publication",
      operationOutcome: "succeeded",
      inspectionStatus: "valid",
      durableMutationPerformed: true
    });

    const finalInspector = worker(prepared, "inspect");
    const final = await finish(finalInspector);
    expect(nested<JsonRecord>(final, "lifecycle")).toMatchObject({
      status: "valid",
      durability: { classification: "settled_current" }
    });
    const snapshot = await retainedSnapshot(prepared.runRoot);
    expect(snapshot.candidates).toHaveLength(1);
    expect(snapshot.uncertainty).toBeNull();
  }, 60_000);
});
