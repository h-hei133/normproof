import { readFile, readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  executeSupervisorProofPreview,
  proofPreviewIdentity,
  proofPreviewDurableFailureRequiresQuarantine
} from "../../../src/adapters/cli-supervisor/proof-preview/execution.js";
import { executeSupervisorAdmission } from "../../../src/adapters/cli-supervisor/supervisor-admission/execution.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import { observeFinalCandidate } from "../../../src/runtime/final-candidate-observation/index.js";
import {
  buildSupervisorEvidenceTargetPlan
} from "../../../src/runtime/supervisor-evidence-admission/index.js";
import { resolveRunNormContext } from "../../../src/runtime/run-norm-context/index.js";
import {
  buildProofPreviewTask,
  evaluateProofPreviewPair,
  proofPreviewTaskFingerprint,
  type ProofPreviewPair
} from "../../../src/runtime/proof-preview/index.js";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";
import { createFinalObservationFixture } from "../../runtime/final-candidate-observation/fixture.js";

async function directorySnapshot(root: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  async function visit(path: string): Promise<void> {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const absolute = join(path, entry.name);
      if (entry.isDirectory()) {
        await visit(absolute);
      } else if (entry.isFile()) {
        result[relative(root, absolute).replaceAll("\\", "/")] = (
          await readFile(absolute)
        ).toString("base64");
      }
    }
  }
  if ((await stat(root)).isDirectory()) await visit(root);
  return result;
}

function expectSorted(values: readonly string[]): void {
  expect(values).toEqual([...values].sort((left, right) => left.localeCompare(right)));
}

async function syntheticPreview() {
  const manifestHash = "d".repeat(64);
  const taskManifest = parseTaskManifest(JSON.stringify({
    version: "0.5",
    taskId: "run_synthetic_preview",
    mode: "software-dev",
    goal: "Preview one admitted evidence pointer.",
    workspace: ".",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [["node", "--version"]]
    }
  }));
  const runNormContext = await resolveRunNormContext({
    manifest: taskManifest,
    manifestHash
  });
  const targetPlan = buildSupervisorEvidenceTargetPlan(runNormContext);
  const session = createSession({
    sessionId: "session_synthetic_preview",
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
    leaseToken: "f".repeat(64),
    childProcessId: process.pid
  };
  const sourceId = `supervisor_admission_source_${"e".repeat(64)}`;
  const state = {
    workspaceRevision: { headSha: "abcdef1", dirtyDiffHash: "1".repeat(64) },
    sourceId,
    evidenceTargetPlanFingerprint: targetPlan.fingerprint,
    requiredEvidenceTargets: targetPlan.requiredEvidenceTargets,
    admission: {
      sourceId,
      eligibility: "eligible" as const,
      decision: "admitted" as const,
      auditStatus: "passed" as const,
      attemptId: "evidence_admission_attempt_one",
      resultId: "evidence_admission_result_one",
      auditId: "evidence_admission_audit_one",
      admittedEvidencePointers: [{
        disposition: "admitted" as const,
        admittedEvidencePointerId: "admitted_pointer_one",
        sourceCandidateId: "candidate_one",
        targetEvidenceId: "verification_output",
        sourceIdentity: "source_one",
        normalizedPath: "verification/check/record/stdout.txt",
        authority: "A0" as const,
        byteSize: 5,
        hashStrategy: "sha256" as const,
        hashValue: "a".repeat(64),
        sourceKind: "filesystem" as const
      }],
      rejectedEvidenceCount: 0
    }
  };
  const proofVerdict = {
    runId: session.runId,
    status: "not_proven" as const,
    obligations: [],
    evidence: [],
    summary: "preview"
  };
  const canonicalTask = buildProofPreviewTask(taskManifest);
  const taskFingerprint = proofPreviewTaskFingerprint(canonicalTask, manifestHash);
  const pair = {
    pairId: `proof_preview_pair_${"9".repeat(64)}`,
    baselineRunInputsFingerprint: `proof_preview_inputs_${"6".repeat(64)}`,
    integratedRunInputsFingerprint: `proof_preview_inputs_${"7".repeat(64)}`,
    compiledObligationsFingerprint: runNormContext.compiledObligationsFingerprint,
    taskFingerprint,
    baselineProof: { verdict: proofVerdict, compiledObligations: runNormContext.compiledObligations },
    integratedProof: { verdict: proofVerdict, compiledObligations: runNormContext.compiledObligations },
    baselineLedgerPreview: { runId: session.runId },
    integratedLedgerPreview: { runId: session.runId },
    delta: {
      newlySatisfiedObligationIds: [],
      stillOpenObligationIds: [],
      regressedObligationIds: []
    }
  } as unknown as ProofPreviewPair;
  const canonicalTaskRead = {
    status: "ok" as const,
    task: canonicalTask,
    manifestHash,
    taskFingerprint
  };
  return {
    session,
    ownership,
    taskManifest,
    manifestHash,
    runNormContext,
    state,
    pair,
    canonicalTaskRead,
    previewServices: {
      readCanonicalTask: async () => canonicalTaskRead
    }
  };
}

describe("Supervisor proof preview", () => {
  it("includes the task fingerprint in final preview identity", () => {
    const input = {
      projectionId: "projection_one",
      pairId: "pair_one",
      sourceId: "source_one",
      attemptId: "attempt_one",
      resultId: "result_one",
      auditId: "audit_one",
      normContextIdentity: "context_one",
      compiledObligationsFingerprint: "compiled_one",
      taskFingerprint: "task_one",
      workspaceRevision: { headSha: "abcdef1", dirtyDiffHash: "1".repeat(64) }
    };

    expect(proofPreviewIdentity({ ...input, taskFingerprint: "task_two" }))
      .not.toBe(proofPreviewIdentity(input));
  });

  it("quarantines canonical corruption but not transient projection freshness failures", () => {
    for (const reason of [
      "repair_control_snapshot_changed",
      "supervisor_admission_workspace_changed",
      "supervisor_admission_workspace_unavailable"
    ]) {
      expect(proofPreviewDurableFailureRequiresQuarantine(reason)).toBe(false);
    }
    expect(proofPreviewDurableFailureRequiresQuarantine("checkpoint_manifest_mismatch")).toBe(true);
  });

  it("blocks before any proof work when configuration or ownership is missing", async () => {
    const evaluatePair = vi.fn();
    const unconfigured = await executeSupervisorProofPreview({
      session: createSession({ agentCommand: ["agent"] }),
      ownership: null,
      services: { evaluatePair }
    });
    expect(unconfigured).toMatchObject({
      operation: "proof_preview",
      status: "blocked",
      reason: "not_configured",
      mutationPerformed: false,
      proofArtifactsWritten: false,
      finalizationAllowed: false
    });

    const configured = createSession({
      sessionId: "session_preview_missing_ownership",
      runId: "run_preview_missing_ownership",
      agentCommand: ["agent"],
      workspaceRoot: "/workspace",
      runRoot: "/workspace/.normproof/runs/run_preview_missing_ownership",
      activeRunBinding: {
        runId: "run_preview_missing_ownership",
        manifestHash: "a".repeat(64),
        normContextIdentity: "b".repeat(64),
        profileSelector: "software-completion",
        profileSourceFingerprint: "c".repeat(64),
        profileSourceIdentity: "profile_source",
        allowedCommandIds: [],
        requiredFinalCommandIds: []
      },
      profileResourceRoot: "/profiles"
    });
    const missingOwnership = await executeSupervisorProofPreview({
      session: configured,
      ownership: null,
      taskManifestHash: "a".repeat(64),
      services: { evaluatePair }
    });
    expect(missingOwnership).toMatchObject({
      status: "blocked",
      reason: "ownership_missing"
    });
    const mismatchedOwnership = await executeSupervisorProofPreview({
      session: configured,
      ownership: {
        runId: configured.runId,
        sessionId: "session_preview_other",
        leaseToken: "a".repeat(64),
        childProcessId: process.pid
      },
      services: { evaluatePair }
    });
    expect(mismatchedOwnership).toMatchObject({
      status: "blocked",
      reason: "ownership_mismatch"
    });
    expect(evaluatePair).not.toHaveBeenCalled();
  });

  it("blocks an already invalid durable session before proof work", async () => {
    const setup = await syntheticPreview();
    const evaluatePair = vi.fn();
    const result = await executeSupervisorProofPreview({
      session: {
        ...setup.session,
        durableStateValid: false,
        durableStateInvalidReason: "prior_corruption",
        mutationsBlocked: true
      },
      ownership: setup.ownership,
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        confirmOwnership: async () => ({ status: "ok" }),
        evaluatePair
      }
    });

    expect(result).toMatchObject({
      status: "blocked",
      reason: "durable_state_invalid",
      quarantineRequired: false
    });
    expect(evaluatePair).not.toHaveBeenCalled();
  });

  it("marks canonical durable corruption for session quarantine", async () => {
    const setup = await syntheticPreview();
    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        ...setup.previewServices,
        confirmOwnership: async () => ({ status: "ok" }),
        captureCurrentState: async () => ({
          status: "failed",
          reason: "canonical_projection_invalid",
          message: "durable bytes are invalid",
          canonicalDurableStateInvalid: true
        })
      }
    });

    expect(result).toMatchObject({
      status: "failed",
      reason: "durable_state_invalid",
      quarantineRequired: true,
      proofArtifactsWritten: false,
      finalizationAllowed: false
    });
  });

  it("keeps transient durable projection failures session-neutral", async () => {
    const setup = await syntheticPreview();
    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        ...setup.previewServices,
        confirmOwnership: async () => ({ status: "ok" }),
        captureCurrentState: async () => ({
          status: "failed",
          reason: "repair_control_snapshot_changed",
          message: "canonical files changed during preview",
          canonicalDurableStateInvalid: false
        })
      }
    });

    expect(result).toMatchObject({
      status: "stale",
      reason: "preview_became_stale",
      quarantineRequired: false,
      proofArtifactsWritten: false,
      finalizationAllowed: false
    });
  });

  it("evaluates the current admission in memory and leaves durable bytes unchanged", async () => {
    const runId = "run_supervisor_proof_preview";
    const fixture = await createFinalObservationFixture(runId, [
      [process.execPath, "-e", "process.exit(0)"]
    ]);
    expect(await observeFinalCandidate(fixture.input)).toMatchObject({ status: "stored" });
    const session = createSession({
      sessionId: "session_supervisor_proof_preview",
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
      leaseToken: "a".repeat(64),
      childProcessId: process.pid
    };
    const taskManifest = parseTaskManifest(await readFile(fixture.manifestPath, "utf8"));
    const beforeBlocked = await directorySnapshot(fixture.input.runRoot);
    expect(await executeSupervisorProofPreview({
      session,
      ownership,
      manifestPath: fixture.manifestPath,
      taskManifest,
      taskManifestHash: fixture.input.manifestHash,
      runNormContext: fixture.input.expectedNormContext,
      services: {
        confirmOwnership: async () => ({ status: "ok" })
      }
    })).toMatchObject({
      status: "blocked",
      reason: "current_admission_absent",
      mutationPerformed: false,
      proofArtifactsWritten: false
    });
    expect(await directorySnapshot(fixture.input.runRoot)).toEqual(beforeBlocked);
    expect(await executeSupervisorAdmission({ session, ownership })).toMatchObject({
      status: "stored",
      decision: "admitted"
    });
    const before = await directorySnapshot(fixture.input.runRoot);

    const result = await executeSupervisorProofPreview({
      session,
      ownership,
      manifestPath: fixture.manifestPath,
      taskManifest,
      taskManifestHash: fixture.input.manifestHash,
      runNormContext: fixture.input.expectedNormContext,
      services: {
        confirmOwnership: async () => ({ status: "ok" })
      }
    });

    expect(result).toMatchObject({
      operation: "proof_preview",
      status: "evaluated",
      reason: null,
      runId,
      projectedEvidenceCount: 3,
      blockedEvidenceCount: 0,
      previewAuditStatus: "passed",
      mutationPerformed: false,
      proofArtifactsWritten: false,
      finalizationAllowed: false
    });
    expect(result.previewId).toMatch(/^proof_preview_[a-f0-9]{64}$/);
    expect(result.admissionSourceId).toMatch(/^supervisor_admission_source_/);
    expect(result.admissionAttemptId).toMatch(/^evidence_admission_attempt_/);
    expect(result.baselineVerdictStatus).not.toBeNull();
    expect(result.integratedVerdictStatus).not.toBeNull();
    expectSorted(result.newlySatisfiedObligationIds);
    expectSorted(result.stillOpenObligationIds);
    expectSorted(result.regressedObligationIds);
    expect(await directorySnapshot(fixture.input.runRoot)).toEqual(before);
  }, 30_000);

  it("blocks every invalid admission gate before proof evaluation", async () => {
    const setup = await syntheticPreview();
    const cases = [
      ["current_admission_absent", { ...setup.state, admission: null }],
      ["admission_not_eligible", {
        ...setup.state,
        admission: { ...setup.state.admission!, eligibility: "ineligible" as const }
      }],
      ["admission_not_fully_admitted", {
        ...setup.state,
        admission: { ...setup.state.admission!, decision: "partial" as const }
      }],
      ["admission_not_fully_admitted", {
        ...setup.state,
        admission: { ...setup.state.admission!, decision: "rejected" as const }
      }],
      ["admission_audit_invalid", {
        ...setup.state,
        admission: { ...setup.state.admission!, auditStatus: "failed" as const }
      }],
      ["projection_invalid", {
        ...setup.state,
        admission: { ...setup.state.admission!, admittedEvidencePointers: [] }
      }],
      ["projection_invalid", {
        ...setup.state,
        evidenceTargetPlanFingerprint: "0".repeat(64)
      }],
      ["projection_invalid", {
        ...setup.state,
        admission: {
          ...setup.state.admission!,
          admittedEvidencePointers: setup.state.admission!.admittedEvidencePointers.map((pointer) => ({
            ...pointer,
            normalizedPath: null
          }))
        }
      }],
      ["projection_invalid", {
        ...setup.state,
        admission: {
          ...setup.state.admission!,
          admittedEvidencePointers: setup.state.admission!.admittedEvidencePointers.map((pointer) => ({
            ...pointer,
            targetEvidenceId: "checkpoint"
          }))
        }
      }]
    ] as const;

    for (const [reason, state] of cases) {
      const evaluatePair = vi.fn();
      const result = await executeSupervisorProofPreview({
        session: setup.session,
        ownership: setup.ownership,
        manifestPath: "/workspace/task.json",
        taskManifest: setup.taskManifest,
        taskManifestHash: setup.manifestHash,
        runNormContext: setup.runNormContext,
        services: {
          ...setup.previewServices,
          confirmOwnership: async () => ({ status: "ok" }),
          captureCurrentState: async () => ({ status: "ok", state }),
          createReader: () => async () => ({ content: "proof" }),
          evaluatePair
        }
      });
      expect(result).toMatchObject({ status: "blocked", reason });
      expect(evaluatePair).not.toHaveBeenCalled();
    }
  });

  it("discards evaluated output when freshness identities change", async () => {
    const setup = await syntheticPreview();
    const finalStates = [
      {
        ...setup.state,
        workspaceRevision: { ...setup.state.workspaceRevision, dirtyDiffHash: "2".repeat(64) }
      },
      { ...setup.state, sourceId: `supervisor_admission_source_${"3".repeat(64)}` },
      {
        ...setup.state,
        admission: { ...setup.state.admission!, attemptId: "evidence_admission_attempt_two" }
      },
      {
        ...setup.state,
        admission: { ...setup.state.admission!, resultId: "evidence_admission_result_two" }
      },
      {
        ...setup.state,
        admission: { ...setup.state.admission!, auditId: "evidence_admission_audit_two" }
      },
      { ...setup.state, evidenceTargetPlanFingerprint: "4".repeat(64) }
    ];

    for (const finalState of finalStates) {
      const captureCurrentState = vi.fn()
        .mockResolvedValueOnce({ status: "ok", state: setup.state })
        .mockResolvedValueOnce({ status: "ok", state: finalState });
      const evaluatePair = vi.fn(evaluateProofPreviewPair);
      const result = await executeSupervisorProofPreview({
        session: setup.session,
        ownership: setup.ownership,
        manifestPath: "/workspace/task.json",
        taskManifest: setup.taskManifest,
        taskManifestHash: setup.manifestHash,
        runNormContext: setup.runNormContext,
        services: {
          ...setup.previewServices,
          confirmOwnership: async () => ({ status: "ok" }),
          captureCurrentState,
          createReader: () => async () => ({ content: "proof" }),
          evaluatePair
        }
      });
      expect(result).toMatchObject({
        status: "stale",
        reason: "preview_became_stale",
        baselineVerdictStatus: null,
        integratedVerdictStatus: null
      });
      expect(evaluatePair).toHaveBeenCalledTimes(1);
      expect(captureCurrentState).toHaveBeenCalledTimes(2);
    }
  });

  it("uses only validated data after audit when the evaluated pair is later mutated", async () => {
    const setup = await syntheticPreview();
    let evaluatedPair: ProofPreviewPair | null = null;
    let expectedBaseline: ProofPreviewPair["baselineProof"]["verdict"]["status"] | null = null;
    let expectedIntegrated: ProofPreviewPair["integratedProof"]["verdict"]["status"] | null = null;
    let taskReadCount = 0;
    const evaluatePair = vi.fn(async (...args: Parameters<typeof evaluateProofPreviewPair>) => {
      evaluatedPair = await evaluateProofPreviewPair(...args);
      return evaluatedPair;
    });
    const readCanonicalTask = vi.fn(async () => {
      taskReadCount += 1;
      if (taskReadCount === 2 && evaluatedPair !== null) {
        expectedBaseline = evaluatedPair.baselineProof.verdict.status;
        expectedIntegrated = evaluatedPair.integratedProof.verdict.status;
        evaluatedPair.baselineProof.verdict.status = expectedBaseline === "failed" ? "proven" : "failed";
        evaluatedPair.integratedProof.verdict.status = expectedIntegrated === "failed" ? "proven" : "failed";
      }
      return setup.canonicalTaskRead;
    });

    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        confirmOwnership: async () => ({ status: "ok" }),
        readCanonicalTask,
        captureCurrentState: async () => ({ status: "ok", state: setup.state }),
        createReader: () => async () => ({ content: "proof" }),
        evaluatePair
      }
    });

    expect(result).toMatchObject({
      status: "evaluated",
      previewAuditStatus: "passed",
      baselineVerdictStatus: expectedBaseline,
      integratedVerdictStatus: expectedIntegrated,
      proofArtifactsWritten: false,
      finalizationAllowed: false
    });
    expect(evaluatePair).toHaveBeenCalledTimes(1);
    expect(readCanonicalTask).toHaveBeenCalledTimes(2);
  });

  it("blocks invalid evidence before evaluation and discards sources changed during evaluation", async () => {
    const setup = await syntheticPreview();
    const evaluatePair = vi.fn().mockResolvedValue(setup.pair);
    let result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        ...setup.previewServices,
        confirmOwnership: async () => ({ status: "ok" }),
        captureCurrentState: async () => ({ status: "ok", state: setup.state }),
        createReader: () => async () => ({ content: null, error: "hash_mismatch" }),
        evaluatePair
      }
    });
    expect(result).toMatchObject({ status: "blocked", reason: "evidence_source_invalid" });
    expect(evaluatePair).not.toHaveBeenCalled();

    let readCount = 0;
    result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        ...setup.previewServices,
        confirmOwnership: async () => ({ status: "ok" }),
        captureCurrentState: async () => ({ status: "ok", state: setup.state }),
        createReader: () => async () => {
          readCount += 1;
          return readCount === 1
            ? { content: "proof" }
            : { content: null, error: "hash_mismatch" };
        },
        evaluatePair
      }
    });
    expect(result).toMatchObject({ status: "blocked", reason: "evidence_source_invalid" });
    expect(evaluatePair).toHaveBeenCalledTimes(1);
  });

  it("latches an evidence failure observed inside Proof Kernel evaluation", async () => {
    const setup = await syntheticPreview();
    let readCount = 0;
    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        ...setup.previewServices,
        confirmOwnership: async () => ({ status: "ok" }),
        captureCurrentState: async () => ({ status: "ok", state: setup.state }),
        createReader: () => async () => {
          readCount += 1;
          return readCount === 2
            ? { content: null, error: "evidence_hash_mismatch" }
            : { content: "proof" };
        },
        evaluatePair: async ({ integratedRunInputs, reader }) => {
          const pointer = integratedRunInputs.evidences?.verification_output;
          if (pointer === undefined) throw new Error("projected pointer missing");
          expect(await reader(pointer)).toEqual({
            content: null,
            error: "evidence_hash_mismatch"
          });
          return setup.pair;
        }
      }
    });

    expect(result).toMatchObject({
      status: "blocked",
      reason: "evidence_source_invalid",
      proofArtifactsWritten: false,
      finalizationAllowed: false
    });
    expect(readCount).toBeGreaterThanOrEqual(2);
  });

  it("rejects a source that becomes invalid while the semantic audit completes", async () => {
    const setup = await syntheticPreview();
    let readCount = 0;
    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        ...setup.previewServices,
        confirmOwnership: async () => ({ status: "ok" }),
        captureCurrentState: async () => ({ status: "ok", state: setup.state }),
        createReader: () => async () => {
          readCount += 1;
          return readCount < 5
            ? { content: "proof" }
            : { content: null, error: "evidence_hash_mismatch" };
        },
        evaluatePair: async (input) => evaluateProofPreviewPair({
          ...input,
          reader: async () => ({ content: "proof" })
        })
      }
    });

    expect(readCount).toBe(5);
    expect(result).toMatchObject({
      status: "blocked",
      reason: "evidence_source_invalid",
      proofArtifactsWritten: false,
      finalizationAllowed: false
    });
  });

  it("returns a bounded failed result when Proof Kernel evaluation throws", async () => {
    const setup = await syntheticPreview();
    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        ...setup.previewServices,
        confirmOwnership: async () => ({ status: "ok" }),
        captureCurrentState: async () => ({ status: "ok", state: setup.state }),
        createReader: () => async () => ({ content: "proof" }),
        evaluatePair: async () => { throw new Error("raw internal failure"); }
      }
    });

    expect(result).toMatchObject({
      status: "failed",
      reason: "proof_evaluation_failed",
      previewId: null,
      baselineVerdictStatus: null,
      integratedVerdictStatus: null
    });
    expect(JSON.stringify(result)).not.toContain("raw internal failure");
  });

  it("rejects supplied task values that differ from canonical manifest bytes", async () => {
    const setup = await syntheticPreview();
    const variants = [
      { ...setup.taskManifest, goal: "Changed goal." },
      { ...setup.taskManifest, allowsMutation: false },
      {
        ...setup.taskManifest,
        verification: { required: true, commands: [["npm", "test"]] }
      },
      { ...setup.taskManifest, normProfile: "paper-writing" },
      {
        ...setup.taskManifest,
        constraints: { forbiddenPaths: ["private/**"] }
      }
    ];

    for (const taskManifest of variants) {
      const evaluatePair = vi.fn().mockResolvedValue(setup.pair);
      const result = await executeSupervisorProofPreview({
        session: setup.session,
        ownership: setup.ownership,
        manifestPath: "/workspace/task.json",
        taskManifest,
        taskManifestHash: setup.manifestHash,
        runNormContext: setup.runNormContext,
        services: {
          confirmOwnership: async () => ({ status: "ok" }),
          readCanonicalTask: async () => setup.canonicalTaskRead,
          captureCurrentState: async () => ({ status: "ok", state: setup.state }),
          createReader: () => async () => ({ content: "proof" }),
        evaluatePair
        }
      });

      expect(result).toMatchObject({ status: "blocked", reason: "projection_invalid" });
      expect(evaluatePair).not.toHaveBeenCalled();
    }
  });

  it("returns stale when canonical task identity changes during evaluation", async () => {
    const setup = await syntheticPreview();
    const changedTask = buildProofPreviewTask({ ...setup.taskManifest, goal: "Changed goal." });
    const changedHash = "8".repeat(64);
    const readCanonicalTask = vi.fn()
      .mockResolvedValueOnce(setup.canonicalTaskRead)
      .mockResolvedValueOnce({
        status: "ok",
        task: changedTask,
        manifestHash: changedHash,
        taskFingerprint: proofPreviewTaskFingerprint(changedTask, changedHash)
      });
    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        confirmOwnership: async () => ({ status: "ok" }),
        readCanonicalTask,
        captureCurrentState: async () => ({ status: "ok", state: setup.state }),
        createReader: () => async () => ({ content: "proof" }),
        evaluatePair: evaluateProofPreviewPair
      }
    });

    expect(result).toMatchObject({
      status: "stale",
      reason: "preview_became_stale",
      quarantineRequired: false,
      previewId: null
    });
    expect(readCanonicalTask).toHaveBeenCalledTimes(2);
  });

  it("quarantines canonical task fingerprint metadata corruption", async () => {
    const setup = await syntheticPreview();
    const evaluatePair = vi.fn();
    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        confirmOwnership: async () => ({ status: "ok" }),
        readCanonicalTask: async () => ({
          ...setup.canonicalTaskRead,
          taskFingerprint: "forged_task_fingerprint"
        }),
        evaluatePair
      }
    });

    expect(result).toMatchObject({
      status: "failed",
      reason: "durable_state_invalid",
      canonicalDurableFailureReason: "canonical_task_fingerprint_mismatch",
      quarantineRequired: true
    });
    expect(evaluatePair).not.toHaveBeenCalled();
  });

  it("preserves final canonical corruption reason for quarantine", async () => {
    const setup = await syntheticPreview();
    const readCanonicalTask = vi.fn()
      .mockResolvedValueOnce(setup.canonicalTaskRead)
      .mockResolvedValueOnce({
        status: "failed",
        reason: "canonical_manifest_invalid"
      });
    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        confirmOwnership: async () => ({ status: "ok" }),
        readCanonicalTask,
        captureCurrentState: async () => ({ status: "ok", state: setup.state }),
        createReader: () => async () => ({ content: "proof" }),
        evaluatePair: evaluateProofPreviewPair
      }
    });

    expect(result).toMatchObject({
      status: "failed",
      reason: "durable_state_invalid",
      canonicalDurableFailureReason: "canonical_manifest_invalid",
      quarantineRequired: true,
      proofArtifactsWritten: false,
      finalizationAllowed: false
    });
  });

  it("preserves final durable projection corruption reason for quarantine", async () => {
    const setup = await syntheticPreview();
    const captureCurrentState = vi.fn()
      .mockResolvedValueOnce({ status: "ok", state: setup.state })
      .mockResolvedValueOnce({
        status: "failed",
        reason: "canonical_projection_invalid",
        message: "internal durable detail",
        canonicalDurableStateInvalid: true
      });
    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        ...setup.previewServices,
        confirmOwnership: async () => ({ status: "ok" }),
        captureCurrentState,
        createReader: () => async () => ({ content: "proof" }),
        evaluatePair: evaluateProofPreviewPair
      }
    });

    expect(result).toMatchObject({
      status: "failed",
      reason: "durable_state_invalid",
      canonicalDurableFailureReason: "canonical_projection_invalid",
      quarantineRequired: true,
      proofArtifactsWritten: false,
      finalizationAllowed: false
    });
    expect(result.message).not.toContain("internal durable detail");
  });

  it("blocks multi-command aggregate-only admission before Proof Kernel invocation", async () => {
    const setup = await syntheticPreview();
    const admittedEvidencePointers = setup.state.requiredEvidenceTargets.map((target, index) => ({
      disposition: "admitted" as const,
      admittedEvidencePointerId: `aggregate_pointer_${index}`,
      sourceCandidateId: `aggregate_candidate_${index}`,
      targetEvidenceId: target.evidenceId,
      sourceIdentity: `aggregate_source_${index}`,
      normalizedPath: null,
      authority: target.requiredAuthority,
      byteSize: 10,
      hashStrategy: "sha256" as const,
      hashValue: "a".repeat(64),
      sourceKind: "command" as const
    }));
    const evaluatePair = vi.fn();
    const result = await executeSupervisorProofPreview({
      session: setup.session,
      ownership: setup.ownership,
      manifestPath: "/workspace/task.json",
      taskManifest: setup.taskManifest,
      taskManifestHash: setup.manifestHash,
      runNormContext: setup.runNormContext,
      services: {
        confirmOwnership: async () => ({ status: "ok" }),
        readCanonicalTask: async () => setup.canonicalTaskRead,
        captureCurrentState: async () => ({
          status: "ok",
          state: {
            ...setup.state,
            admission: { ...setup.state.admission!, admittedEvidencePointers }
          }
        }),
        evaluatePair
      }
    });

    expect(result).toMatchObject({ status: "blocked", reason: "projection_invalid" });
    expect(evaluatePair).not.toHaveBeenCalled();
  });
});
