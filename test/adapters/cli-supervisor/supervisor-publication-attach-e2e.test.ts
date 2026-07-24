/**
 * Real startInternalAttach publication lifecycle with durable admission and real leases.
 * Commands go through the same attached handle; no missing-ownership bypass.
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import { startInternalAttach } from "../../../src/adapters/cli-supervisor/internal-attach/session-start.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import {
  acquireSessionLease,
  bindSessionLeaseChildProcess,
  markSessionLeaseChildProcessPossible,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import { executeSupervisorAdmission } from "../../../src/adapters/cli-supervisor/supervisor-admission/execution.js";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";
import { storeCompletionClaim } from "../../../src/runtime/agent-completion/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import { observeFinalCandidate } from "../../../src/runtime/final-candidate-observation/index.js";
import { resolveRunNormContext } from "../../../src/runtime/run-norm-context/index.js";
import { storeRunNormContext } from "../../../src/runtime/run-norm-context/store.js";
import {
  inspectPublicationLifecycleState
} from "../../../src/runtime/proof-publication-store/index.js";
import {
  armProofPublicationInternalFault
} from "../../../src/runtime/proof-publication-store/internal.js";
import { createCompletionCandidateFixture } from "../../runtime/agent-completion/fixture.js";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function collect(stream: PassThrough) {
  let text = "";
  stream.on("data", (chunk: Buffer | string) => {
    text += chunk.toString();
  });
  return () => text;
}

/**
 * Build a workspace compatible with startInternalAttach (manifest under config/,
 * workspace: "..") with final observation + admitted evidence on the same run root.
 */
async function seedAdmittedFinalCandidate(runId: string) {
  // Manifest text first so completion fixture and attach share one hash.
  const manifestObj = {
    version: "0.5",
    taskId: runId,
    mode: "software-dev",
    goal: "Real attach publication lifecycle.",
    workspace: "..",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [[process.execPath, "-e", "process.exit(0)"]]
    },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: [] }
  };
  const manifestText = `${JSON.stringify(manifestObj, null, 2)}\n`;
  const manifestHash = createHash("sha256").update(manifestText).digest("hex");

  const completion = await createCompletionCandidateFixture(runId, manifestHash);
  roots.push(completion.workspace);
  const manifestPath = join(completion.workspace, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, manifestText);

  const manifest = parseTaskManifest(manifestText);
  const normContext = await resolveRunNormContext({ manifest, manifestHash });
  const contextStored = await storeRunNormContext({
    runRoot: completion.runRoot,
    context: normContext
  });
  if (contextStored.status !== "ok") throw new Error(contextStored.message);
  const taskStored = await initializeStoredTaskRecord({
    runRoot: completion.runRoot,
    manifest,
    manifestHash
  });
  if (taskStored.status !== "ok") throw new Error(taskStored.message);
  const claimStored = await storeCompletionClaim({
    runRoot: completion.runRoot,
    runId,
    sessionId: "session_attach_pub_seed",
    claim: {
      type: "normproof.completion_claim",
      version: AGENT_PROTOCOL_VERSION,
      runId,
      claimId: "claim_attach_pub_seed",
      summary: "work completed",
      isProof: false,
      proofEvidence: false
    },
    sourceFileHash: "9".repeat(64),
    receivedAt: "2026-07-16T01:00:00.000Z"
  });
  if (claimStored.status !== "stored") throw new Error(claimStored.message);

  const profileResourceRoot = fileURLToPath(new URL("../../..", import.meta.url));
  const observeInput = {
    runRoot: completion.runRoot,
    workspaceRoot: completion.workspace,
    runId,
    manifestHash,
    expectedNormContext: normContext,
    profileResourceRoot,
    allowlist: { commands: normContext.verificationPlan.commandMappings },
    pathPolicy: { allowedPathPatterns: ["src/**"], forbiddenPathPatterns: [] as string[] },
    confirmCurrentManifest: async () => true
  };
  expect(await observeFinalCandidate(observeInput)).toMatchObject({ status: "stored" });

  const acquired = await acquireSessionLease({
    runRoot: completion.runRoot,
    runId
  });
  expect(acquired.status).toBe("ok");
  if (acquired.status !== "ok") throw new Error("lease acquire failed");
  expect(await markSessionLeaseChildProcessPossible(acquired.lease)).toMatchObject({
    status: "updated"
  });
  expect(await bindSessionLeaseChildProcess(acquired.lease, process.pid)).toMatchObject({
    status: "updated"
  });

  const session = createSession({
    sessionId: acquired.lease.record.sessionId,
    runId,
    workspaceRoot: completion.workspace,
    runRoot: completion.runRoot,
    activeRunBinding: createActiveRunBinding({
      runId,
      manifestHash,
      normContext
    }),
    profileResourceRoot,
    agentCommand: ["agent"]
  });
  const ownership = {
    runId,
    sessionId: acquired.lease.record.sessionId,
    leaseToken: acquired.lease.record.leaseToken,
    childProcessId: process.pid
  };
  expect(await executeSupervisorAdmission({ session, ownership })).toMatchObject({
    status: "stored",
    decision: "admitted"
  });
  expect(await releaseSessionLease(acquired.lease)).toMatchObject({ status: "released" });

  return {
    workspace: completion.workspace,
    runRoot: completion.runRoot,
    manifestPath,
    manifestHash,
    normContext,
    profileResourceRoot
  };
}

describe("real startInternalAttach publication and recovery lifecycle", () => {
  it("live-child publish through same handle: settle, proof-published, status, exit, lease gone", async () => {
    const runId = "run_attach_pub_e2e_live";
    const fixture = await seedAdmittedFinalCandidate(runId);
    const output = new PassThrough();
    const textOf = collect(output);
    const started = await startInternalAttach({
      manifestPath: fixture.manifestPath,
      agentCommand: [
        process.execPath,
        "-e",
        "process.stdin.resume(); setInterval(() => {}, 1000)"
      ],
      io: { input: new PassThrough(), output },
      profileResourceRoot: fixture.profileResourceRoot
    });
    if (started.status !== "ok") {
      throw new Error(`startInternalAttach failed: ${JSON.stringify(started)}`);
    }

    expect(started.attached.childProcessId).toBeTypeOf("number");
    const leasePath = join(started.attached.getSession().runRoot!, "session-lease.json");
    expect(existsSync(leasePath)).toBe(true);
    const leaseBefore = JSON.parse(await readFile(leasePath, "utf8")) as {
      childProcessMayExist?: true;
      childProcessId?: number;
    };
    expect(leaseBefore.childProcessMayExist).toBe(true);
    expect(leaseBefore.childProcessId).toBe(started.attached.childProcessId);

    await started.attached.writeUserLine("/np publish");
    for (let i = 0; i < 60; i += 1) {
      const session = started.attached.getSession();
      if (session.publicationState === "valid") break;
      await new Promise((r) => setTimeout(r, 100));
    }
    const afterPublish = started.attached.getSession();
    if (afterPublish.publicationState !== "valid") {
      throw new Error(
        `publish did not become valid: state=${afterPublish.publicationState} reason=${afterPublish.publicationReason} out=${textOf()}`
      );
    }
    expect(afterPublish.mutationsBlocked).toBe(true);
    expect(afterPublish.publicationRecoveryRequired).toBe(false);
    expect(existsSync(join(afterPublish.runRoot!, "current-proof-publication.json"))).toBe(true);
    expect(afterPublish.status).toBe("attached");

    await started.attached.writeUserLine("/np status");
    await new Promise((r) => setImmediate(r));
    expect(textOf()).toMatch(/publicationState=valid|proof-published|control-only/i);

    await started.attached.writeUserLine("/np checkpoint");
    await new Promise((r) => setImmediate(r));
    expect(textOf()).toMatch(/proof-published|only \/np status|mutations blocked|not proof mutation/i);

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
    started.attached.dispose();
    started.attached.dispose();
    expect(existsSync(leasePath)).toBe(false);
  }, 90_000);

  it("durability-uncertain restart: real recover handles current absence before creation", async () => {
    const runId = "run_attach_uncertain_recover_e2e";
    const fixture = await seedAdmittedFinalCandidate(runId);
    const runRoot = fixture.runRoot;
    const restoreFault = armProofPublicationInternalFault("before_current_creation");
    try {
      const started = await startInternalAttach({
        manifestPath: fixture.manifestPath,
        agentCommand: [
          process.execPath,
          "-e",
          "process.stdin.resume(); setInterval(() => {}, 1000)"
        ],
        io: { input: new PassThrough(), output: new PassThrough() },
        profileResourceRoot: fixture.profileResourceRoot
      });
      if (started.status !== "ok") {
        throw new Error(`first attach failed: ${JSON.stringify(started)}`);
      }
      await started.attached.writeUserLine("/np publish");
      for (let i = 0; i < 60; i += 1) {
        if (started.attached.getSession().publicationRecoveryRequired) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      const uncertain = started.attached.getSession();
      expect(uncertain.publicationState).not.toBe("valid");
      expect(uncertain.publicationRecoveryRequired).toBe(true);
      const currentPath = join(runRoot, "current-proof-publication.json");
      expect(existsSync(currentPath)).toBe(false);
      const uncertaintyPath = join(
        runRoot,
        "proof-publications",
        "pending",
        ".commit-durability-uncertainty.json"
      );
      expect(existsSync(uncertaintyPath)).toBe(true);
      await started.attached.writeUserLine("/np exit");
      await started.attached.wait();
      started.attached.dispose();
      expect(existsSync(join(runRoot, "session-lease.json"))).toBe(false);

      const output = new PassThrough();
      const textOf = collect(output);
      const restarted = await startInternalAttach({
        manifestPath: fixture.manifestPath,
        agentCommand: [process.execPath, "-e", "process.stdin.resume()"],
        io: { input: new PassThrough(), output },
        profileResourceRoot: fixture.profileResourceRoot
      });
      if (restarted.status !== "ok") {
        throw new Error(`recover attach failed: ${JSON.stringify(restarted)}`);
      }
      expect(restarted.attached.childProcessId).toBeUndefined();
      expect(restarted.attached.getSession().publicationRecoveryRequired).toBe(true);

      await restarted.attached.writeUserLine("/np recover publication");
      for (let i = 0; i < 60; i += 1) {
        if (restarted.attached.getSession().publicationState === "valid") break;
        await new Promise((r) => setTimeout(r, 100));
      }
      const recovered = restarted.attached.getSession();
      if (recovered.publicationState !== "valid") {
        throw new Error(
          `recover did not become valid: state=${recovered.publicationState} reason=${recovered.publicationReason} out=${textOf()}`
        );
      }
      expect(recovered.mutationsBlocked).toBe(true);
      expect(recovered.publicationRecoveryRequired).toBe(false);
      expect(existsSync(uncertaintyPath)).toBe(false);
      expect(existsSync(join(
        runRoot,
        "proof-publications",
        "pending",
        ".commit-durability-settlement.json"
      ))).toBe(true);
      expect(existsSync(join(runRoot, "proof-publications", "committed"))).toBe(true);
      expect(existsSync(join(runRoot, "proof-publications"))).toBe(true);
      expect(existsSync(join(runRoot, "current-proof-publication.json"))).toBe(true);
      await expect(inspectPublicationLifecycleState({
        runRoot,
        runId
      })).resolves.toMatchObject({
        status: "valid",
        durability: { classification: "settled_current" }
      });

      await restarted.attached.writeUserLine("/np status");
      await new Promise((r) => setImmediate(r));
      expect(textOf()).toMatch(/publicationState=valid|proof-published|control-only/i);

      await restarted.attached.writeUserLine("/np exit");
      await restarted.attached.wait();
      restarted.attached.dispose();
      expect(existsSync(join(runRoot, "session-lease.json"))).toBe(false);
    } finally {
      restoreFault();
    }
  }, 120_000);

  it("attached recovery fails closed when canonical state changes before authorization", async () => {
    const runId = "run_attach_uncertain_mismatch_e2e";
    const fixture = await seedAdmittedFinalCandidate(runId);
    const restoreFault = armProofPublicationInternalFault("before_current_creation");
    let first: Awaited<ReturnType<typeof startInternalAttach>> | undefined;
    let recovered: Awaited<ReturnType<typeof startInternalAttach>> | undefined;
    try {
      first = await startInternalAttach({
        manifestPath: fixture.manifestPath,
        agentCommand: [
          process.execPath,
          "-e",
          "process.stdin.resume(); setInterval(() => {}, 1000)"
        ],
        io: { input: new PassThrough(), output: new PassThrough() },
        profileResourceRoot: fixture.profileResourceRoot
      });
      if (first.status !== "ok") throw new Error(`first attach failed: ${JSON.stringify(first)}`);
      await first.attached.writeUserLine("/np publish");
      for (let i = 0; i < 60; i += 1) {
        if (first.attached.getSession().publicationRecoveryRequired) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      expect(first.attached.getSession().publicationRecoveryRequired).toBe(true);
      expect(existsSync(join(fixture.runRoot, "current-proof-publication.json"))).toBe(false);
      await first.attached.writeUserLine("/np exit");
      await first.attached.wait();
      first.attached.dispose();
      expect(existsSync(join(fixture.runRoot, "session-lease.json"))).toBe(false);

      recovered = await startInternalAttach({
        manifestPath: fixture.manifestPath,
        agentCommand: [process.execPath, "-e", "process.stdin.resume()"],
        io: { input: new PassThrough(), output: new PassThrough() },
        profileResourceRoot: fixture.profileResourceRoot
      });
      if (recovered.status !== "ok") {
        throw new Error(`recovery attach failed: ${JSON.stringify(recovered)}`);
      }
      expect(recovered.attached.childProcessId).toBeUndefined();
      await writeFile(
        fixture.manifestPath,
        (await readFile(fixture.manifestPath, "utf8")).replace(
          "Real attach publication lifecycle.",
          "Changed canonical state before recovery."
        )
      );
      await recovered.attached.writeUserLine("/np recover publication");
      await new Promise((r) => setTimeout(r, 250));
      expect(recovered.attached.getSession().publicationRecoveryRequired).toBe(true);
      expect(recovered.attached.getSession().publicationState).toBe("recovery_required");
      expect(existsSync(join(fixture.runRoot, "current-proof-publication.json"))).toBe(false);
      expect(existsSync(join(
        fixture.runRoot,
        "proof-publications",
        "pending",
        ".commit-durability-uncertainty.json"
      ))).toBe(true);
      await recovered.attached.writeUserLine("/np exit");
      await recovered.attached.wait();
      recovered.attached.dispose();
      expect(existsSync(join(fixture.runRoot, "session-lease.json"))).toBe(false);
    } finally {
      if (first?.status === "ok") first.attached.dispose();
      if (recovered?.status === "ok") recovered.attached.dispose();
      restoreFault();
    }
  }, 120_000);
});
