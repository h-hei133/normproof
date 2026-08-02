import { existsSync } from "node:fs";
import { mkdtemp, mkdir, readdir, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import {
  executeSupervisorPublish,
  executeSupervisorRecoverPublication
} from "../../../src/adapters/cli-supervisor/proof-publication/execution.js";
import {
  confirmDurableCurrentPublication,
  proofPublicationOperations,
  publishProofPublication,
  reconstructSealedPublicationExpectation
} from "../../../src/runtime/proof-publication-store/internal.js";
import { confirmApplicationCurrentPublicationDurability } from "../../../src/adapters/cli-supervisor/proof-publication/application.js";
import { identityFromCanonicalValue } from "../../../src/core/canonical-json.js";
import { buildProofLedger } from "../../../src/core/proof-ledger.js";
import { buildImmutableRunInputs } from "../../../src/core/run-inputs/index.js";
import { evaluateCompiledRun } from "../../../src/engine/proof/norm-engine.js";
import type { CompiledObligationDocument } from "../../../src/engine/proof/compiled-obligations.js";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { fingerprintRunNormValue } from "../../../src/runtime/run-norm-context/model.js";
import {
  acquireSessionLease,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

const createdAt = "2026-07-19T04:05:06.000Z";
const task = {
  version: "0.5",
  taskId: "run-control-only-publication",
  mode: "software-dev",
  goal: "Prove control-only publication lifecycle.",
  workspace: ".",
  allowsMutation: true,
  verification: { required: false, commands: [] }
} as TaskManifest;
const runInputs = buildImmutableRunInputs({
  runId: task.taskId,
  taskText: task.goal,
  taskAllowsMutation: task.allowsMutation,
  evidences: {}
});
const compiled = {
  profile: { id: "software-completion", version: "current" },
  obligations: [],
  sourceSummary: { "norm-profile": 0 }
} as CompiledObligationDocument;

function baseIdentity() {
  const manifestHash = "a".repeat(64);
  return {
    identityFields: {
      runId: task.taskId,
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

describe("supervisor proof publication control-only unit surface", () => {
  it("publish while recovery-required remains restricted without evaluation", async () => {
    const session = createSession({
      sessionId: "s-restricted",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: "/ws",
      runRoot: "/ws/run"
    });
    const result = await executeSupervisorPublish({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        publicationState: "recovery_required"
      },
      ownership: {
        runId: task.taskId,
        sessionId: "s-restricted",
        leaseToken: "d".repeat(64)
      }
    });
    expect(result.operationOutcome).toBe("restricted");
    expect(result.message).toBe("publication_recovery_required");
    expect(result.storeStatus).toBe("not_attempted");
  });

  it("confirms clean publication absence without reconstruction configuration", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-control-only-clean-"));
    roots.push(runRoot);
    const acquired = await acquireSessionLease({ runRoot, runId: task.taskId });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    const session = createSession({
      sessionId: acquired.lease.record.sessionId,
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });

    try {
      const result = await executeSupervisorRecoverPublication({
        session: {
          ...session,
          workspaceRoot: null,
          publicationRecoveryRequired: true,
          mutationsBlocked: true,
          publicationState: "recovery_required"
        },
        ownership: {
          runId: task.taskId,
          sessionId: acquired.lease.record.sessionId,
          leaseToken: acquired.lease.record.leaseToken
        }
      });

      expect(result.operationOutcome).toBe("succeeded");
      expect(result.message).toBe("publication_absence_confirmed");
      expect(result.inspectionStatus).toBe("none");
      expect(result.session.publicationState).toBe("none");
      expect(result.session.publicationRecoveryRequired).toBe(false);
      expect(result.storeStatus).toBe("not_attempted");
      expect(result.durableMutationPerformed).toBe(false);
    } finally {
      await releaseSessionLease({
        runRoot,
        leaseToken: acquired.lease.record.leaseToken
      });
    }
  });

  it("store durability confirm requires reconstructed identity match; application recover needs recapture config", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-control-only-recover-"));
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
    const confirmed = await confirmDurableCurrentPublication({
      runRoot,
      runId: task.taskId,
      expected: {
        publicationCandidateIdentity: first.commitRecord.publicationCandidateIdentity,
        publicationInputIdentity: first.commitRecord.publicationInputIdentity,
        commitRecordIdentity: first.commitRecord.commitRecordIdentity,
        verdictSha256: first.commitRecord.artifacts.verdict.sha256,
        ledgerSha256: first.commitRecord.artifacts.ledger.sha256,
        finalProofSummarySha256: first.commitRecord.artifacts.finalProofSummary.sha256
      }
    });
    expect(confirmed.status).toBe("confirmed");

    const mismatch = await confirmDurableCurrentPublication({
      runRoot,
      runId: task.taskId,
      expected: {
        publicationCandidateIdentity: "0".repeat(64),
        publicationInputIdentity: first.commitRecord.publicationInputIdentity
      }
    });
    expect(mismatch).toMatchObject({
      status: "unconfirmed",
      reason: "reconstructed_identity_mismatch"
    });

    await unlink(join(runRoot, "current-proof-publication.json"));
    const beforeEntries = (await readdir(runRoot, { recursive: true })).sort();

    const session = createSession({
      sessionId: "s-recover-durable",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    const settlementEvents: string[] = [];
    const recovered = await executeSupervisorRecoverPublication({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        publicationState: "recovery_required"
      },
      ownership: {
        runId: task.taskId,
        sessionId: "s-recover-durable",
        leaseToken: "b".repeat(64),
        childProcessId: process.pid
      },
      agentSessionSettlement: {
        closeInput: () => {
          settlementEvents.push("close_input");
        },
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
    expect(recovered.message).toBe("recovery_inputs_incomplete");
    expect(recovered.session.publicationState).not.toBe("valid");
    expect(recovered.session.publicationRecoveryRequired).toBe(true);
    expect(recovered.session.mutationsBlocked).toBe(true);
    expect(recovered.session.publicationCandidateIdentity).toBeNull();
    expect(recovered.session.publicationInputIdentity).toBeNull();
    expect(recovered.session.publicationCommitRecordIdentity).toBeNull();
    expect(recovered.session.publicationVerdictStatus).toBeNull();
    expect(recovered.mutationRestriction).toBe("recovery_required");
    expect(settlementEvents).toEqual([]);
    expect(recovered.storeStatus).toBe("not_attempted");
    expect(recovered.durableMutationPerformed).toBe(false);
    expect(existsSync(join(runRoot, "current-proof-publication.json"))).toBe(false);
    expect((await readdir(runRoot, { recursive: true })).sort()).toEqual(beforeEntries);

    const configuredSettlementEvents: string[] = [];
    const configuredWithoutBinding = await executeSupervisorRecoverPublication({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        publicationState: "recovery_required",
        profileResourceRoot: "/profiles"
      },
      ownership: {
        runId: task.taskId,
        sessionId: "s-recover-durable",
        leaseToken: "b".repeat(64),
        childProcessId: process.pid
      },
      manifestPath: join(runRoot, "manifest.json"),
      taskManifest: task,
      taskManifestHash: baseIdentity().identityFields.manifestHash,
      runNormContext: {
        runId: task.taskId,
        manifestHash: baseIdentity().identityFields.manifestHash
      } as never,
      agentSessionSettlement: {
        closeInput: () => configuredSettlementEvents.push("close_input"),
        sendSignal: (signal) => {
          configuredSettlementEvents.push(signal);
          return false;
        },
        settleControlOperation: async () => {
          configuredSettlementEvents.push("settlement");
          return false;
        }
      }
    });
    expect(configuredWithoutBinding.message).toBe("recapture_not_configured");
    expect(configuredWithoutBinding.session.publicationRecoveryRequired).toBe(true);
    expect(configuredWithoutBinding.durableMutationPerformed).toBe(false);
    expect(configuredSettlementEvents).toEqual([]);
    expect((await readdir(runRoot, { recursive: true })).sort()).toEqual(beforeEntries);
  });

  it("application durability confirm fails closed without recapture config and on reconstruct mismatch", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-app-confirm-"));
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

    const session = createSession({
      sessionId: "s-app-confirm",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    const ownership = {
      runId: task.taskId,
      sessionId: "s-app-confirm",
      leaseToken: "e".repeat(64)
    };

    const incomplete = await confirmApplicationCurrentPublicationDurability({
      session: { ...session, publicationRecoveryRequired: true, mutationsBlocked: true },
      ownership
    });
    expect(incomplete).toMatchObject({
      status: "unconfirmed",
      reason: "recovery_inputs_incomplete"
    });

    const reconstructed = await reconstructSealedPublicationExpectation(baseIdentity());
    expect(reconstructed.status).toBe("ready");
    if (reconstructed.status !== "ready") return;
    const matched = await confirmDurableCurrentPublication({
      runRoot,
      runId: task.taskId,
      expected: reconstructed.expected
    });
    expect(matched.status).toBe("confirmed");

    const other = await reconstructSealedPublicationExpectation({
      ...baseIdentity(),
      identityFields: {
        ...baseIdentity().identityFields,
        completionClaimIdentity: "claim-other"
      }
    });
    expect(other.status).toBe("ready");
    if (other.status !== "ready") return;
    const mismatched = await confirmDurableCurrentPublication({
      runRoot,
      runId: task.taskId,
      expected: other.expected
    });
    expect(mismatched.status).toBe("unconfirmed");
    if (mismatched.status !== "unconfirmed") return;
    expect(mismatched.reason).toMatch(/mismatch|identity/);
  });

  it("failed durability confirmation cannot become publication already current", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-control-only-fail-confirm-"));
    roots.push(runRoot);
    await writeFile(join(runRoot, "current-proof-publication.json"), "{not-json");
    const session = createSession({
      sessionId: "s-fail-confirm",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    const recovered = await executeSupervisorRecoverPublication({
      session: {
        ...session,
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        publicationState: "recovery_required"
      },
      ownership: {
        runId: task.taskId,
        sessionId: "s-fail-confirm",
        leaseToken: "c".repeat(64)
      }
    });
    expect(recovered.message).not.toBe("publication_already_current");
    expect(recovered.session.publicationState).not.toBe("valid");
    expect(recovered.session.publicationRecoveryRequired).toBe(true);
  });
});
