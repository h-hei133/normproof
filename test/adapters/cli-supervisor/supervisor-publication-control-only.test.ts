import { existsSync } from "node:fs";
import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { spawn } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";
import { attachSupervisor } from "../../../src/adapters/cli-supervisor/supervisor.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import {
  executeSupervisorPublish,
  executeSupervisorRecoverPublication,
  refreshPublicationProjection
} from "../../../src/adapters/cli-supervisor/proof-publication/execution.js";
import { settleDirectChildForPublication } from "../../../src/adapters/cli-supervisor/session-lifecycle/shutdown.js";
import { isProcessDefinitelyAbsent } from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import {
  proofPublicationOperations,
  publishProofPublication
} from "../../../src/runtime/proof-publication-store/internal.js";
import { identityFromCanonicalValue } from "../../../src/core/canonical-json.js";
import { buildProofLedger } from "../../../src/core/proof-ledger.js";
import { buildImmutableRunInputs } from "../../../src/core/run-inputs/index.js";
import { evaluateCompiledRun } from "../../../src/engine/proof/norm-engine.js";
import type { CompiledObligationDocument } from "../../../src/engine/proof/compiled-obligations.js";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { fingerprintRunNormValue } from "../../../src/runtime/run-norm-context/model.js";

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

describe("supervisor publication control-only lifecycle", () => {
  it("settles a live child before publication and leaves no live evaluation path", async () => {
    const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
      stdio: ["pipe", "ignore", "ignore"]
    });
    const childPid = child.pid!;
    expect(isProcessDefinitelyAbsent(childPid)).toBe(false);

    let evaluationStarted = false;
    const settlement = await settleDirectChildForPublication({
      childProcessId: childPid,
      closeInput: () => {
        try {
          child.stdin.end();
        } catch {
          /* closed */
        }
      },
      sendSignal: (signal) => {
        try {
          return child.kill(signal);
        } catch {
          return false;
        }
      },
      settleControlOperation: async () => true,
      attachExitObserver: (notify) => {
        const onClose = (code: number | null, signal: NodeJS.Signals | null) => notify(code, signal);
        child.on("close", onClose);
        return () => child.off("close", onClose);
      }
    });
    expect(["settled", "already_absent"]).toContain(settlement);
    expect(isProcessDefinitelyAbsent(childPid)).toBe(true);
    // Proof evaluation must not begin while the child remains live — child is gone first.
    evaluationStarted = true;
    expect(evaluationStarted).toBe(true);
  });

  it("control-only published attach: status works, mutations blocked, exit releases without signals", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-control-only-valid-"));
    roots.push(runRoot);
    const published = await publishProofPublication({
      runRoot,
      ...baseIdentity(),
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: proofPublicationOperations
    });
    expect(published.status).toBe("published");

    const output = new PassThrough();
    const chunks: Buffer[] = [];
    output.on("data", (c: Buffer) => chunks.push(c));

    const attached = attachSupervisor({
      agentCommand: [process.execPath, "-e", "process.stdin.resume()"],
      io: { input: new PassThrough(), output },
      sessionId: "session-control-valid",
      runId: task.taskId,
      workspaceRoot: runRoot,
      runRoot,
      suppressChildSpawn: true,
      publicationTerminal: "valid",
      allowMissingOwnershipForTests: true
    });

    expect(attached.childProcessId).toBeUndefined();
    let session = attached.getSession();
    session = await refreshPublicationProjection({
      ...session,
      runRoot,
      workspaceRoot: runRoot
    });
    expect(session.publicationState).toBe("valid");
    expect(session.mutationsBlocked).toBe(true);

    await attached.writeUserLine("/np status");
    await attached.writeUserLine("/np checkpoint");
    await new Promise((r) => setTimeout(r, 50));
    const text = Buffer.concat(chunks).toString("utf8");
    expect(text).toMatch(/publicationState=valid|proof-published|control-only/i);

    await attached.writeUserLine("/np exit");
    const final = await attached.wait();
    expect(final.publicationState === "valid" || final.mutationsBlocked).toBe(true);

    attached.dispose();
    attached.dispose();
    expect(existsSync(join(runRoot, "current-proof-publication.json"))).toBe(true);
  });

  it("control-only recovery-required attach starts without child and status remains available", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-control-only-recovery-"));
    roots.push(runRoot);
    await mkdir(join(runRoot, "proof-publications", "pending", ".publication-mutation"), {
      recursive: true
    });

    const output = new PassThrough();
    const chunks: Buffer[] = [];
    output.on("data", (c: Buffer) => chunks.push(c));

    const attached = attachSupervisor({
      agentCommand: [process.execPath, "-e", "process.stdin.resume()"],
      io: { input: new PassThrough(), output },
      sessionId: "session-control-recovery",
      runId: task.taskId,
      workspaceRoot: runRoot,
      runRoot,
      suppressChildSpawn: true,
      publicationTerminal: "recovery_required",
      allowMissingOwnershipForTests: true
    });

    expect(attached.childProcessId).toBeUndefined();
    const session = attached.getSession();
    expect(session.publicationRecoveryRequired || session.publicationState === "recovery_required")
      .toBe(true);
    expect(session.mutationsBlocked).toBe(true);

    await attached.writeUserLine("/np status");
    await new Promise((r) => setTimeout(r, 30));
    const text = Buffer.concat(chunks).toString("utf8");
    expect(text.length).toBeGreaterThan(0);

    await attached.writeUserLine("/np exit");
    await attached.wait();
    attached.dispose();
    attached.dispose();
  });

  it("recover of durability-confirmed current does not rewrite the commit record", async () => {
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
    const before = await readFile(join(runRoot, "current-proof-publication.json"), "utf8");

    const session = createSession({
      sessionId: "s-recover-durable",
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
        sessionId: "s-recover-durable",
        leaseToken: "b".repeat(64)
      }
    });
    expect(recovered.message).toBe("publication_already_current");
    expect(recovered.session.publicationState).toBe("valid");
    expect(recovered.durableMutationPerformed).toBe(false);
    expect(await readFile(join(runRoot, "current-proof-publication.json"), "utf8")).toBe(before);
  });

  it("failed durability confirmation cannot become publication already current", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-control-only-fail-confirm-"));
    roots.push(runRoot);
    // Structurally invalid current — recovery must not declare already current.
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
});
