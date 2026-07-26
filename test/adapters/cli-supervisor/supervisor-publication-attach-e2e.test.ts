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
import { afterEach, describe, expect, it, vi } from "vitest";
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
  armProofPublicationInternalFault,
  observeProofPublicationInternal
} from "../../../src/runtime/proof-publication-store/internal.js";
import { recoverApplicationPublicationDurability } from "../../../src/adapters/cli-supervisor/proof-publication/application.js";
import * as sealedInputs from "../../../src/adapters/cli-supervisor/proof-publication/sealed-inputs.js";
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

async function prepareApplicationRecovery(runId: string) {
  const fixture = await seedAdmittedFinalCandidate(runId);
  const restoreFault = armProofPublicationInternalFault(
    runId,
    "before_current_creation"
  );
  let first: Awaited<ReturnType<typeof startInternalAttach>> | undefined;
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
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    expect(first.attached.getSession().publicationRecoveryRequired).toBe(true);
    expect(existsSync(join(fixture.runRoot, "current-proof-publication.json"))).toBe(false);
    await first.attached.writeUserLine("/np exit");
    await first.attached.wait();
    first.attached.dispose();
    expect(existsSync(join(fixture.runRoot, "session-lease.json"))).toBe(false);
  } finally {
    if (first?.status === "ok") first.attached.dispose();
    restoreFault();
  }

  const fresh = await startInternalAttach({
    manifestPath: fixture.manifestPath,
    agentCommand: [process.execPath, "-e", "process.stdin.resume()"],
    io: { input: new PassThrough(), output: new PassThrough() },
    profileResourceRoot: fixture.profileResourceRoot
  });
  if (fresh.status !== "ok") throw new Error(`fresh attach failed: ${JSON.stringify(fresh)}`);
  expect(fresh.attached.childProcessId).toBeUndefined();
  expect(fresh.attached.getSession().publicationRecoveryRequired).toBe(true);
  const lease = JSON.parse(await readFile(
    join(fixture.runRoot, "session-lease.json"),
    "utf8"
  )) as { runId: string; sessionId: string; leaseToken: string };
  return {
    fixture,
    attached: fresh.attached,
    ownership: {
      runId: lease.runId,
      sessionId: lease.sessionId,
      leaseToken: lease.leaseToken
    }
  };
}

describe("real startInternalAttach publication and recovery lifecycle", () => {
  it("application pre-create authorization fails closed on real lease loss", async () => {
    const prepared = await prepareApplicationRecovery("run_attach_app_lease_loss");
    const uncertaintyPath = join(
      prepared.fixture.runRoot,
      "proof-publications",
      "pending",
      ".commit-durability-uncertainty.json"
    );
    const before = await readFile(uncertaintyPath);
    const leasePath = join(prepared.fixture.runRoot, "session-lease.json");
    const originalLease = await readFile(leasePath);
    const observation = observeProofPublicationInternal("run_attach_app_lease_loss");
    const realCapture = sealedInputs.capturePublicationInputs;
    let captureCalls = 0;
    const capture = vi.spyOn(sealedInputs, "capturePublicationInputs").mockImplementation(
      async (input) => {
        captureCalls += 1;
        if (captureCalls === 2) {
          const lease = JSON.parse(await readFile(leasePath, "utf8")) as Record<string, unknown>;
          await writeFile(leasePath, `${JSON.stringify({ ...lease, leaseToken: "0".repeat(64) })}\n`);
        }
        return realCapture(input);
      }
    );
    try {
      const result = await recoverApplicationPublicationDurability({
        session: prepared.attached.getSession(),
        ownership: prepared.ownership,
        manifestPath: prepared.fixture.manifestPath,
        taskManifest: parseTaskManifest(await readFile(prepared.fixture.manifestPath, "utf8")),
        taskManifestHash: prepared.fixture.manifestHash,
        runNormContext: prepared.fixture.normContext
      });
      expect(result).toEqual({
        status: "unconfirmed",
        reason: "pre_create_authorization_stale",
        durableMutationPerformed: true
      });
      expect(captureCalls).toBe(2);
      expect(observation.events.some(({ kind }) => kind === "current_create")).toBe(false);
      await expect(readFile(join(prepared.fixture.runRoot, "current-proof-publication.json")))
        .rejects.toThrow();
      await expect(readFile(uncertaintyPath)).resolves.toEqual(before);
    } finally {
      capture.mockRestore();
      observation.restore();
      await writeFile(leasePath, originalLease);
      await prepared.attached.writeUserLine("/np exit");
      await prepared.attached.wait();
      prepared.attached.dispose();
      expect(existsSync(join(prepared.fixture.runRoot, "session-lease.json"))).toBe(false);
    }
  }, 120_000);

  it("application pre-create authorization blocks on a real child becoming live", async () => {
    const prepared = await prepareApplicationRecovery("run_attach_app_child_uncertain");
    const uncertaintyPath = join(
      prepared.fixture.runRoot,
      "proof-publications",
      "pending",
      ".commit-durability-uncertainty.json"
    );
    const before = await readFile(uncertaintyPath);
    const observation = observeProofPublicationInternal("run_attach_app_child_uncertain");
    const realCapture = sealedInputs.capturePublicationInputs;
    let captureCalls = 0;
    const capture = vi.spyOn(sealedInputs, "capturePublicationInputs").mockImplementation(
      async (input) => {
        captureCalls += 1;
        const result = await realCapture(input);
        if (captureCalls === 1) {
          (prepared.ownership as { childProcessId?: number }).childProcessId = process.pid;
        }
        return result;
      }
    );
    try {
      const result = await recoverApplicationPublicationDurability({
        session: prepared.attached.getSession(),
        ownership: prepared.ownership,
        manifestPath: prepared.fixture.manifestPath,
        taskManifest: parseTaskManifest(await readFile(prepared.fixture.manifestPath, "utf8")),
        taskManifestHash: prepared.fixture.manifestHash,
        runNormContext: prepared.fixture.normContext
      });
      expect(result).toEqual({
        status: "unconfirmed",
        reason: "pre_create_authorization_blocked",
        durableMutationPerformed: true
      });
      expect(captureCalls).toBe(1);
      expect(observation.events.some(({ kind }) => kind === "current_create")).toBe(false);
      await expect(readFile(join(prepared.fixture.runRoot, "current-proof-publication.json")))
        .rejects.toThrow();
      await expect(readFile(uncertaintyPath)).resolves.toEqual(before);
    } finally {
      capture.mockRestore();
      observation.restore();
      await prepared.attached.writeUserLine("/np exit");
      await prepared.attached.wait();
      prepared.attached.dispose();
      expect(existsSync(join(prepared.fixture.runRoot, "session-lease.json"))).toBe(false);
    }
  }, 120_000);

  it("application pre-create authorization rejects a real canonical recapture change", async () => {
    const prepared = await prepareApplicationRecovery("run_attach_app_canonical_change");
    const uncertaintyPath = join(
      prepared.fixture.runRoot,
      "proof-publications",
      "pending",
      ".commit-durability-uncertainty.json"
    );
    const before = await readFile(uncertaintyPath);
    const originalManifest = await readFile(prepared.fixture.manifestPath, "utf8");
    const observation = observeProofPublicationInternal("run_attach_app_canonical_change");
    const realCapture = sealedInputs.capturePublicationInputs;
    let captureCalls = 0;
    const capture = vi.spyOn(sealedInputs, "capturePublicationInputs").mockImplementation(
      async (input) => {
        captureCalls += 1;
        if (captureCalls === 2) {
          await writeFile(
            prepared.fixture.manifestPath,
            originalManifest.replace("Real attach publication lifecycle.", "Changed canonical state.")
          );
        }
        return realCapture(input);
      }
    );
    try {
      const result = await recoverApplicationPublicationDurability({
        session: prepared.attached.getSession(),
        ownership: prepared.ownership,
        manifestPath: prepared.fixture.manifestPath,
        taskManifest: parseTaskManifest(originalManifest),
        taskManifestHash: prepared.fixture.manifestHash,
        runNormContext: prepared.fixture.normContext
      });
      expect(result).toEqual({
        status: "unconfirmed",
        reason: "pre_create_authorization_stale",
        durableMutationPerformed: true
      });
      expect(captureCalls).toBe(2);
      expect(observation.events.some(({ kind }) => kind === "current_create")).toBe(false);
      await expect(readFile(join(prepared.fixture.runRoot, "current-proof-publication.json")))
        .rejects.toThrow();
      await expect(readFile(uncertaintyPath)).resolves.toEqual(before);
    } finally {
      capture.mockRestore();
      observation.restore();
      await prepared.attached.writeUserLine("/np exit");
      await prepared.attached.wait();
      prepared.attached.dispose();
      expect(existsSync(join(prepared.fixture.runRoot, "session-lease.json"))).toBe(false);
    }
  }, 120_000);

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
    let observation: ReturnType<typeof observeProofPublicationInternal> | undefined;
    const restoreFault = armProofPublicationInternalFault(
      runId,
      "before_current_creation"
    );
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
      const uncertainty = JSON.parse(await readFile(uncertaintyPath, "utf8")) as {
        publicationCandidateIdentity: string;
      };
      await started.attached.writeUserLine("/np exit");
      await started.attached.wait();
      started.attached.dispose();
      expect(existsSync(join(runRoot, "session-lease.json"))).toBe(false);

      observation = observeProofPublicationInternal(runId);
      const recoveryEvents = observation.events;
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
      const syncedFiles = recoveryEvents
        .filter(({ kind }) => kind === "sync_file")
        .map(({ path }) => path);
      const syncedDirectories = recoveryEvents
        .filter(({ kind }) => kind === "sync_directory")
        .map(({ path }) => path);
      const currentCreateIndices = recoveryEvents
        .map(({ kind }, index) => kind === "current_create" ? index : -1)
        .filter((index) => index >= 0);
      expect(currentCreateIndices).toHaveLength(1);
      const currentCreateIndex = currentCreateIndices[0]!;
      const uncertaintySyncIndex = recoveryEvents.findIndex(({ kind, path }) =>
        kind === "sync_file" && path.endsWith("/.commit-durability-uncertainty.json"));
      const pendingSyncIndex = recoveryEvents.findIndex(({ kind, path }, index) =>
        index > uncertaintySyncIndex
        && kind === "sync_directory" && path.endsWith("/proof-publications/pending"));
      const currentFileSyncIndex = recoveryEvents.findIndex(({ kind, path }) =>
        kind === "sync_file" && path.endsWith("/current-proof-publication.json"));
      let runRootSyncIndex = -1;
      for (let index = recoveryEvents.length - 1; index >= 0; index -= 1) {
        const event = recoveryEvents[index]!;
        if (event.kind === "sync_directory" && event.path === runRoot) {
          runRootSyncIndex = index;
          break;
        }
      }
      expect(uncertaintySyncIndex).toBeGreaterThanOrEqual(0);
      expect(recoveryEvents[0]).toMatchObject({
        kind: "sync_file",
        path: expect.stringContaining(".commit-durability-uncertainty.json")
      });
      const committedArtifactSyncIndices = [
        "verdict.json",
        "ledger.json",
        "final-proof-summary.json"
      ].map((leaf) => recoveryEvents.findIndex(({ kind, path }) =>
        kind === "sync_file" && path.endsWith(`/${leaf}`)));
      const committedDirectorySyncIndex = recoveryEvents.findIndex(({ kind, path }) =>
        kind === "sync_directory"
        && path.endsWith(`/${uncertainty.publicationCandidateIdentity}`));
      const committedRootSyncIndex = recoveryEvents.findIndex(({ kind, path }) =>
        kind === "sync_directory" && path.endsWith("/proof-publications/committed"));
      const publicationRootSyncIndex = recoveryEvents.findIndex(({ kind, path }) =>
        kind === "sync_directory" && path.endsWith("/proof-publications"));
      expect(currentCreateIndex).toBeGreaterThanOrEqual(0);
      expect(pendingSyncIndex).toBeGreaterThanOrEqual(0);
      expect(pendingSyncIndex).toBeLessThan(currentCreateIndex);
      expect(committedArtifactSyncIndices.every((index) => index >= 0)).toBe(true);
      expect(committedArtifactSyncIndices.every((index) => index < currentCreateIndex)).toBe(true);
      expect(committedDirectorySyncIndex).toBeGreaterThanOrEqual(0);
      expect(committedDirectorySyncIndex).toBeLessThan(currentCreateIndex);
      expect(committedRootSyncIndex).toBeGreaterThanOrEqual(0);
      expect(committedRootSyncIndex).toBeLessThan(currentCreateIndex);
      expect(publicationRootSyncIndex).toBeGreaterThanOrEqual(0);
      expect(publicationRootSyncIndex).toBeLessThan(currentCreateIndex);
      expect(currentFileSyncIndex).toBeGreaterThan(currentCreateIndex);
      expect(runRootSyncIndex).toBeGreaterThan(currentFileSyncIndex);
      expect(syncedFiles.some((path) => path.endsWith("/verdict.json"))).toBe(true);
      expect(syncedFiles.some((path) => path.endsWith("/ledger.json"))).toBe(true);
      expect(syncedFiles.some((path) => path.endsWith("/final-proof-summary.json"))).toBe(true);
      expect(syncedFiles.some((path) => path.endsWith("/current-proof-publication.json"))).toBe(true);
      expect(syncedDirectories.some((path) => path.endsWith(`/${uncertainty.publicationCandidateIdentity}`))).toBe(true);
      expect(syncedDirectories.some((path) => path.endsWith("/proof-publications/committed"))).toBe(true);
      expect(syncedDirectories.some((path) => path.endsWith("/proof-publications"))).toBe(true);
      expect(syncedDirectories).toContain(runRoot);

      await restarted.attached.writeUserLine("/np status");
      await new Promise((r) => setImmediate(r));
      expect(textOf()).toMatch(/publicationState=valid|proof-published|control-only/i);

      await restarted.attached.writeUserLine("/np exit");
      await restarted.attached.wait();
      restarted.attached.dispose();
      expect(existsSync(join(runRoot, "session-lease.json"))).toBe(false);
    } finally {
      observation?.restore();
      restoreFault();
    }
  }, 120_000);

  it("attached recovery fails closed when canonical state changes before authorization", async () => {
    const runId = "run_attach_uncertain_mismatch_e2e";
    const fixture = await seedAdmittedFinalCandidate(runId);
    const restoreFault = armProofPublicationInternalFault(
      runId,
      "before_current_creation"
    );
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
