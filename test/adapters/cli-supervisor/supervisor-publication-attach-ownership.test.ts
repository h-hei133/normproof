import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { startInternalAttach } from "../../../src/adapters/cli-supervisor/internal-attach/session-start.js";
import { confirmSessionOwnership } from "../../../src/adapters/cli-supervisor/session-lifecycle/live-ownership.js";
import {
  inspectPublicationLifecycleState
} from "../../../src/runtime/proof-publication-store/index.js";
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

const execFileAsync = promisify(execFile);
const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function attachFixture(taskId: string) {
  const root = await mkdtemp(join(tmpdir(), "np-attach-own-"));
  roots.push(root);
  const workspace = join(root, "workspace");
  const manifestPath = join(workspace, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await mkdir(workspace, { recursive: true });
  await execFileAsync("git", ["init", "-q"], { cwd: workspace });
  const manifest = {
    version: "0.5",
    taskId,
    mode: "software-dev",
    goal: "Control-only ownership attach.",
    workspace: "..",
    allowsMutation: true,
    verification: { required: false, commands: [] }
  };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return { root, workspace, manifestPath, taskId };
}

const createdAt = "2026-07-19T04:05:06.000Z";
function candidateInput(taskId: string) {
  const task = {
    version: "0.5",
    taskId,
    mode: "software-dev",
    goal: "Control-only ownership attach.",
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

describe("startInternalAttach publication ownership and residual restart", () => {
  it("suppress-child recovery residual uses session-owned lease without child-possible", async () => {
    const { workspace, manifestPath, taskId } = await attachFixture("run_attach_recovery_own");
    const runRoot = join(workspace, ".normproof", "runs", taskId);
    await mkdir(runRoot, { recursive: true });
    // Residual mutation → recovery required → suppress child spawn.
    await mkdir(join(runRoot, "proof-publications", "pending", ".publication-mutation"), {
      recursive: true
    });
    await writeFile(
      join(runRoot, "proof-publications", "pending", ".publication-mutation", "orphan.txt"),
      "x"
    );
    // Valid shape needs committed sibling for root shape; keep residual unresolved.
    await mkdir(join(runRoot, "proof-publications", "committed"), { recursive: true });

    const input = new PassThrough();
    const output = new PassThrough();
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: [process.execPath, "-e", "process.stdin.resume(); setInterval(()=>{}, 1000)"],
      io: { input, output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    // No live child when recovery residual is present.
    expect(started.attached.childProcessId).toBeUndefined();
    const session = started.attached.getSession();
    expect(session.publicationRecoveryRequired || session.publicationState === "recovery_required")
      .toBe(true);

    const leasePath = join(session.runRoot!, "session-lease.json");
    expect(existsSync(leasePath)).toBe(true);
    const lease = JSON.parse(await readFile(leasePath, "utf8")) as {
      childProcessMayExist?: true;
      childProcessId?: number;
      leaseToken: string;
      sessionId: string;
      runId: string;
    };
    expect(lease.childProcessMayExist).not.toBe(true);
    expect(lease.childProcessId).toBeUndefined();

    const sessionOwn = await confirmSessionOwnership({
      runRoot: session.runRoot,
      ownership: {
        runId: lease.runId,
        sessionId: lease.sessionId,
        leaseToken: lease.leaseToken
      }
    });
    expect(sessionOwn).toMatchObject({ status: "ok" });

    await started.attached.writeUserLine("/np status");
    await started.attached.writeUserLine("/np exit");
    const final = await started.attached.wait();
    expect(["exited", "failed", "attached"]).toContain(final.status);
    started.attached.dispose();
    started.attached.dispose();
    expect(existsSync(leasePath)).toBe(false);
  });

  it("durability uncertainty residual keeps fresh attach recovery-required despite readable current", async () => {
    const { workspace, manifestPath, taskId } = await attachFixture("run_attach_uncertainty");
    const runRoot = join(workspace, ".normproof", "runs", taskId);
    await mkdir(runRoot, { recursive: true });

    // Produce readable current + residual via store fault.
    const published = await publishProofPublication({
      runRoot,
      ...candidateInput(taskId),
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: {
        ...proofPublicationOperations,
        createExclusiveFile: async (directory: string, leafName: string) => {
          const created = await proofPublicationOperations.createExclusiveFile(directory, leafName);
          if (leafName !== "current-proof-publication.json") return created;
          return {
            ...created,
            sync: async () => {
              throw new Error("commit sync failed");
            }
          };
        }
      }
    });
    expect(published.status).toBe("unknown");
    await expect(readFile(join(runRoot, "current-proof-publication.json"), "utf8"))
      .resolves.toContain("publicationCandidateIdentity");
    await expect(inspectPublicationLifecycleState({
      runRoot,
      runId: taskId
    })).resolves.toMatchObject({
      status: "unresolved",
      reason: "commit_durability_uncertainty"
    });

    const started = await startInternalAttach({
      manifestPath,
      agentCommand: [process.execPath, "-e", "process.stdin.resume()"],
      io: { input: new PassThrough(), output: new PassThrough() }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;
    expect(started.attached.childProcessId).toBeUndefined();
    const session = started.attached.getSession();
    expect(session.publicationState).not.toBe("valid");
    expect(session.publicationRecoveryRequired || session.mutationsBlocked).toBe(true);

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
    started.attached.dispose();
  });

  it("live-child attach binds child on lease then exit releases ownership", async () => {
    const { workspace, manifestPath, taskId } = await attachFixture("run_attach_live_lease");
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: [
        process.execPath,
        "-e",
        "process.stdin.resume(); setInterval(() => {}, 1000)"
      ],
      io: { input: new PassThrough(), output: new PassThrough() }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;
    expect(started.attached.childProcessId).toBeTypeOf("number");
    const session = started.attached.getSession();
    const leasePath = join(session.runRoot!, "session-lease.json");
    const lease = JSON.parse(await readFile(leasePath, "utf8")) as {
      childProcessMayExist?: true;
      childProcessId?: number;
    };
    expect(lease.childProcessMayExist).toBe(true);
    expect(lease.childProcessId).toBe(started.attached.childProcessId);

    await started.attached.writeUserLine("/np status");
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
    started.attached.dispose();
    started.attached.dispose();
    expect(existsSync(leasePath)).toBe(false);
    void workspace;
    void taskId;
  });
});
