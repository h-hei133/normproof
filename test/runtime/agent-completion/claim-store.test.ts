import { existsSync } from "node:fs";
import { readFile, readdir, rm, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  AGENT_PROTOCOL_VERSION,
  type CompletionClaim
} from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  deriveCompletionCandidateIdentity,
  loadCompletionClaimRecords,
  loadCurrentCompletionClaim,
  selectCurrentCompletionClaim,
  storeCompletionClaim
} from "../../../src/runtime/agent-completion/index.js";
import { initializeRepairControlLoop } from "../../../src/runtime/repair-control/store.js";
import { createCompletionCandidateFixture } from "./fixture.js";
import { createBoundRepairControlFixture } from "../repair-control/fixture.js";

const roots: string[] = [];
const policy = {
  maximumRounds: 3,
  maximumElapsedMs: 604_800_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never" as const
};

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function claim(runId: string, claimId = "claim_agent", summary = "work completed"): CompletionClaim {
  return {
    type: "normproof.completion_claim",
    version: AGENT_PROTOCOL_VERSION,
    runId,
    claimId,
    summary,
    isProof: false,
    proofEvidence: false
  };
}

async function completionCandidate(runId: string) {
  const fixture = await createCompletionCandidateFixture(runId);
  roots.push(fixture.workspace);
  return fixture;
}

describe("completion claim store", () => {
  it("selects the current claim without file access", async () => {
    expect(selectCurrentCompletionClaim({ records: [], candidateIdentity: "a".repeat(64) }))
      .toEqual({ status: "ok", record: null });
    const source = await readFile("src/runtime/agent-completion/candidate.ts", "utf8");
    expect(source).not.toMatch(/node:fs|readdir|readFile|writeFile/);
    expect(source).not.toContain("deriveTrustedGateDecision");
    expect(source).not.toMatch(/async function deriveCompletionCandidateFromSnapshot/);
    expect(source).toContain("selectCurrentCompletionClaim");
  });

  it("revalidates the candidate independently before and after storage", async () => {
    for (const boundary of ["before_storage_validation", "after_storage_validation"] as const) {
      const fixture = await completionCandidate(`run_completion_claim_${boundary}`);
      const [loopId] = await readdir(join(fixture.runRoot, "repair-control"));
      const headPath = join(fixture.runRoot, "repair-control", loopId!, "head.json");
      let boundaryCalls = 0;
      const result = await storeCompletionClaim({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        sessionId: "session_completion_claim_boundary",
        claim: claim(fixture.runId),
        sourceFileHash: "9".repeat(64),
        onBoundary: async (current) => {
          if (current !== boundary) return;
          boundaryCalls += 1;
          await unlink(headPath);
        }
      } as Parameters<typeof storeCompletionClaim>[0] & {
        onBoundary: (current: typeof boundary) => Promise<void>;
      });

      expect(boundaryCalls).toBe(1);
      expect(result).toMatchObject({
        status: "failed",
        mutationPerformed: boundary === "after_storage_validation"
      });
      if (boundary === "after_storage_validation") {
        expect(result).toMatchObject({ reason: "completion_candidate_changed" });
      }
      const claimDirectory = join(fixture.runRoot, "completion-claim");
      expect(existsSync(claimDirectory)).toBe(boundary === "after_storage_validation");
      if (boundary === "after_storage_validation") {
        expect((await readdir(claimDirectory)).sort()).toHaveLength(2);
      }
    }
  }, 45_000);

  it("reports mutation when metadata storage fails after the claim write", async () => {
    const fixture = await completionCandidate("run_completion_claim_partial_write");
    let boundaryCalls = 0;
    const result = await storeCompletionClaim({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_completion_claim_partial_write",
      claim: claim(fixture.runId),
      sourceFileHash: "9".repeat(64),
      onBoundary: async (current) => {
        if (current !== "after_claim_write") return;
        boundaryCalls += 1;
        const directory = join(fixture.runRoot, "completion-claim");
        const claimFile = (await readdir(directory)).find(
          (name) => name.endsWith(".json") && !name.endsWith(".meta.json")
        );
        if (claimFile === undefined) throw new Error("claim write is missing");
        await writeFile(
          join(directory, claimFile.replace(/\.json$/, ".meta.json")),
          "{}\n",
          { flag: "wx" }
        );
      }
    } as Parameters<typeof storeCompletionClaim>[0] & {
      onBoundary: (
        current: "before_storage_validation" | "after_claim_write" | "after_storage_validation"
      ) => Promise<void>;
    });

    expect(boundaryCalls).toBe(1);
    expect(result).toMatchObject({
      status: "failed",
      reason: "completion_claim_write_failed",
      mutationPerformed: true
    });
  }, 45_000);

  it("reports mutation when post-write record validation fails", async () => {
    const fixture = await completionCandidate("run_completion_claim_post_write_invalid");
    let boundaryCalls = 0;
    const result = await storeCompletionClaim({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_completion_claim_post_write_invalid",
      claim: claim(fixture.runId),
      sourceFileHash: "9".repeat(64),
      onBoundary: async (current) => {
        if (current !== "after_record_write") return;
        boundaryCalls += 1;
        const directory = join(fixture.runRoot, "completion-claim");
        const claimFile = (await readdir(directory)).find(
          (name) => name.endsWith(".json") && !name.endsWith(".meta.json")
        );
        if (claimFile === undefined) throw new Error("claim write is missing");
        await writeFile(join(directory, claimFile), "not json\n", "utf8");
      }
    } as Parameters<typeof storeCompletionClaim>[0] & {
      onBoundary: (
        current:
          | "before_storage_validation"
          | "after_claim_write"
          | "after_record_write"
          | "after_storage_validation"
      ) => Promise<void>;
    });

    expect(boundaryCalls).toBe(1);
    expect(result).toMatchObject({ status: "failed", mutationPerformed: true });
  }, 45_000);

  it("stores a confirmed candidate-bound pair with deterministic non-proof metadata", async () => {
    const fixture = await completionCandidate("run_completion_claim_store");
    const [loopId] = await readdir(join(fixture.runRoot, "repair-control"));
    const headPath = join(fixture.runRoot, "repair-control", loopId!, "head.json");
    const headBefore = await readFile(headPath, "utf8");
    const stored = await storeCompletionClaim({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_completion_claim",
      claim: claim(fixture.runId),
      sourceFileHash: "a".repeat(64),
      receivedAt: "2026-07-16T00:01:00.000Z"
    });
    expect(stored).toMatchObject({
      status: "stored",
      operation: "completion_claim_intake",
      mutationPerformed: true,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false,
      claimId: "claim_agent",
      committedSequence: 5
    });
    if (stored.status !== "stored") return;
    expect(stored.recordId).toMatch(/^completion_claim_[a-f0-9]{64}$/);
    expect(stored.recordId).not.toContain("claim_agent");
    expect(existsSync(join(fixture.runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(fixture.runRoot, "ledger.json"))).toBe(false);
    expect(await readFile(headPath, "utf8")).toBe(headBefore);
    const current = await loadCurrentCompletionClaim({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    });
    expect(current).toMatchObject({
      status: "ok",
      record: {
        meta: {
          recordId: stored.recordId,
          runId: fixture.runId,
          sourceSessionId: "session_completion_claim",
          proofEvidence: false,
          proofTruth: false,
          finalizationAllowed: false
        }
      }
    });
  }, 30_000);

  it("reuses only identical canonical content and fails closed on candidate conflicts", async () => {
    const fixture = await completionCandidate("run_completion_claim_reuse");
    const input = {
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_completion_claim",
      claim: claim(fixture.runId),
      sourceFileHash: "b".repeat(64),
      receivedAt: "2026-07-16T00:01:00.000Z"
    };
    expect(await storeCompletionClaim(input)).toMatchObject({ status: "stored", mutationPerformed: true });
    expect(await storeCompletionClaim({
      ...input,
      sourceFileHash: "c".repeat(64),
      receivedAt: "2026-07-16T00:02:00.000Z"
    })).toMatchObject({ status: "reused", mutationPerformed: false });
    expect(await storeCompletionClaim({
      ...input,
      claim: claim(fixture.runId, "claim_agent", "different content")
    })).toMatchObject({
      status: "blocked",
      reason: "completion_claim_conflict",
      message: "completion claim intake failed; inspect reason",
      mutationPerformed: false
    });
    expect(await storeCompletionClaim({
      ...input,
      claim: claim(fixture.runId, "claim_other", "different content")
    })).toMatchObject({ status: "blocked", reason: "completion_claim_conflict", mutationPerformed: false });
  }, 30_000);

  it("rejects absent, non-candidate, cross-run, and partial durable state", async () => {
    const empty = await createBoundRepairControlFixture("run_completion_claim_absent");
    roots.push(empty.workspace);
    expect(await storeCompletionClaim({
      runRoot: empty.runRoot,
      runId: empty.runId,
      sessionId: "session_completion_claim",
      claim: claim(empty.runId),
      sourceFileHash: "d".repeat(64)
    })).toMatchObject({ status: "blocked", mutationPerformed: false });
    const initialized = await initializeRepairControlLoop({
      runRoot: empty.runRoot,
      runId: empty.runId,
      initialGateId: empty.decision.gateId,
      policy,
      createdAt: "2026-07-16T00:00:00.000Z"
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    expect(await storeCompletionClaim({
      runRoot: empty.runRoot,
      runId: empty.runId,
      sessionId: "session_completion_claim",
      claim: claim(empty.runId),
      sourceFileHash: "d".repeat(64)
    })).toMatchObject({
      status: "blocked",
      reason: "completion_candidate_required",
      mutationPerformed: false
    });

    const fixture = await completionCandidate("run_completion_claim_invalid");
    expect(await storeCompletionClaim({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_completion_claim",
      claim: claim("run_other"),
      sourceFileHash: "e".repeat(64)
    })).toMatchObject({ status: "blocked", reason: "completion_claim_run_mismatch", mutationPerformed: false });
    const stored = await storeCompletionClaim({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_completion_claim",
      claim: claim(fixture.runId),
      sourceFileHash: "f".repeat(64)
    });
    if (stored.status !== "stored") throw new Error(stored.message);
    const current = await loadCurrentCompletionClaim({ runRoot: fixture.runRoot, runId: fixture.runId });
    if (current.status !== "ok" || current.record === null) throw new Error("stored claim was not reloadable");
    const originalMeta = await readFile(current.record.metaPath, "utf8");
    const invalidMeta = JSON.parse(originalMeta) as Record<string, unknown>;
    invalidMeta.canonicalClaimHash = "0".repeat(64);
    await writeFile(current.record.metaPath, `${JSON.stringify(invalidMeta, null, 2)}\n`);
    expect(await loadCompletionClaimRecords(fixture.runRoot, fixture.runId)).toMatchObject({
      status: "failed",
      reason: "completion_claim_record_mismatch"
    });
    await writeFile(current.record.metaPath, originalMeta);
    await unlink(current.record.metaPath);
    expect(await loadCompletionClaimRecords(fixture.runRoot, fixture.runId)).toMatchObject({
      status: "failed",
      reason: "completion_claim_store_invalid"
    });
    expect(await storeCompletionClaim({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_completion_claim",
      claim: claim(fixture.runId),
      sourceFileHash: "f".repeat(64)
    })).toMatchObject({
      status: "failed",
      reason: "completion_claim_store_invalid",
      message: "completion claim intake failed; inspect reason",
      mutationPerformed: false
    });
    expect(JSON.parse(await readFile(current.record.claimPath, "utf8"))).toMatchObject({
      claimId: "claim_agent",
      proofEvidence: false
    });
  }, 45_000);

  it("fails closed when multiple files claim the current candidate or one claim id names another candidate", async () => {
    const fixture = await completionCandidate("run_completion_claim_ambiguous");
    const stored = await storeCompletionClaim({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_completion_claim",
      claim: claim(fixture.runId),
      sourceFileHash: "a".repeat(64)
    });
    if (stored.status !== "stored") throw new Error(stored.message);
    const current = await loadCurrentCompletionClaim({ runRoot: fixture.runRoot, runId: fixture.runId });
    if (current.status !== "ok" || current.record === null) throw new Error("stored claim was not reloadable");
    const claimBytes = await readFile(current.record.claimPath, "utf8");
    const metaBytes = await readFile(current.record.metaPath, "utf8");
    const directory = join(fixture.runRoot, "completion-claim");
    await writeFile(join(directory, "completion_claim_duplicate.json"), claimBytes);
    await writeFile(join(directory, "completion_claim_duplicate.meta.json"), metaBytes);
    expect(await loadCompletionClaimRecords(fixture.runRoot, fixture.runId)).toMatchObject({
      status: "failed",
      reason: "completion_claim_record_mismatch"
    });
    expect(await storeCompletionClaim({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_completion_claim",
      claim: claim(fixture.runId),
      sourceFileHash: "a".repeat(64)
    })).toMatchObject({
      status: "failed",
      reason: "completion_claim_record_mismatch",
      message: "completion claim intake failed; inspect reason",
      mutationPerformed: false
    });
    await unlink(join(directory, "completion_claim_duplicate.json"));
    await unlink(join(directory, "completion_claim_duplicate.meta.json"));

    const otherBinding = {
      runId: current.record.meta.runId,
      loopId: current.record.meta.loopId,
      committedSequence: current.record.meta.committedSequence - 1,
      roundStorageId: current.record.meta.roundStorageId,
      roundNumber: current.record.meta.roundNumber,
      gateId: current.record.meta.gateId,
      gateDecisionId: current.record.meta.gateDecisionId,
      checkpointId: current.record.meta.checkpointId
    };
    const otherIdentity = deriveCompletionCandidateIdentity(otherBinding);
    const otherRecordId = `completion_claim_${otherIdentity}`;
    const otherMeta = {
      ...current.record.meta,
      ...otherBinding,
      recordId: otherRecordId,
      candidateIdentity: otherIdentity
    };
    await writeFile(join(directory, `${otherRecordId}.json`), claimBytes);
    await writeFile(join(directory, `${otherRecordId}.meta.json`), `${JSON.stringify(otherMeta, null, 2)}\n`);
    expect(await loadCompletionClaimRecords(fixture.runRoot, fixture.runId)).toMatchObject({
      status: "failed",
      reason: "completion_claim_binding_invalid"
    });
  }, 30_000);
});
