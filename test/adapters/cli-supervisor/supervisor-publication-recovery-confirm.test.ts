import { mkdtemp, readdir, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import { confirmApplicationCurrentPublicationDurability } from "../../../src/adapters/cli-supervisor/proof-publication/application.js";
import {
  confirmDurableCurrentPublication,
  proofPublicationOperations,
  publishProofPublication
} from "../../../src/runtime/proof-publication-store/internal.js";
import {
  acquireSessionLease,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import { identityFromCanonicalValue } from "../../../src/core/canonical-json.js";
import { buildProofLedger } from "../../../src/core/proof-ledger.js";
import { buildImmutableRunInputs } from "../../../src/core/run-inputs/index.js";
import { evaluateCompiledRun } from "../../../src/engine/proof/norm-engine.js";
import type { CompiledObligationDocument } from "../../../src/engine/proof/compiled-obligations.js";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import {
  fingerprintRunNormValue,
  type RunNormContext
} from "../../../src/runtime/run-norm-context/model.js";
import { executeSupervisorRecoverPublication } from "../../../src/adapters/cli-supervisor/proof-publication/execution.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import * as sealedInputs from "../../../src/adapters/cli-supervisor/proof-publication/sealed-inputs.js";
import * as production from "../../../src/runtime/proof-publication-store/production.js";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
  vi.restoreAllMocks();
});

const createdAt = "2026-07-19T04:05:06.000Z";
function baseIdentity(taskId = "run-recovery-confirm") {
  const task = {
    version: "0.5",
    taskId,
    mode: "software-dev",
    goal: "Recovery final confirmation.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: false, commands: [] }
  } as TaskManifest;
  const runInputs = buildImmutableRunInputs({
    runId: taskId,
    taskText: task.goal,
    taskAllowsMutation: true,
    evidences: {}
  });
  const compiled = {
    profile: { id: "software-completion", version: "current" },
    obligations: [],
    sourceSummary: { "norm-profile": 0 }
  } as CompiledObligationDocument;
  const manifestHash = "a".repeat(64);
  return {
    identityFields: {
      runId: taskId,
      manifestHash,
      canonicalTaskFingerprint: identityFromCanonicalValue("canonical-proof-task", {
        manifestHash,
        task
      }),
      normContextIdentity: "norm-context-a",
      compiledObligationsFingerprint: fingerprintRunNormValue(compiled),
      profileSourceIdentity: "profile-source-a",
      profileSourceFingerprint: "d".repeat(64),
      workspaceRevision: { headSha: "e".repeat(40), dirtyDiffHash: "f".repeat(64) },
      completionClaimIdentity: "claim-a",
      completionCandidateIdentity: "candidate-a",
      finalObservationIdentity: "observation-a",
      finalCheckpointIdentity: "checkpoint-final",
      finalCheckpointCreatedAt: createdAt,
      finalGateIdentity: "gate-a",
      finalDecisionIdentity: "decision-a",
      admissionSourceIdentity: "admission-source-a",
      admissionAttemptIdentity: "admission-attempt-a",
      admissionResultIdentity: "admission-result-a",
      admissionAuditIdentity: "admission-audit-a",
      evidenceTargetPlanFingerprint: "1".repeat(64),
      integratedRunInputsFingerprint: fingerprintRunNormValue(runInputs)
    },
    runInputs,
    compiledObligations: compiled,
    task,
    reader: async () => ({ content: null, error: "missing" as const }),
    finalCheckpoint: { checkpointId: "checkpoint-final", createdAt }
  };
}

function runNormContextFor(fields: ReturnType<typeof baseIdentity>): RunNormContext {
  return {
    runId: fields.task.taskId,
    manifestHash: fields.identityFields.manifestHash,
    profile: {
      id: "software-completion",
      version: "current",
      sourceSelector: "software-completion",
      sourceFingerprint: fields.identityFields.profileSourceFingerprint,
      sourceIdentity: "norm-packs/software-completion/profile.json"
    },
    compiledObligations: fields.compiledObligations,
    compiledObligationsFingerprint: fields.identityFields.compiledObligationsFingerprint,
    requiredEvidenceIds: [],
    requiredEvidenceSetFingerprint: "1".repeat(64),
    verificationPlan: {
      required: false,
      commandIds: [],
      requiredFinalCommandIds: [],
      commandMappings: []
    },
    verificationPlanFingerprint: "2".repeat(64),
    normContextIdentity: fields.identityFields.normContextIdentity,
    proofEvidence: false,
    proofTruth: false
  };
}

describe("publication recovery final ownership and freshness confirmation", () => {
  it("fails closed when reconstructed expectation mismatches retained current", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-rec-confirm-mismatch-"));
    roots.push(runRoot);
    const first = await publishProofPublication({
      runRoot,
      ...baseIdentity(),
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: proofPublicationOperations
    });
    expect(first.status).toBe("published");
    if (first.status !== "published") return;

    const mismatch = await confirmDurableCurrentPublication({
      runRoot,
      runId: "run-recovery-confirm",
      expected: {
        publicationCandidateIdentity: "0".repeat(64),
        publicationInputIdentity: first.commitRecord.publicationInputIdentity,
        commitRecordIdentity: first.commitRecord.commitRecordIdentity
      }
    });
    expect(mismatch).toMatchObject({
      status: "unconfirmed",
      reason: "reconstructed_identity_mismatch"
    });
  });

  it("fails closed when recapture after durability reports canonical state change", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-rec-confirm-fresh-"));
    roots.push(runRoot);
    const fields = baseIdentity();
    const first = await publishProofPublication({
      runRoot,
      ...fields,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: proofPublicationOperations
    });
    expect(first.status).toBe("published");
    if (first.status !== "published") return;

    const acquired = await acquireSessionLease({
      runRoot,
      runId: "run-recovery-confirm"
    });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;

    const reconstructed = await production.reconstructSealedPublicationExpectation(fields);
    expect(reconstructed.status).toBe("ready");
    if (reconstructed.status !== "ready") return;

    let captureCalls = 0;
    vi.spyOn(sealedInputs, "capturePublicationInputs").mockImplementation(async () => {
      captureCalls += 1;
      if (captureCalls === 1) {
        return { status: "ok", inputs: fields };
      }
      // Second recapture after durability: fingerprint change.
      return {
        status: "ok",
        inputs: {
          ...fields,
          identityFields: {
            ...fields.identityFields,
            completionClaimIdentity: "claim-changed"
          }
        }
      };
    });
    vi.spyOn(production, "reconstructSealedPublicationExpectation").mockResolvedValue({
      status: "ready",
      expected: reconstructed.expected
    });
    vi.spyOn(production, "confirmSealedCurrentPublicationDurability").mockResolvedValue({
      status: "confirmed",
      durableMutationPerformed: true,
      publication: {
        commitRecord: first.commitRecord,
        commitRecordBytes: "{}",
        candidate: {
          publicationCandidateIdentity: first.commitRecord.publicationCandidateIdentity,
          publicationInputIdentity: first.commitRecord.publicationInputIdentity,
          verdict: { status: "proven" }
        }
      } as never
    });

    const session = createSession({
      sessionId: acquired.lease.record.sessionId,
      runId: "run-recovery-confirm",
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    const result = await confirmApplicationCurrentPublicationDurability({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        durableStateValid: true
      },
      ownership: {
        runId: "run-recovery-confirm",
        sessionId: acquired.lease.record.sessionId,
        leaseToken: acquired.lease.record.leaseToken
      },
      manifestPath: join(runRoot, "manifest.json"),
      taskManifest: fields.task,
      taskManifestHash: fields.identityFields.manifestHash,
      runNormContext: {
        runId: "run-recovery-confirm",
        manifestHash: fields.identityFields.manifestHash,
        normContextIdentity: fields.identityFields.normContextIdentity,
        compiledObligationsFingerprint: fields.identityFields.compiledObligationsFingerprint,
        compiledObligations: fields.compiledObligations
      } as never
    });
    expect(result.status).toBe("unconfirmed");
    if (result.status !== "unconfirmed") return;
    expect(result.reason).toBe("canonical_state_changed_after_durability");
  });

  it("fails closed when post-durability ownership is lost", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-rec-confirm-own-"));
    roots.push(runRoot);
    const fields = baseIdentity("run-recovery-own");
    const first = await publishProofPublication({
      runRoot,
      ...fields,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: proofPublicationOperations
    });
    expect(first.status).toBe("published");
    if (first.status !== "published") return;
    await unlink(join(runRoot, "current-proof-publication.json"));

    const acquired = await acquireSessionLease({
      runRoot,
      runId: "run-recovery-own"
    });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;

    const reconstructed = await production.reconstructSealedPublicationExpectation(fields);
    expect(reconstructed.status).toBe("ready");
    if (reconstructed.status !== "ready") return;

    vi.spyOn(sealedInputs, "capturePublicationInputs").mockResolvedValue({
      status: "ok",
      inputs: fields
    });
    vi.spyOn(production, "reconstructSealedPublicationExpectation").mockResolvedValue({
      status: "ready",
      expected: reconstructed.expected
    });
    // Complete real durability mutation, then lose ownership before the application post-check.
    const realConfirm = production.confirmSealedCurrentPublicationDurability;
    vi.spyOn(production, "confirmSealedCurrentPublicationDurability").mockImplementation(async (input) => {
      const result = await realConfirm(input);
      await releaseSessionLease(acquired.lease);
      return result;
    });

    const runNormContext = {
      runId: "run-recovery-own",
      manifestHash: fields.identityFields.manifestHash,
      profile: {
        id: "software-completion",
        version: "current",
        sourceSelector: "software-completion",
        sourceFingerprint: fields.identityFields.profileSourceFingerprint,
        sourceIdentity: "norm-packs/software-completion/profile.json"
      },
      compiledObligations: fields.compiledObligations,
      compiledObligationsFingerprint: fields.identityFields.compiledObligationsFingerprint,
      requiredEvidenceIds: [],
      requiredEvidenceSetFingerprint: "1".repeat(64),
      verificationPlan: {
        required: false,
        commandIds: [],
        requiredFinalCommandIds: [],
        commandMappings: []
      },
      verificationPlanFingerprint: "2".repeat(64),
      normContextIdentity: fields.identityFields.normContextIdentity,
      proofEvidence: false,
      proofTruth: false
    } satisfies RunNormContext;
    const activeRunBinding = createActiveRunBinding({
      runId: "run-recovery-own",
      manifestHash: fields.identityFields.manifestHash,
      normContext: runNormContext
    });

    const session = createSession({
      sessionId: acquired.lease.record.sessionId,
      runId: "run-recovery-own",
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot,
      activeRunBinding,
      profileResourceRoot: "/profiles"
    });
    const result = await executeSupervisorRecoverPublication({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        durableStateValid: true,
        publicationState: "recovery_required"
      },
      ownership: {
        runId: "run-recovery-own",
        sessionId: acquired.lease.record.sessionId,
        leaseToken: acquired.lease.record.leaseToken
      },
      manifestPath: join(runRoot, "manifest.json"),
      taskManifest: fields.task,
      taskManifestHash: fields.identityFields.manifestHash,
      runNormContext
    });
    expect(result.operationOutcome).toBe("failed");
    expect(result.message).toBe("ownership_changed_after_durability");
    expect(result.durableMutationPerformed).toBe(true);
    expect(result.session.publicationRecoveryRequired).toBe(true);
  });

  it("binds pre-create recovery authorization to identities, ownership, child absence, and freshness", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-rec-confirm-pre-create-"));
    roots.push(runRoot);
    const fields = baseIdentity("run-recovery-pre-create");
    const first = await publishProofPublication({
      runRoot,
      ...fields,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: proofPublicationOperations
    });
    expect(first.status).toBe("published");
    if (first.status !== "published") return;
    const acquired = await acquireSessionLease({ runRoot, runId: "run-recovery-pre-create" });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    const reconstructed = await production.reconstructSealedPublicationExpectation(fields);
    expect(reconstructed.status).toBe("ready");
    if (reconstructed.status !== "ready") return;

    vi.spyOn(sealedInputs, "capturePublicationInputs").mockResolvedValue({
      status: "ok",
      inputs: fields
    });
    vi.spyOn(production, "reconstructSealedPublicationExpectation").mockResolvedValue({
      status: "ready",
      expected: reconstructed.expected
    });
    let authorize: ((input: {
      runId: string;
      publicationInputIdentity: string;
      publicationCandidateIdentity: string;
      commitRecordIdentity: string;
      canonicalInputFingerprint: string;
    }) => Promise<"authorized" | "stale" | "blocked">) | undefined;
    vi.spyOn(production, "confirmSealedCurrentPublicationDurability").mockImplementation(
      async (input) => {
        authorize = input.authorizeBeforeCurrentCreation;
        expect(authorize).toBeTypeOf("function");
        const authorized = await authorize!({
          runId: "run-recovery-pre-create",
          publicationInputIdentity: reconstructed.expected.publicationInputIdentity,
          publicationCandidateIdentity: reconstructed.expected.publicationCandidateIdentity,
          commitRecordIdentity: reconstructed.expected.commitRecordIdentity,
          canonicalInputFingerprint: reconstructed.expected.canonicalInputFingerprint
        });
        expect(authorized).toBe("authorized");
        return {
          status: "confirmed",
          durableMutationPerformed: true,
          publication: {
            commitRecord: first.commitRecord,
            commitRecordBytes: "{}",
            candidate: {
              publicationCandidateIdentity: first.commitRecord.publicationCandidateIdentity,
              publicationInputIdentity: first.commitRecord.publicationInputIdentity,
              verdict: { status: "proven" }
            }
          } as never
        };
      }
    );

    const session = createSession({
      sessionId: acquired.lease.record.sessionId,
      runId: "run-recovery-pre-create",
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    const result = await confirmApplicationCurrentPublicationDurability({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        durableStateValid: true
      },
      ownership: {
        runId: "run-recovery-pre-create",
        sessionId: acquired.lease.record.sessionId,
        leaseToken: acquired.lease.record.leaseToken
      },
      manifestPath: join(runRoot, "manifest.json"),
      taskManifest: fields.task,
      taskManifestHash: fields.identityFields.manifestHash,
      runNormContext: {
        runId: "run-recovery-pre-create",
        manifestHash: fields.identityFields.manifestHash,
        normContextIdentity: fields.identityFields.normContextIdentity,
        compiledObligationsFingerprint: fields.identityFields.compiledObligationsFingerprint,
        compiledObligations: fields.compiledObligations
      } as never
    });
    expect(result.status).toBe("confirmed");
    expect(authorize).toBeTypeOf("function");
    await expect(authorize!({
      runId: "run-recovery-pre-create",
      publicationInputIdentity: reconstructed.expected.publicationInputIdentity,
      publicationCandidateIdentity: reconstructed.expected.publicationCandidateIdentity,
      commitRecordIdentity: reconstructed.expected.commitRecordIdentity,
      canonicalInputFingerprint: "changed"
    })).resolves.toBe("stale");
  });
});

describe("publication recovery projection and durable mutation reporting", () => {
  it("reports actual durability work for already-current recovery", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-rec-already-current-"));
    roots.push(runRoot);
    const fields = baseIdentity("run-already-current");
    const first = await publishProofPublication({
      runRoot,
      ...fields,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: proofPublicationOperations
    });
    expect(first.status).toBe("published");
    if (first.status !== "published") return;
    const acquired = await acquireSessionLease({ runRoot, runId: fields.task.taskId });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    vi.spyOn(sealedInputs, "capturePublicationInputs").mockResolvedValue({
      status: "ok",
      inputs: fields
    });
    const runNormContext = runNormContextFor(fields);
    const session = createSession({
      sessionId: acquired.lease.record.sessionId,
      runId: fields.task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });

    const result = await executeSupervisorRecoverPublication({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        publicationState: "recovery_required"
      },
      ownership: {
        runId: fields.task.taskId,
        sessionId: acquired.lease.record.sessionId,
        leaseToken: acquired.lease.record.leaseToken
      },
      manifestPath: join(runRoot, "manifest.json"),
      taskManifest: fields.task,
      taskManifestHash: fields.identityFields.manifestHash,
      runNormContext
    });

    expect(result.message).toBe("publication_already_current");
    expect(result.operationOutcome).toBe("succeeded");
    expect(result.durableMutationPerformed).toBe(true);
    expect(result.session.publicationState).toBe("valid");
    expect(result.session.publicationRecoveryRequired).toBe(false);
    await releaseSessionLease(acquired.lease);
  });

  it("static rejection after durability residual restricts unprojected session without settlement or storage mutation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-rec-static-restrict-"));
    roots.push(runRoot);
    const fields = baseIdentity("run-static-restrict");
    const first = await publishProofPublication({
      runRoot,
      ...fields,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: proofPublicationOperations
    });
    expect(first.status).toBe("published");
    if (first.status !== "published") return;
    await unlink(join(runRoot, "current-proof-publication.json"));
    const beforeEntries = (await readdir(runRoot, { recursive: true })).sort();

    const session = createSession({
      sessionId: "s-static-restrict",
      runId: "run-static-restrict",
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    expect(session.publicationRecoveryRequired).toBe(false);
    expect(session.mutationsBlocked).toBe(false);

    const settlementEvents: string[] = [];
    const result = await executeSupervisorRecoverPublication({
      session,
      ownership: {
        runId: "run-static-restrict",
        sessionId: "s-static-restrict",
        leaseToken: "c".repeat(64),
        childProcessId: process.pid
      },
      agentSessionSettlement: {
        closeInput: () => settlementEvents.push("close_input"),
        sendSignal: (signal) => {
          settlementEvents.push(signal);
          return false;
        },
        settleControlOperation: async () => {
          settlementEvents.push("settlement");
          return false;
        }
      }
    });

    expect(result.message).toBe("recovery_inputs_incomplete");
    expect(result.operationOutcome).toBe("blocked");
    expect(result.storeStatus).toBe("not_attempted");
    expect(result.durableMutationPerformed).toBe(false);
    expect(result.recoveryRequired).toBe(true);
    expect(result.mutationRestriction).toBe("recovery_required");
    expect(result.session.publicationRecoveryRequired).toBe(true);
    expect(result.session.mutationsBlocked).toBe(true);
    expect(result.session.publicationState).not.toBe("valid");
    expect(result.session.publicationState).not.toBe("none");
    expect(result.session.publicationCandidateIdentity).toBeNull();
    expect(result.session.publicationInputIdentity).toBeNull();
    expect(result.session.publicationCommitRecordIdentity).toBeNull();
    expect(result.session.publicationVerdictStatus).toBeNull();
    expect(settlementEvents).toEqual([]);
    expect((await readdir(runRoot, { recursive: true })).sort()).toEqual(beforeEntries);
  });

  it("static rejection after invalid residual preserves recovery-restricted projection", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-rec-invalid-restrict-"));
    roots.push(runRoot);
    await writeFile(join(runRoot, "current-proof-publication.json"), "{not-json");
    const beforeEntries = (await readdir(runRoot, { recursive: true })).sort();

    const session = createSession({
      sessionId: "s-invalid-restrict",
      runId: "run-invalid-restrict",
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    expect(session.mutationsBlocked).toBe(false);

    const settlementEvents: string[] = [];
    const result = await executeSupervisorRecoverPublication({
      session,
      ownership: {
        runId: "run-invalid-restrict",
        sessionId: "s-invalid-restrict",
        leaseToken: "d".repeat(64)
      },
      agentSessionSettlement: {
        closeInput: () => settlementEvents.push("close_input"),
        sendSignal: (signal) => {
          settlementEvents.push(signal);
          return false;
        },
        settleControlOperation: async () => {
          settlementEvents.push("settlement");
          return false;
        }
      }
    });

    expect(result.message).toBe("recovery_inputs_incomplete");
    expect(result.storeStatus).toBe("not_attempted");
    expect(result.durableMutationPerformed).toBe(false);
    expect(result.session.publicationRecoveryRequired).toBe(true);
    expect(result.session.mutationsBlocked).toBe(true);
    expect(result.session.publicationState).not.toBe("valid");
    expect(result.session.publicationCandidateIdentity).toBeNull();
    expect(result.session.publicationVerdictStatus).toBeNull();
    expect(settlementEvents).toEqual([]);
    expect((await readdir(runRoot, { recursive: true })).sort()).toEqual(beforeEntries);
  });

  it("propagates durableMutationPerformed from the store operation boundary", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-rec-mutation-flag-"));
    roots.push(runRoot);
    const fields = baseIdentity("run-mutation-flag");
    const first = await publishProofPublication({
      runRoot,
      ...fields,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: proofPublicationOperations
    });
    expect(first.status).toBe("published");
    if (first.status !== "published") return;
    await unlink(join(runRoot, "current-proof-publication.json"));
    const originalConfirm = production.confirmSealedCurrentPublicationDurability;

    const acquired = await acquireSessionLease({
      runRoot,
      runId: "run-mutation-flag"
    });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;

    const runNormContext = {
      runId: "run-mutation-flag",
      manifestHash: fields.identityFields.manifestHash,
      profile: {
        id: "software-completion",
        version: "current",
        sourceSelector: "software-completion",
        sourceFingerprint: fields.identityFields.profileSourceFingerprint,
        sourceIdentity: "norm-packs/software-completion/profile.json"
      },
      compiledObligations: fields.compiledObligations,
      compiledObligationsFingerprint: fields.identityFields.compiledObligationsFingerprint,
      requiredEvidenceIds: [],
      requiredEvidenceSetFingerprint: "1".repeat(64),
      verificationPlan: {
        required: false,
        commandIds: [],
        requiredFinalCommandIds: [],
        commandMappings: []
      },
      verificationPlanFingerprint: "2".repeat(64),
      normContextIdentity: fields.identityFields.normContextIdentity,
      proofEvidence: false,
      proofTruth: false
    } satisfies RunNormContext;
    const activeRunBinding = createActiveRunBinding({
      runId: "run-mutation-flag",
      manifestHash: fields.identityFields.manifestHash,
      normContext: runNormContext
    });
    const session = createSession({
      sessionId: acquired.lease.record.sessionId,
      runId: "run-mutation-flag",
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot,
      activeRunBinding,
      profileResourceRoot: "/profiles"
    });

    const beforeDurability = await executeSupervisorRecoverPublication({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        durableStateValid: true,
        publicationState: "recovery_required"
      },
      ownership: {
        runId: "run-mutation-flag",
        sessionId: acquired.lease.record.sessionId,
        leaseToken: acquired.lease.record.leaseToken,
        childProcessId: process.pid
      },
      manifestPath: join(runRoot, "manifest.json"),
      taskManifest: fields.task,
      taskManifestHash: fields.identityFields.manifestHash,
      runNormContext
    });
    expect(beforeDurability.message).toBe("child_settlement_unconfirmed");
    expect(beforeDurability.durableMutationPerformed).toBe(false);

    const reconstructed = await production.reconstructSealedPublicationExpectation(fields);
    expect(reconstructed.status).toBe("ready");
    if (reconstructed.status !== "ready") return;

    vi.spyOn(sealedInputs, "capturePublicationInputs").mockResolvedValue({
      status: "ok",
      inputs: fields
    });
    vi.spyOn(production, "reconstructSealedPublicationExpectation").mockResolvedValue({
      status: "ready",
      expected: reconstructed.expected
    });
    // Store rejection before its first durability operation must remain false.
    vi.spyOn(production, "confirmSealedCurrentPublicationDurability").mockImplementation(async () => {
      return {
        status: "unconfirmed",
        reason: "commit_readback_unconfirmed",
        durableMutationPerformed: false
      };
    });

    const unchangedLifecycle = await executeSupervisorRecoverPublication({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        durableStateValid: true,
        publicationState: "recovery_required"
      },
      ownership: {
        runId: "run-mutation-flag",
        sessionId: acquired.lease.record.sessionId,
        leaseToken: acquired.lease.record.leaseToken
      },
      manifestPath: join(runRoot, "manifest.json"),
      taskManifest: fields.task,
      taskManifestHash: fields.identityFields.manifestHash,
      runNormContext
    });
    expect(unchangedLifecycle.message).toBe("commit_readback_unconfirmed");
    expect(unchangedLifecycle.operationOutcome).toBe("failed");
    expect(unchangedLifecycle.durableMutationPerformed).toBe(false);

    vi.spyOn(production, "confirmSealedCurrentPublicationDurability").mockImplementation(async (input) => {
      const result = await originalConfirm(input);
      await releaseSessionLease(acquired.lease);
      return result;
    });

    const afterOwnership = await executeSupervisorRecoverPublication({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        durableStateValid: true,
        publicationState: "recovery_required"
      },
      ownership: {
        runId: "run-mutation-flag",
        sessionId: acquired.lease.record.sessionId,
        leaseToken: acquired.lease.record.leaseToken
      },
      manifestPath: join(runRoot, "manifest.json"),
      taskManifest: fields.task,
      taskManifestHash: fields.identityFields.manifestHash,
      runNormContext
    });
    expect(afterOwnership.message).toBe("ownership_changed_after_durability");
    expect(afterOwnership.durableMutationPerformed).toBe(true);

    // Re-acquire for freshness failure after durability.
    const acquiredAgain = await acquireSessionLease({
      runRoot,
      runId: "run-mutation-flag"
    });
    expect(acquiredAgain.status).toBe("ok");
    if (acquiredAgain.status !== "ok") return;

    let captureCalls = 0;
    vi.spyOn(sealedInputs, "capturePublicationInputs").mockImplementation(async () => {
      captureCalls += 1;
      // First recapture seals the fingerprint; any later recapture simulates freshness loss.
      if (captureCalls === 1) {
        return { status: "ok", inputs: fields };
      }
      return {
        status: "ok",
        inputs: {
          ...fields,
          identityFields: {
            ...fields.identityFields,
            completionClaimIdentity: "claim-changed-after-durability"
          }
        }
      };
    });
    vi.spyOn(production, "confirmSealedCurrentPublicationDurability").mockImplementation(async () => {
      return {
        status: "confirmed",
        durableMutationPerformed: true,
        publication: {
          commitRecord: first.commitRecord,
          commitRecordBytes: "{}",
          candidate: {
            publicationCandidateIdentity: first.commitRecord.publicationCandidateIdentity,
            publicationInputIdentity: first.commitRecord.publicationInputIdentity,
            verdict: { status: "proven" }
          }
        } as never
      };
    });

    const afterFreshness = await executeSupervisorRecoverPublication({
      session: {
        ...session,
        sessionId: acquiredAgain.lease.record.sessionId,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        durableStateValid: true,
        publicationState: "recovery_required"
      },
      ownership: {
        runId: "run-mutation-flag",
        sessionId: acquiredAgain.lease.record.sessionId,
        leaseToken: acquiredAgain.lease.record.leaseToken
      },
      manifestPath: join(runRoot, "manifest.json"),
      taskManifest: fields.task,
      taskManifestHash: fields.identityFields.manifestHash,
      runNormContext
    });
    expect(afterFreshness.message).toBe("canonical_state_changed_after_durability");
    expect(afterFreshness.durableMutationPerformed).toBe(true);
  });
});
