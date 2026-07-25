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
  decorateProofPublicationOperations,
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

function collect(stream: PassThrough) {
  let text = "";
  stream.on("data", (chunk: Buffer | string) => {
    text += chunk.toString();
  });
  return () => text;
}

describe("startInternalAttach publication command path with real lease", () => {
  it("control-only residual: real lease without child, /np recover publication not blocked by child ownership", async () => {
    const { workspace, manifestPath, taskId } = await attachFixture("run_attach_recover_cmd");
    const runRoot = join(workspace, ".normproof", "runs", taskId);
    await mkdir(runRoot, { recursive: true });
    await mkdir(join(runRoot, "proof-publications", "pending", ".publication-mutation"), {
      recursive: true
    });
    await writeFile(
      join(runRoot, "proof-publications", "pending", ".publication-mutation", "orphan.txt"),
      "x"
    );
    await mkdir(join(runRoot, "proof-publications", "committed"), { recursive: true });

    const input = new PassThrough();
    const output = new PassThrough();
    const textOf = collect(output);
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: [process.execPath, "-e", "process.stdin.resume(); setInterval(()=>{}, 1000)"],
      io: { input, output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    expect(started.attached.childProcessId).toBeUndefined();
    const session = started.attached.getSession();
    expect(session.publicationRecoveryRequired || session.publicationState === "recovery_required")
      .toBe(true);

    const leasePath = join(session.runRoot!, "session-lease.json");
    const lease = JSON.parse(await readFile(leasePath, "utf8")) as {
      childProcessMayExist?: true;
      childProcessId?: number;
      leaseToken: string;
      sessionId: string;
      runId: string;
    };
    expect(lease.childProcessMayExist).not.toBe(true);
    expect(lease.childProcessId).toBeUndefined();
    expect(await confirmSessionOwnership({
      runRoot: session.runRoot,
      ownership: {
        runId: lease.runId,
        sessionId: lease.sessionId,
        leaseToken: lease.leaseToken
      }
    })).toMatchObject({ status: "ok" });

    // Exact recover command through the same attached handle and real lease.
    await started.attached.writeUserLine("/np recover publication");
    await new Promise((r) => setImmediate(r));
    const out = textOf();
    expect(out).not.toMatch(/child_unavailable|child process id is unavailable/i);
    expect(out).not.toMatch(/reason=child_unavailable/);
    // Command runs under session ownership; recapture may still fail without admission.
    expect(out.length).toBeGreaterThan(0);

    await started.attached.writeUserLine("/np status");
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
    started.attached.dispose();
    started.attached.dispose();
    expect(existsSync(leasePath)).toBe(false);
  });

  it("durability uncertainty: fresh attach stays recovery-required; /np recover does not clear residual without confirmation", async () => {
    const { workspace, manifestPath, taskId } = await attachFixture("run_attach_uncertain_cmd");
    const runRoot = join(workspace, ".normproof", "runs", taskId);
    await mkdir(runRoot, { recursive: true });

    const published = await publishProofPublication({
      runRoot,
      ...candidateInput(taskId),
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
          ...rootOperations,
          createExclusiveFile: async (directory: string, leafName: string) => {
            const created = await rootOperations.createExclusiveFile(directory, leafName);
            if (leafName !== "current-proof-publication.json") return created;
            return {
              ...created,
              sync: async () => {
                throw new Error("commit sync failed");
              }
            };
          }
        })
      )
    });
    expect(published.status).toBe("unknown");
    await expect(inspectPublicationLifecycleState({
      runRoot,
      runId: taskId
    })).resolves.toMatchObject({
      status: "unresolved",
      reason: "commit_durability_uncertainty"
    });
    const residualPath = join(
      runRoot,
      "proof-publications",
      "pending",
      ".commit-durability-uncertainty.json"
    );
    expect(existsSync(residualPath)).toBe(true);

    const output = new PassThrough();
    const textOf = collect(output);
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: [process.execPath, "-e", "process.stdin.resume()"],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;
    expect(started.attached.childProcessId).toBeUndefined();
    const session = started.attached.getSession();
    expect(session.publicationState).not.toBe("valid");
    expect(session.publicationRecoveryRequired || session.mutationsBlocked).toBe(true);

    await started.attached.writeUserLine("/np recover publication");
    await new Promise((r) => setImmediate(r));
    const out = textOf();
    expect(out).not.toMatch(/reason=child_unavailable|child process id is unavailable/i);
    // Without successful recapture/reconstruct match, residual and recovery remain.
    expect(existsSync(residualPath)).toBe(true);
    const after = started.attached.getSession();
    expect(after.publicationState).not.toBe("valid");

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
    started.attached.dispose();
  });

  it("live-child attach: /np publish is not child_unavailable after settlement path; lease released on exit", async () => {
    const { workspace, manifestPath, taskId } = await attachFixture("run_attach_publish_cmd");
    const output = new PassThrough();
    const textOf = collect(output);
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: [
        process.execPath,
        "-e",
        "process.stdin.resume(); setInterval(() => {}, 1000)"
      ],
      io: { input: new PassThrough(), output }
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

    // Exact publish through the same handle. May fail closed on admission/capture,
    // but must not fail the outer gate as child_unavailable for session-only reasons
    // once ownership is correctly selected (live child uses child-bound, then settles).
    await started.attached.writeUserLine("/np publish");
    // Allow settlement + control path time.
    await new Promise((r) => setTimeout(r, 50));
    const out = textOf();
    expect(out.length).toBeGreaterThan(0);
    // Live child uses child-bound ownership at gate — must not report ownership_missing.
    expect(out).not.toMatch(/reason=ownership_missing/);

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
