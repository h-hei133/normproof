import { mkdtemp, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseSupervisorOperation } from "../../../src/adapters/cli-supervisor/command/command-model.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import {
  executeSupervisorPublish,
  executeSupervisorRecoverPublication,
  refreshPublicationProjection
} from "../../../src/adapters/cli-supervisor/proof-publication/execution.js";
import { publishSealedProofPublication } from "../../../src/runtime/proof-publication-store/index.js";
import { proofPublicationOperations } from "../../../src/runtime/proof-publication-store/internal.js";
import { identityFromCanonicalValue } from "../../../src/core/canonical-json.js";
import { buildProofLedger } from "../../../src/core/proof-ledger.js";
import { buildImmutableRunInputs } from "../../../src/core/run-inputs/index.js";
import { evaluateCompiledRun } from "../../../src/engine/proof/norm-engine.js";
import type { CompiledObligationDocument } from "../../../src/engine/proof/compiled-obligations.js";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { fingerprintRunNormValue } from "../../../src/runtime/run-norm-context/model.js";
import { constructAuditedProofPublicationCandidate } from "../../../src/runtime/proof-publication-candidate/index.js";
import { publishProofPublication } from "../../../src/runtime/proof-publication-store/internal.js";

const createdAt = "2026-07-19T04:05:06.000Z";
const task = {
  version: "0.5",
  taskId: "run-supervisor-publication",
  mode: "software-dev",
  goal: "Publish sealed proof.",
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

function baseIdentity(suffix = "a") {
  const manifestHash = suffix.repeat(64).slice(0, 64);
  return {
    identityFields: {
      runId: task.taskId,
      manifestHash,
      canonicalTaskFingerprint: identityFromCanonicalValue("canonical-proof-task", { manifestHash, task }),
      normContextIdentity: `norm-context-${suffix}`,
      compiledObligationsFingerprint: fingerprintRunNormValue(compiled),
      profileSourceIdentity: `profile-source-${suffix}`,
      profileSourceFingerprint: "d".repeat(64),
      workspaceRevision: { headSha: "e".repeat(40), dirtyDiffHash: "f".repeat(64) },
      completionClaimIdentity: `claim-${suffix}`,
      completionCandidateIdentity: `candidate-${suffix}`,
      finalObservationIdentity: `observation-${suffix}`,
      finalCheckpointIdentity: "checkpoint-final",
      finalCheckpointCreatedAt: createdAt,
      finalGateIdentity: `gate-${suffix}`,
      finalDecisionIdentity: `decision-${suffix}`,
      admissionSourceIdentity: `admission-source-${suffix}`,
      admissionAttemptIdentity: `admission-attempt-${suffix}`,
      admissionResultIdentity: `admission-result-${suffix}`,
      admissionAuditIdentity: `admission-audit-${suffix}`,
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

describe("supervisor proof publication commands", () => {
  it("recognizes exact /np publish and /np recover publication", () => {
    const control = (args: string[]) => ({
      kind: "control" as const,
      command: "/np",
      args,
      raw: ["/np", ...args].join(" ")
    });
    expect(parseSupervisorOperation(control(["publish"])))
      .toEqual({ status: "ok", operation: { kind: "publish" } });
    expect(parseSupervisorOperation(control(["recover", "publication"])))
      .toEqual({ status: "ok", operation: { kind: "recover_publication" } });
    expect(parseSupervisorOperation(control(["publish", "now"])).status).toBe("rejected");
  });

  it("requires ownership and settled child before publish mutation", async () => {
    const session = createSession({
      sessionId: "s1",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: "/ws",
      runRoot: "/ws/run"
    });
    const missing = await executeSupervisorPublish({ session, ownership: null, childSettled: true });
    expect(missing.operationOutcome).toBe("blocked");
    expect(missing.storeStatus).toBe("not_attempted");

    const unsettled = await executeSupervisorPublish({
      session,
      ownership: {
        runId: task.taskId,
        sessionId: "s1",
        leaseToken: "a".repeat(64),
        childProcessId: 1
      },
      childSettled: false
    });
    expect(unsettled.message).toBe("child_settlement_unconfirmed");
    expect(unsettled.session.publicationRecoveryRequired).toBe(true);
    expect(unsettled.storeStatus).toBe("not_attempted");
  });

  it("refresh projects valid publication and recovery residual without evaluation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-sup-pub-"));
    const sealed = await publishSealedProofPublication({
      runRoot,
      ...baseIdentity()
    });
    expect(sealed.status).toBe("published");

    let session = createSession({
      sessionId: "s2",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    session = await refreshPublicationProjection(session);
    expect(session.publicationState).toBe("valid");
    expect(session.publicationCandidateIdentity).toBeTruthy();
    expect(session.mutationsBlocked).toBe(true);

    const emptyRoot = await mkdtemp(join(tmpdir(), "np-sup-empty-"));
    await mkdir(join(emptyRoot, "proof-publications", "pending", ".publication-mutation"), {
      recursive: true
    });
    let residual = createSession({
      sessionId: "s3",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: emptyRoot,
      runRoot: emptyRoot
    });
    residual = await refreshPublicationProjection(residual);
    expect(residual.publicationRecoveryRequired).toBe(true);
    expect(residual.mutationsBlocked).toBe(true);
  });

  it("recover confirms valid current publication without mutation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-sup-recover-"));
    const first = await publishProofPublication({
      runRoot,
      ...baseIdentity(),
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: proofPublicationOperations
    });
    expect(first.status).toBe("published");
    const session = createSession({
      sessionId: "s4",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot,
    });
    const recovered = await executeSupervisorRecoverPublication({
      session: { ...session, publicationRecoveryRequired: true, mutationsBlocked: true },
      ownership: {
        runId: task.taskId,
        sessionId: "s4",
        leaseToken: "b".repeat(64)
      },
      childSettled: true
    });
    expect(recovered.message).toBe("publication_already_current");
    expect(recovered.durableMutationPerformed).toBe(false);
    expect(recovered.session.publicationState).toBe("valid");
  });

  it("production sealed publish rejects when platform ops cannot be injected", async () => {
    // compile-time surface: production input type has no operations field
    const source = await import("node:fs/promises").then((fs) =>
      fs.readFile("src/runtime/proof-publication-store/production.ts", "utf8")
    );
    expect(source).not.toMatch(/operations\?:/);
    expect(source).toContain("evaluateCompiledRun");
  });
});
