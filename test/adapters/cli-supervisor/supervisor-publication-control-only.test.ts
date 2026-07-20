import { existsSync } from "node:fs";
import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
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
  confirmDurableCurrentPublication,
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
  it("real attach with live child: settle before durable publication, then control-only status/exit/dispose", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-control-only-live-"));
    roots.push(runRoot);

    const output = new PassThrough();
    const chunks: Buffer[] = [];
    output.on("data", (c: Buffer) => chunks.push(c));

    // Capture the live child process from the real attach spawn path.
    let liveChild: ChildProcessWithoutNullStreams | null = null;
    const attached = attachSupervisor({
      agentCommand: [
        process.execPath,
        "-e",
        "process.stdin.resume(); setInterval(() => {}, 1000)"
      ],
      io: { input: new PassThrough(), output },
      sessionId: "session-live-pub",
      runId: task.taskId,
      workspaceRoot: runRoot,
      runRoot,
      allowMissingOwnershipForTests: true,
      spawnAgent: (command, args, options) => {
        liveChild = spawn(command, args, {
          stdio: options.stdio,
          env: process.env,
          ...(options.cwd !== undefined ? { cwd: options.cwd } : {})
        }) as ChildProcessWithoutNullStreams;
        return liveChild;
      }
    });

    const childPid = attached.childProcessId;
    expect(childPid).toBeTypeOf("number");
    expect(liveChild).not.toBeNull();
    expect(isProcessDefinitelyAbsent(childPid!)).toBe(false);

    // While child is live, publish without settlement hooks cannot begin store mutation.
    const liveSession = createSession({
      sessionId: "session-live-pub",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    const blocked = await executeSupervisorPublish({
      session: liveSession,
      ownership: {
        runId: task.taskId,
        sessionId: "session-live-pub",
        leaseToken: "a".repeat(64),
        childProcessId: childPid
      }
    });
    expect(blocked.message).toBe("child_settlement_unconfirmed");
    expect(blocked.storeStatus).toBe("not_attempted");
    await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();

    // Production-shaped settlement against the real attach child (with exit observer).
    const child = liveChild!;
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
        const onClose = (code: number | null, signal: NodeJS.Signals | null) => {
          notify(code, signal);
        };
        child.on("close", onClose);
        return () => {
          child.off("close", onClose);
        };
      }
    });
    expect(["settled", "already_absent"]).toContain(settlement);
    expect(isProcessDefinitelyAbsent(childPid!)).toBe(true);

    // Only after child absence: durable proof publication materializes.
    const published = await publishProofPublication({
      runRoot,
      ...baseIdentity(),
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: proofPublicationOperations
    });
    expect(published.status).toBe("published");
    expect(existsSync(join(runRoot, "current-proof-publication.json"))).toBe(true);

    attached.dispose();
    attached.dispose();

    const controlOut = new PassThrough();
    const controlChunks: Buffer[] = [];
    controlOut.on("data", (c: Buffer) => controlChunks.push(c));
    const controlOnly = attachSupervisor({
      agentCommand: [process.execPath, "-e", "process.stdin.resume()"],
      io: { input: new PassThrough(), output: controlOut },
      sessionId: "session-control-after-pub",
      runId: task.taskId,
      workspaceRoot: runRoot,
      runRoot,
      suppressChildSpawn: true,
      publicationTerminal: "valid",
      allowMissingOwnershipForTests: true
    });
    expect(controlOnly.childProcessId).toBeUndefined();
    let session = controlOnly.getSession();
    session = await refreshPublicationProjection({
      ...session,
      runRoot,
      workspaceRoot: runRoot
    });
    expect(session.publicationState).toBe("valid");
    expect(session.mutationsBlocked).toBe(true);

    await controlOnly.writeUserLine("/np status");
    await controlOnly.writeUserLine("/np checkpoint");
    await new Promise((r) => setImmediate(r));
    const text = Buffer.concat(controlChunks).toString("utf8");
    expect(text).toMatch(/control-only|publicationState=valid|proof-published/i);

    await controlOnly.writeUserLine("/np exit");
    await controlOnly.wait();
    controlOnly.dispose();
    controlOnly.dispose();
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
    await new Promise((r) => setImmediate(r));
    expect(Buffer.concat(chunks).toString("utf8").length).toBeGreaterThan(0);

    await attached.writeUserLine("/np exit");
    await attached.wait();
    attached.dispose();
    attached.dispose();
  });

  it("recover of durable current without rewrite after independent identity match", async () => {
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
    const before = await readFile(join(runRoot, "current-proof-publication.json"), "utf8");

    // Store durability confirmation with reconstructed expectation (no rewrite).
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

    const session = createSession({
      sessionId: "s-recover-durable",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    // Without recapture config, recovery still may confirm via store disk re-audit.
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
