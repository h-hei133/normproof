import { readFile, readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  executeSupervisorProofPublicationCandidate
} from "../../../src/adapters/cli-supervisor/proof-publication-candidate/execution.js";
import {
  canonicalProofTaskFingerprint
} from "../../../src/adapters/cli-supervisor/proof-evaluation/canonical-task.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import { buildSupervisorEvidenceTargetPlan } from "../../../src/runtime/supervisor-evidence-admission/index.js";
import { resolveRunNormContext } from "../../../src/runtime/run-norm-context/index.js";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";
import { evaluateCompiledRun } from "../../../src/engine/proof/norm-engine.js";
import { executeSupervisorAdmission } from "../../../src/adapters/cli-supervisor/supervisor-admission/execution.js";
import { observeFinalCandidate } from "../../../src/runtime/final-candidate-observation/index.js";
import { loadCheckpointRecord } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { createFinalObservationFixture } from "../../runtime/final-candidate-observation/fixture.js";

async function directorySnapshot(root: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  async function visit(path: string): Promise<void> {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const absolute = join(path, entry.name);
      if (entry.isDirectory()) await visit(absolute);
      if (entry.isFile()) {
        result[relative(root, absolute).replaceAll("\\", "/")] = (
          await readFile(absolute)
        ).toString("base64");
      }
    }
  }
  if ((await stat(root)).isDirectory()) await visit(root);
  return result;
}

async function setupCandidate() {
  const manifestHash = "a".repeat(64);
  const taskManifest = parseTaskManifest(JSON.stringify({
    version: "0.5",
    taskId: "run-publication-adapter",
    mode: "software-dev",
    goal: "Build an in-memory publication candidate.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [["node", "--version"]] }
  }));
  const runNormContext = await resolveRunNormContext({ manifest: taskManifest, manifestHash });
  const targetPlan = buildSupervisorEvidenceTargetPlan(runNormContext);
  const session = createSession({
    sessionId: "session-publication-adapter",
    runId: taskManifest.taskId,
    workspaceRoot: "/workspace",
    runRoot: `/workspace/.normproof/runs/${taskManifest.taskId}`,
    activeRunBinding: createActiveRunBinding({
      runId: taskManifest.taskId,
      manifestHash,
      normContext: runNormContext
    }),
    profileResourceRoot: "/profiles",
    agentCommand: ["agent"]
  });
  const ownership = {
    runId: session.runId,
    sessionId: session.sessionId,
    leaseToken: "b".repeat(64),
    childProcessId: process.pid
  };
  const workspaceRevision = { headSha: "abcdef1", dirtyDiffHash: "c".repeat(64) };
  const pointers = targetPlan.requiredEvidenceTargets.map((target, index) => ({
    disposition: "admitted" as const,
    admittedEvidencePointerId: `admitted-pointer-${index}`,
    sourceCandidateId: `source-candidate-${index}`,
    targetEvidenceId: target.evidenceId,
    sourceIdentity: `source-${index}`,
    normalizedPath: `evidence/${index}.txt`,
    authority: target.requiredAuthority,
    byteSize: 5,
    hashStrategy: "sha256" as const,
    hashValue: "d".repeat(64),
    sourceKind: "filesystem" as const
  }));
  const source: any = {
    sourceId: "supervisor-admission-source-current",
    runId: session.runId,
    manifestHash,
    normContextIdentity: runNormContext.normContextIdentity,
    profileSelector: session.activeRunBinding!.profileSelector,
    profileSourceIdentity: session.activeRunBinding!.profileSourceIdentity,
    profileSourceFingerprint: session.activeRunBinding!.profileSourceFingerprint,
    profileSourceConfirmed: true,
    activeRunBinding: session.activeRunBinding,
    completionClaim: {
      recordId: "completion-claim-record",
      candidateIdentity: "completion-candidate",
      runId: session.runId,
      loopId: "loop-current",
      committedSequence: 1,
      roundStorageId: "round-current",
      roundNumber: 1,
      gateId: "gate-final",
      gateDecisionId: "decision-final",
      checkpointId: "checkpoint-final"
    },
    completionCandidate: {
      runId: session.runId,
      loopId: "loop-current",
      committedSequence: 1,
      roundStorageId: "round-current",
      roundNumber: 1,
      gateId: "gate-final",
      gateDecisionId: "decision-final",
      checkpointId: "checkpoint-final"
    },
    finalCheckpoint: {
      runId: session.runId,
      checkpointId: "checkpoint-final",
      kind: "final" as const,
      workspaceRevision,
      taskManifestHash: manifestHash
    },
    finalGate: {
      gateId: "gate-final",
      decisionId: "decision-final",
      checkpointId: "checkpoint-final",
      status: "continue_allowed" as const,
      selectedVerificationRecordIds: []
    },
    finalObservation: {
      observationId: "observation-final",
      runId: session.runId,
      manifestHash,
      normContextIdentity: runNormContext.normContextIdentity,
      completionClaimRecordId: "completion-claim-record",
      candidateIdentity: "completion-candidate",
      finalCheckpointId: "checkpoint-final",
      finalWorkspaceRevision: workspaceRevision,
      finalGateId: "gate-final",
      finalVerificationRecordIds: [],
      eligibility: "eligible" as const
    },
    evidenceTargetPlan: targetPlan,
    finalVerificationRecords: [],
    confirmedWorkspaceRevision: workspaceRevision,
    durableSourceFingerprint: "e".repeat(64),
    sourceStateFingerprint: "f".repeat(64)
  };
  const admissionRecord: any = {
    source,
    eligibility: { eligible: true },
    attempt: { attemptId: "admission-attempt" },
    result: {
      resultId: "admission-result",
      decision: "admitted" as const,
      admittedEvidencePointers: pointers,
      rejectedEvidenceItems: []
    },
    audit: { auditId: "admission-audit", status: "passed" as const }
  };
  const state: any = {
    workspaceRevision,
    source,
    admissionRecord,
    finalCheckpointRecord: {
      contract: "normproof.checkpoint_record",
      version: "2.1",
      runId: session.runId,
      checkpointId: "checkpoint-final",
      parentCheckpointId: "checkpoint-parent",
      kind: "final",
      workspaceRevision,
      taskManifestHash: manifestHash,
      createdAt: "2026-07-19T03:04:05.000Z",
      changedFileSummary: { changedCount: 0, pathIds: [] },
      evidencePointerIds: [],
      stalePolicy: { bindCheckpointId: true, bindWorkspaceRevision: true }
    }
  };
  const canonicalTask = {
    status: "ok" as const,
    task: taskManifest,
    manifestHash,
    taskFingerprint: canonicalProofTaskFingerprint(taskManifest, manifestHash)
  };
  const evaluateProof = vi.fn(evaluateCompiledRun);
  const services: any = {
    confirmOwnership: async () => ({ status: "ok" as const }),
    readCanonicalTask: vi.fn(async () => canonicalTask),
    captureCurrentState: vi.fn(async () => ({ status: "ok" as const, state })),
    createReader: () => async () => ({ content: "proof" }),
    evaluateProof
  };
  return {
    session,
    ownership,
    manifestHash,
    taskManifest,
    runNormContext,
    source,
    state,
    services
  };
}

describe("Supervisor proof publication candidate", () => {
  it("uses current canonical admission and leaves every durable byte unchanged", async () => {
    const runId = "run-proof-publication-candidate";
    const fixture = await createFinalObservationFixture(runId, [
      [process.execPath, "-e", "process.exit(0)"]
    ]);
    expect(await observeFinalCandidate(fixture.input)).toMatchObject({ status: "stored" });
    const session = createSession({
      sessionId: "session-proof-publication-candidate",
      runId,
      workspaceRoot: fixture.workspace,
      runRoot: fixture.input.runRoot,
      activeRunBinding: createActiveRunBinding({
        runId,
        manifestHash: fixture.input.manifestHash,
        normContext: fixture.input.expectedNormContext
      }),
      profileResourceRoot: fixture.input.profileResourceRoot,
      agentCommand: ["agent"]
    });
    const ownership = {
      runId,
      sessionId: session.sessionId,
      leaseToken: "9".repeat(64),
      childProcessId: process.pid
    };
    const taskManifest = parseTaskManifest(await readFile(fixture.manifestPath, "utf8"));
    expect(await executeSupervisorAdmission({ session, ownership })).toMatchObject({
      status: "stored",
      decision: "admitted"
    });
    const before = await directorySnapshot(fixture.input.runRoot);

    const result = await executeSupervisorProofPublicationCandidate({
      session,
      ownership,
      manifestPath: fixture.manifestPath,
      taskManifest,
      taskManifestHash: fixture.input.manifestHash,
      runNormContext: fixture.input.expectedNormContext,
      services: { confirmOwnership: async () => ({ status: "ok" }) }
    });

    if (result.status !== "ready") throw new Error(`unexpected result: ${JSON.stringify(result)}`);
    expect(result.status).toBe("ready");
    expect(result.candidate.ledger.runId).toBe(runId);
    const checkpoint = await loadCheckpointRecord(
      fixture.input.runRoot,
      result.candidate.finalProofSummary.checkpointId,
      runId
    );
    if (checkpoint.status !== "ok") throw new Error(checkpoint.message);
    expect(result.candidate.ledger.generatedAt).toBe(checkpoint.record.createdAt);
    expect(result.candidate.artifacts.verdict.bytes.endsWith("\n")).toBe(true);
    expect(result.candidate.artifacts.ledger.bytes.endsWith("\n")).toBe(true);
    expect(await directorySnapshot(fixture.input.runRoot)).toEqual(before);
  }, 30_000);

  it("constructs one audited integrated candidate and confirms freshness twice", async () => {
    const setup = await setupCandidate();
    const result = await executeSupervisorProofPublicationCandidate({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: setup.services
    });

    expect(result.status).toBe("ready");
    expect(setup.services.evaluateProof).toHaveBeenCalledTimes(2);
    expect(setup.services.captureCurrentState).toHaveBeenCalledTimes(2);
    expect(setup.services.readCanonicalTask).toHaveBeenCalledTimes(2);
    if (result.status !== "ready") throw new Error("expected ready candidate");
    expect(result.candidate.ledger.generatedAt).toBe("2026-07-19T03:04:05.000Z");
    expect(JSON.stringify(result)).not.toContain("proof_preview");
    expect(JSON.stringify(result)).not.toContain("baseline");
    expect(JSON.stringify(result)).not.toContain("delta");
    expect(result.durableMutationPerformed).toBe(false);
    expect(result.proofArtifactsWritten).toBe(false);
  });

  it("discards candidate content when canonical state becomes stale", async () => {
    const setup = await setupCandidate();
    setup.services.captureCurrentState
      .mockResolvedValueOnce({ status: "ok", state: setup.state })
      .mockResolvedValueOnce({
        status: "ok",
        state: {
          ...setup.state,
          source: { ...setup.source, sourceStateFingerprint: "0".repeat(64) }
        }
      });
    const result = await executeSupervisorProofPublicationCandidate({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: setup.services
    });

    expect(result.status).toBe("stale");
    expect("candidate" in result).toBe(false);
  });

  it("discards candidate content for every bound freshness identity change", async () => {
    const mutations: Array<(state: any) => void> = [
      (state) => { state.workspaceRevision.dirtyDiffHash = "0".repeat(64); },
      (state) => { state.source.normContextIdentity = "changed-context"; },
      (state) => { state.source.finalObservation.observationId = "changed-observation"; },
      (state) => { state.finalCheckpointRecord.createdAt = "2026-07-19T03:04:06.000Z"; },
      (state) => { state.source.finalGate.decisionId = "changed-decision"; },
      (state) => { state.admissionRecord.result.resultId = "changed-result"; }
    ];
    for (const mutate of mutations) {
      const setup = await setupCandidate();
      const changed = structuredClone(setup.state);
      mutate(changed);
      setup.services.captureCurrentState
        .mockResolvedValueOnce({ status: "ok", state: setup.state })
        .mockResolvedValueOnce({ status: "ok", state: changed });
      const result = await executeSupervisorProofPublicationCandidate({
        session: setup.session,
        ownership: setup.ownership,
        manifestPath: "/workspace/task.json",
        taskManifest: setup.taskManifest,
        taskManifestHash: setup.manifestHash,
        runNormContext: setup.runNormContext,
        services: setup.services
      });
      expect(result.status).toBe("stale");
      expect("candidate" in result).toBe(false);
    }
  });

  it("rejects mismatched canonical final bindings before Proof Kernel", async () => {
    const setup = await setupCandidate();
    const changed = structuredClone(setup.state);
    changed.source.finalObservation.finalGateId = "different-gate";
    setup.services.captureCurrentState.mockResolvedValue({ status: "ok", state: changed });

    const result = await executeSupervisorProofPublicationCandidate({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: setup.services
    });

    expect(result.status).toBe("failed");
    expect(setup.services.evaluateProof).not.toHaveBeenCalled();
  });

  it("blocks historical and aggregate-only admission before Proof Kernel", async () => {
    for (const variant of ["historical", "aggregate"] as const) {
      const setup = await setupCandidate();
      const admissionRecord = structuredClone(setup.state.admissionRecord);
      if (variant === "historical") admissionRecord.source.sourceId = "historical-source";
      if (variant === "aggregate") {
        admissionRecord.result.admittedEvidencePointers = admissionRecord.result.admittedEvidencePointers.map(
          (pointer: any) => ({ ...pointer, normalizedPath: null, sourceKind: "command" as const })
        );
      }
      setup.services.captureCurrentState.mockResolvedValue({
        status: "ok",
        state: { ...setup.state, admissionRecord }
      });
      const result = await executeSupervisorProofPublicationCandidate({
        session: setup.session,
        ownership: setup.ownership,
        manifestPath: "/workspace/task.json",
        taskManifest: setup.taskManifest,
        taskManifestHash: setup.manifestHash,
        runNormContext: setup.runNormContext,
        services: setup.services
      });

      expect(result.status).toBe("blocked");
      expect("candidate" in result).toBe(false);
      expect(setup.services.evaluateProof).not.toHaveBeenCalled();
    }
  });

  it("preserves bounded canonical corruption without candidate content", async () => {
    const setup = await setupCandidate();
    setup.services.captureCurrentState.mockResolvedValue({
      status: "failed",
      reason: "checkpoint_manifest_mismatch",
      message: "unbounded internal detail",
      canonicalDurableStateInvalid: true
    });
    const result = await executeSupervisorProofPublicationCandidate({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: setup.services
    });

    expect(result.status).toBe("failed");
    expect(result).toMatchObject({ reason: "checkpoint_manifest_mismatch" });
    expect(JSON.stringify(result)).not.toContain("unbounded internal detail");
    expect("candidate" in result).toBe(false);
  });
});
