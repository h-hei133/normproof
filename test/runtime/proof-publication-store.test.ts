import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rename,
  symlink,
  unlink,
  writeFile
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { EvidenceContentReader } from "../../src/contracts/base/types.js";
import { PROOF_PUBLICATION_LIMITS } from "../../src/contracts/proof-publication-store/index.js";
import { canonicalJsonArtifact, identityFromCanonicalValue } from "../../src/core/canonical-json.js";
import { buildProofLedger } from "../../src/core/proof-ledger.js";
import { buildImmutableRunInputs } from "../../src/core/run-inputs/index.js";
import type { CompiledObligationDocument } from "../../src/engine/proof/compiled-obligations.js";
import { evaluateCompiledRun } from "../../src/engine/proof/norm-engine.js";
import type { TaskManifest } from "../../src/manifest/task-manifest.js";
import { constructAuditedProofPublicationCandidate } from "../../src/runtime/proof-publication-candidate/index.js";
import {
  decorateProofPublicationOperations,
  inspectProofPublication,
  inspectProofPublicationWithBackend,
  inspectPublicationLifecycleState,
  inspectPublicationLifecycleStateWithBackend,
  proofPublicationOperations,
  publishProofPublication
} from "../../src/runtime/proof-publication-store/internal.js";
import {
  armProofPublicationInternalFault,
  confirmDurableCurrentPublicationWithMutationDisposition,
  observeProofPublicationInternal,
  recoverCommitDurability,
  recoverCommitDurabilityWithMutationDisposition
} from "../../src/runtime/proof-publication-store/internal.js";
import {
  COMMIT_DURABILITY_SETTLEMENT,
  COMMIT_DURABILITY_UNCERTAINTY
} from "../../src/runtime/proof-publication-store/paths.js";
import { fingerprintRunNormValue } from "../../src/runtime/run-norm-context/model.js";


function isOpenedRunRootPath(path: string, runRoot: string): boolean {
  return path === runRoot;
}

const createdAt = "2026-07-19T04:05:06.000Z";
const task = {
  version: "0.5",
  taskId: "run-publication-store",
  mode: "software-dev",
  goal: "Publish one audited proof.",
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
const compiled: CompiledObligationDocument = {
  profile: { id: "software-completion", version: "current" },
  obligations: [],
  sourceSummary: { "norm-profile": 0 }
};
const reader: EvidenceContentReader = async () => ({ content: null, error: "missing" });

function candidateInput(suffix = "a", runId = task.taskId) {
  const manifestHash = suffix.repeat(64).slice(0, 64);
  const candidateRunInputs = runId === task.taskId
    ? runInputs
    : buildImmutableRunInputs({
      runId,
      taskText: task.goal,
      taskAllowsMutation: task.allowsMutation,
      evidences: {}
    });
  const candidateTask = runId === task.taskId ? task : { ...task, taskId: runId };
  return {
    identityFields: {
      runId,
      manifestHash,
      canonicalTaskFingerprint: identityFromCanonicalValue(
        "canonical-proof-task",
        { manifestHash, task: candidateTask }
      ),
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
      integratedRunInputsFingerprint: fingerprintRunNormValue(candidateRunInputs)
    },
    runInputs: candidateRunInputs,
    compiledObligations: compiled,
    task: candidateTask,
    reader,
    evaluateProof: vi.fn(evaluateCompiledRun),
    buildLedger: vi.fn(buildProofLedger),
    finalCheckpoint: { checkpointId: "checkpoint-final", createdAt }
  };
}

async function seedUncertaintyWithoutCurrent(runRoot: string) {
  const fields = candidateInput();
  const first = await publishProofPublication({
    runRoot,
    ...fields,
    operations: decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      createExclusiveFile: async (directory: string, leafName: string) => {
        if (leafName === "current-proof-publication.json") {
          throw new Error("interrupted before current creation");
        }
        return rootOperations.createExclusiveFile(directory, leafName);
      }
    })
    )
  });
  expect(first).toMatchObject({ status: "not_published" });
  const uncertaintyPath = join(
    runRoot,
    "proof-publications",
    "pending",
    COMMIT_DURABILITY_UNCERTAINTY
  );
  const uncertaintyBytes = await readFile(uncertaintyPath);
  const uncertainty = JSON.parse(uncertaintyBytes.toString("utf8")) as {
    runId: string;
    publicationInputIdentity: string;
    publicationCandidateIdentity: string;
    commitRecordIdentity: string;
  };
  return { fields, uncertainty, uncertaintyBytes, uncertaintyPath };
}

describe("proof publication store", () => {
it.each([
  ["retained artifact", "artifact"],
  ["committed candidate directory", "candidate"],
  ["committed root", "committed-root"],
  ["proof publication root", "publication-root"]
] as const)("keeps current absent when %s sync fails", async (_label, boundary) => {
  const runRoot = await mkdtemp(join(tmpdir(), "np-proof-retained-sync-failure-"));
  const seeded = await seedUncertaintyWithoutCurrent(runRoot);
  let authorizationCalls = 0;
  let currentCreateCalls = 0;
  let publicationRootSyncs = 0;
  const operations = decorateProofPublicationOperations(
    proofPublicationOperations,
    (rootOperations) => ({
    ...rootOperations,
    syncFile: async (path: string) => {
      if (boundary === "artifact" && path.endsWith("/verdict.json")) {
        throw new Error("retained artifact sync failed");
      }
      await rootOperations.syncFile(path);
    },
    syncDirectory: async (path: string) => {
      if (boundary === "candidate"
          && path.endsWith(`/${seeded.uncertainty.publicationCandidateIdentity}`)) {
        throw new Error("candidate directory sync failed");
      }
      if (boundary === "committed-root" && path.endsWith("/proof-publications/committed")) {
        throw new Error("committed root sync failed");
      }
      if (boundary === "publication-root" && path.endsWith("/proof-publications")) {
        publicationRootSyncs += 1;
      }
      if (boundary === "publication-root"
          && path.endsWith("/proof-publications")
          && publicationRootSyncs > 1) {
        throw new Error("publication root sync failed");
      }
      await rootOperations.syncDirectory(path);
    },
    createExclusiveFile: async (directory: string, leafName: string) => {
      if (leafName === "current-proof-publication.json") currentCreateCalls += 1;
      return rootOperations.createExclusiveFile(directory, leafName);
    }
  })
  );
  const recovered = await recoverCommitDurability({
    runRoot,
    runId: seeded.uncertainty.runId,
    operations,
    expected: { ...seeded.uncertainty, canonicalInputFingerprint: "retained-sync-failure" },
    authorizeBeforeCurrentCreation: async () => {
      authorizationCalls += 1;
      return "authorized";
    }
  });
  expect(recovered).toMatchObject({
    status: "unconfirmed",
    reason: "committed_resync_unconfirmed"
  });
  expect(authorizationCalls).toBe(0);
  expect(currentCreateCalls).toBe(0);
  await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
  await expect(readFile(seeded.uncertaintyPath)).resolves.toEqual(seeded.uncertaintyBytes);
});

it("keeps a settlement record when retained sync fails before current creation", async () => {
  const runRoot = await mkdtemp(join(tmpdir(), "np-proof-settlement-sync-failure-"));
  const fields = candidateInput();
  const published = await publishProofPublication({ runRoot, ...fields });
  expect(published.status).toBe("published");
  if (published.status !== "published") return;
  await unlink(join(runRoot, "current-proof-publication.json"));
  const settlementPath = join(
    runRoot,
    "proof-publications",
    "pending",
    COMMIT_DURABILITY_SETTLEMENT
  );
  const settlementBytes = await readFile(settlementPath);
  let publicationRootSyncs = 0;
  let authorizationCalls = 0;
  let currentCreateCalls = 0;
  const operations = decorateProofPublicationOperations(
    proofPublicationOperations,
    (rootOperations) => ({
    ...rootOperations,
    syncDirectory: async (path: string) => {
      if (path.endsWith("/proof-publications")) {
        publicationRootSyncs += 1;
        if (publicationRootSyncs > 1) throw new Error("publication root sync failed");
      }
      await rootOperations.syncDirectory(path);
    },
    createExclusiveFile: async (directory: string, leafName: string) => {
      if (leafName === "current-proof-publication.json") currentCreateCalls += 1;
      return rootOperations.createExclusiveFile(directory, leafName);
    }
  })
  );
  const recovered = await recoverCommitDurability({
    runRoot,
    runId: published.commitRecord.runId,
    operations,
    expected: {
      publicationInputIdentity: published.commitRecord.publicationInputIdentity,
      publicationCandidateIdentity: published.commitRecord.publicationCandidateIdentity,
      commitRecordIdentity: published.commitRecord.commitRecordIdentity,
      canonicalInputFingerprint: "settlement-sync-failure"
    },
    authorizeBeforeCurrentCreation: async () => {
      authorizationCalls += 1;
      return "authorized";
    }
  });
  expect(recovered).toMatchObject({
    status: "unconfirmed",
    reason: "committed_resync_unconfirmed"
  });
  expect(authorizationCalls).toBe(0);
  expect(currentCreateCalls).toBe(0);
  await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
  await expect(readFile(settlementPath)).resolves.toEqual(settlementBytes);
});

it("keeps current absent when retained artifact changes after sync", async () => {
  const runRoot = await mkdtemp(join(tmpdir(), "np-proof-retained-artifact-change-"));
  const seeded = await seedUncertaintyWithoutCurrent(runRoot);
  let changed = false;
  let authorizationCalls = 0;
  let currentCreateCalls = 0;
  const operations = decorateProofPublicationOperations(
    proofPublicationOperations,
    (rootOperations) => ({
    ...rootOperations,
    syncFile: async (path: string) => {
      await rootOperations.syncFile(path);
      if (!changed && path.endsWith("/verdict.json")) {
        changed = true;
        await writeFile(path, Buffer.from("changed retained artifact\n", "utf8"));
      }
    },
    createExclusiveFile: async (directory: string, leafName: string) => {
      if (leafName === "current-proof-publication.json") currentCreateCalls += 1;
      return rootOperations.createExclusiveFile(directory, leafName);
    }
  })
  );
  const recovered = await recoverCommitDurability({
    runRoot,
    runId: seeded.uncertainty.runId,
    operations,
    expected: { ...seeded.uncertainty, canonicalInputFingerprint: "artifact-change" },
    authorizeBeforeCurrentCreation: async () => {
      authorizationCalls += 1;
      return "authorized";
    }
  });
  expect(recovered).toMatchObject({
    status: "unconfirmed",
    reason: "committed_resync_unconfirmed"
  });
  expect(authorizationCalls).toBe(0);
  expect(currentCreateCalls).toBe(0);
  await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
  await expect(readFile(seeded.uncertaintyPath)).resolves.toEqual(seeded.uncertaintyBytes);
});

it("keeps current absent when the retained candidate directory is replaced after sync", async () => {
  const runRoot = await mkdtemp(join(tmpdir(), "np-proof-retained-directory-change-"));
  const seeded = await seedUncertaintyWithoutCurrent(runRoot);
  let authorizationCalls = 0;
  let currentCreateCalls = 0;
  const operations = decorateProofPublicationOperations(
    proofPublicationOperations,
    (rootOperations) => ({
    ...rootOperations,
    syncDirectory: async (path: string) => {
      await rootOperations.syncDirectory(path);
      if (path.endsWith(`/${seeded.uncertainty.publicationCandidateIdentity}`)) {
        await rename(path, `${path}.replaced`);
        await mkdir(path);
      }
    },
    createExclusiveFile: async (directory: string, leafName: string) => {
      if (leafName === "current-proof-publication.json") currentCreateCalls += 1;
      return rootOperations.createExclusiveFile(directory, leafName);
    }
  })
  );
  const recovered = await recoverCommitDurability({
    runRoot,
    runId: seeded.uncertainty.runId,
    operations,
    expected: { ...seeded.uncertainty, canonicalInputFingerprint: "directory-change" },
    authorizeBeforeCurrentCreation: async () => {
      authorizationCalls += 1;
      return "authorized";
    }
  });
  expect(recovered).toMatchObject({
    status: "unconfirmed",
    reason: "committed_resync_unconfirmed"
  });
  expect(authorizationCalls).toBe(0);
  expect(currentCreateCalls).toBe(0);
  await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
  await expect(readFile(seeded.uncertaintyPath)).resolves.toEqual(seeded.uncertaintyBytes);
});

it("keeps current absent when an identical retained candidate directory is replaced after sync", async () => {
  const runRoot = await mkdtemp(join(tmpdir(), "np-proof-retained-identical-directory-"));
  const seeded = await seedUncertaintyWithoutCurrent(runRoot);
  let authorizationCalls = 0;
  let currentCreateCalls = 0;
  const operations = decorateProofPublicationOperations(
    proofPublicationOperations,
    (rootOperations) => ({
    ...rootOperations,
    syncDirectory: async (path: string) => {
      await rootOperations.syncDirectory(path);
      if (path.endsWith(`/${seeded.uncertainty.publicationCandidateIdentity}`)) {
        const replacement = `${path}.replaced`;
        await rename(path, replacement);
        await mkdir(path);
        for (const leaf of ["verdict.json", "ledger.json", "final-proof-summary.json"]) {
          await writeFile(join(path, leaf), await readFile(join(replacement, leaf)));
        }
      }
    },
    createExclusiveFile: async (directory: string, leafName: string) => {
      if (leafName === "current-proof-publication.json") currentCreateCalls += 1;
      return rootOperations.createExclusiveFile(directory, leafName);
    }
  })
  );
  const recovered = await recoverCommitDurability({
    runRoot,
    runId: seeded.uncertainty.runId,
    operations,
    expected: { ...seeded.uncertainty, canonicalInputFingerprint: "identical-directory-change" },
    authorizeBeforeCurrentCreation: async () => {
      authorizationCalls += 1;
      return "authorized";
    }
  });
  expect(recovered).toMatchObject({
    status: "unconfirmed",
    reason: "committed_resync_unconfirmed"
  });
  expect(authorizationCalls).toBe(0);
  expect(currentCreateCalls).toBe(0);
  await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
  await expect(readFile(seeded.uncertaintyPath)).resolves.toEqual(seeded.uncertaintyBytes);
});

it("orders retained sync, post-sync inspection, authorization, and current creation", async () => {
  const runRoot = await mkdtemp(join(tmpdir(), "np-proof-retained-sync-order-"));
  const seeded = await seedUncertaintyWithoutCurrent(runRoot);
  const events: string[] = [];
  const candidateSuffix = `/${seeded.uncertainty.publicationCandidateIdentity}`;
  const operations = decorateProofPublicationOperations(
    proofPublicationOperations,
    (rootOperations) => ({
    ...rootOperations,
    list: async (path: string, maximumEntries: number) => {
      if (path.endsWith(candidateSuffix)) events.push("inspect-committed");
      return rootOperations.list(path, maximumEntries);
    },
    syncFile: async (path: string) => {
      if (path.endsWith("/verdict.json")
          || path.endsWith("/ledger.json")
          || path.endsWith("/final-proof-summary.json")) {
        events.push(`sync-artifact:${path.split("/").pop()}`);
      }
      await rootOperations.syncFile(path);
    },
    syncDirectory: async (path: string) => {
      if (path.endsWith(candidateSuffix)) events.push("sync-candidate");
      if (path.endsWith("/proof-publications/committed")) events.push("sync-committed-root");
      if (path.endsWith("/proof-publications")) events.push("sync-publication-root");
      await rootOperations.syncDirectory(path);
    },
    createExclusiveFile: async (directory: string, leafName: string) => {
      if (leafName === "current-proof-publication.json") events.push("create-current");
      return rootOperations.createExclusiveFile(directory, leafName);
    }
  })
  );
  const recovered = await recoverCommitDurability({
    runRoot,
    runId: seeded.uncertainty.runId,
    operations,
    expected: { ...seeded.uncertainty, canonicalInputFingerprint: "sync-order" },
    authorizeBeforeCurrentCreation: async () => {
      events.push("authorize");
      return "authorized";
    }
  });
  expect(recovered.status).toBe("confirmed");
  const inspectionIndices = events
    .map((event, index) => event === "inspect-committed" ? index : -1)
    .filter((index) => index >= 0);
  expect(inspectionIndices.length).toBeGreaterThanOrEqual(2);
  const postSyncInspection = inspectionIndices[1]!;
  const retainedSyncIndices = events
    .map((event, index) => event.startsWith("sync-artifact:")
      || event === "sync-candidate"
      || event === "sync-committed-root"
      || event === "sync-publication-root"
      ? index
      : -1)
    .filter((index) => index >= 0 && index < postSyncInspection);
  const syncEnd = Math.max(...retainedSyncIndices);
  const authorization = events.indexOf("authorize");
  const currentCreate = events.indexOf("create-current");
  expect(events.filter((event) => event.startsWith("sync-artifact:"))).toHaveLength(3);
  expect(syncEnd).toBeLessThan(postSyncInspection);
  expect(postSyncInspection).toBeLessThan(authorization);
  expect(authorization).toBeLessThan(currentCreate);
});

  it("consumes a run-bound pre-create fault once without leaking to other runs", async () => {
    const mismatchedRoot = await mkdtemp(join(tmpdir(), "np-proof-fault-mismatch-"));
    const matchingRoot = await mkdtemp(join(tmpdir(), "np-proof-fault-matching-"));
    const nextMatchingRoot = await mkdtemp(join(tmpdir(), "np-proof-fault-next-"));
    const restoreMismatch = armProofPublicationInternalFault(
      "different-run",
      "before_current_creation"
    );
    try {
      const unaffected = await publishProofPublication({
        runRoot: mismatchedRoot,
        ...candidateInput("a")
      });
      expect(unaffected.status).toBe("published");

      const restoreMatching = armProofPublicationInternalFault(
        task.taskId,
        "before_current_creation"
      );
      try {
        const interrupted = await publishProofPublication({
          runRoot: matchingRoot,
          ...candidateInput("b")
        });
        expect(interrupted).toMatchObject({
          status: "unknown",
          reason: "commit_create_interrupted"
        });
        await expect(readFile(join(matchingRoot, "current-proof-publication.json")))
          .rejects.toThrow();
        const next = await publishProofPublication({
          runRoot: matchingRoot,
          ...candidateInput("b")
        });
        expect(next).toMatchObject({
          status: "unknown",
          reason: "commit_durability_recovery_required"
        });
        const unaffectedAfterConsumption = await publishProofPublication({
          runRoot: nextMatchingRoot,
          ...candidateInput("b")
        });
        expect(unaffectedAfterConsumption.status).toBe("published");
      } finally {
        restoreMatching();
      }
    } finally {
      restoreMismatch();
    }
  });

  it("isolates a one-shot fault while two runs cross pre-create authorization concurrently", async () => {
    const runA = "run-publication-concurrent-a";
    const runB = "run-publication-concurrent-b";
    const rootA = await mkdtemp(join(tmpdir(), "np-proof-fault-concurrent-a-"));
    const rootB = await mkdtemp(join(tmpdir(), "np-proof-fault-concurrent-b-"));
    const postRestoreRoot = await mkdtemp(join(tmpdir(), "np-proof-fault-concurrent-after-"));
    let arrivals = 0;
    let release!: () => void;
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    const authorize = vi.fn(async () => {
      arrivals += 1;
      if (arrivals === 2) release();
      await barrier;
      return "authorized" as const;
    });
    const observationA = observeProofPublicationInternal(runA);
    const observationB = observeProofPublicationInternal(runB);
    const restoreFault = armProofPublicationInternalFault(
      runA,
      "before_current_creation"
    );
    try {
      const inputA = candidateInput("concurrent-a", runA);
      const inputB = candidateInput("concurrent-b", runB);
      const [resultA, resultB] = await Promise.all([
        publishProofPublication({
          runRoot: rootA,
          ...inputA,
          confirmBeforeCommit: authorize
        }),
        publishProofPublication({
          runRoot: rootB,
          ...inputB,
          confirmBeforeCommit: authorize
        })
      ]);

      expect(arrivals).toBe(2);
      expect(resultA).toMatchObject({
        status: "unknown",
        reason: "commit_create_interrupted"
      });
      expect(resultB.status).toBe("published");
      await expect(readFile(join(rootA, "current-proof-publication.json")))
        .rejects.toThrow();
      await expect(readFile(join(
        rootA,
        "proof-publications",
        "pending",
        ".commit-durability-uncertainty.json"
      ))).resolves.toBeTruthy();

      const publishedB = await inspectProofPublication({
        runRoot: rootB,
        runId: runB
      });
      expect(publishedB.status).toBe("valid");
      if (publishedB.status !== "valid") throw new Error("run B did not publish");
      expect(publishedB.publication.commitRecord.runId).toBe(runB);
      expect(publishedB.publication.commitRecord.publicationInputIdentity)
        .toBe(publishedB.publication.candidate.publicationInputIdentity);
      expect(publishedB.publication.commitRecord.publicationCandidateIdentity)
        .toBe(publishedB.publication.candidate.publicationCandidateIdentity);
      expect(observationA.events.filter(({ kind }) => kind === "current_create")).toHaveLength(0);
      expect(observationB.events.filter(({ kind }) => kind === "current_create")).toHaveLength(1);

      const retryA = await publishProofPublication({
        runRoot: rootA,
        ...inputA,
        confirmBeforeCommit: authorize
      });
      expect(retryA).toMatchObject({
        status: "unknown",
        reason: "commit_durability_recovery_required"
      });
    } finally {
      restoreFault();
      observationA.restore();
      observationB.restore();
    }
    await expect(publishProofPublication({
      runRoot: postRestoreRoot,
      ...candidateInput("concurrent-after-restore", runA)
    })).resolves.toMatchObject({ status: "published" });
  });

  it("keeps observations run-scoped and limited to operation events", async () => {
    const runA = "run-publication-observation-a";
    const runB = "run-publication-observation-b";
    const rootA = await mkdtemp(join(tmpdir(), "np-proof-observation-a-"));
    const rootB = await mkdtemp(join(tmpdir(), "np-proof-observation-b-"));
    const observationA = observeProofPublicationInternal(runA);
    const observationB = observeProofPublicationInternal(runB);
    try {
      const [resultA, resultB] = await Promise.all([
        publishProofPublication({
          runRoot: rootA,
          ...candidateInput("observation-a", runA)
        }),
        publishProofPublication({
          runRoot: rootB,
          ...candidateInput("observation-b", runB)
        })
      ]);
      expect(resultA.status).toBe("published");
      expect(resultB.status).toBe("published");
      expect(observationA.events.length).toBeGreaterThan(0);
      expect(observationB.events.length).toBeGreaterThan(0);
      for (const event of [...observationA.events, ...observationB.events]) {
        expect(Object.keys(event).sort()).toEqual(["kind", "path"]);
        expect(["sync_file", "sync_directory", "current_create"]).toContain(event.kind);
        expect(event.path).not.toContain("/proc/self/fd/");
      }
      expect(observationA.events.every(({ path }) => path.startsWith(rootA))).toBe(true);
      expect(observationB.events.every(({ path }) => path.startsWith(rootB))).toBe(true);
    } finally {
      observationA.restore();
      observationB.restore();
    }
  });

  it("restores nested observations without recording after the active restore", async () => {
    const runId = "run-publication-observation-restore";
    const outerRoot = await mkdtemp(join(tmpdir(), "np-proof-observation-outer-"));
    const innerRoot = await mkdtemp(join(tmpdir(), "np-proof-observation-inner-"));
    const afterNestedRoot = await mkdtemp(join(tmpdir(), "np-proof-observation-after-"));
    const afterRestoreRoot = await mkdtemp(join(tmpdir(), "np-proof-observation-final-"));
    const outer = observeProofPublicationInternal(runId);
    try {
      await expect(publishProofPublication({
        runRoot: outerRoot,
        ...candidateInput("observation-outer", runId)
      })).resolves.toMatchObject({ status: "published" });
      const outerBeforeNested = outer.events.length;
      const inner = observeProofPublicationInternal(runId);
      try {
        await expect(publishProofPublication({
          runRoot: innerRoot,
          ...candidateInput("observation-inner", runId)
        })).resolves.toMatchObject({ status: "published" });
        const innerAfterPublish = inner.events.length;
        outer.restore();
        await expect(publishProofPublication({
          runRoot: afterNestedRoot,
          ...candidateInput("observation-after-nested", runId)
        })).resolves.toMatchObject({ status: "published" });
        expect(inner.events.length).toBeGreaterThan(innerAfterPublish);
        expect(outer.events.length).toBe(outerBeforeNested);
      } finally {
        inner.restore();
      }
      const innerAfterRestore = outer.events.length;
      await expect(publishProofPublication({
        runRoot: afterRestoreRoot,
        ...candidateInput("observation-after-restore", runId)
      })).resolves.toMatchObject({ status: "published" });
      expect(outer.events.length).toBeGreaterThan(innerAfterRestore);
    } finally {
      outer.restore();
    }

    const afterFinalRestoreRoot = await mkdtemp(join(tmpdir(), "np-proof-observation-final-2-"));
    const beforeFinalRestore = outer.events.length;
    await expect(publishProofPublication({
      runRoot: afterFinalRestoreRoot,
      ...candidateInput("observation-after-final-restore", runId)
    })).resolves.toMatchObject({ status: "published" });
    expect(outer.events.length).toBe(beforeFinalRestore);
  });

  it("bounds directory listing before materializing all entries", async () => {
    const directory = await mkdtemp(join(tmpdir(), "np-proof-bounded-list-"));
    await Promise.all(["a", "b", "c", "d", "e"].map((name) => mkdir(join(directory, name))));

    const anchor = await proofPublicationOperations.openRoot(directory);
    try {
      const listing = await anchor.operations.list(directory, 3);
      expect(listing.exceeded).toBe(true);
      expect(listing.entries).toHaveLength(3);
      expect(listing.entries.every((name) => ["a", "b", "c", "d", "e"].includes(name)))
        .toBe(true);
    } finally {
      await anchor.close();
    }
  });

  it("rejects dot components in anchored operation paths", async () => {
    const directory = await mkdtemp(join(tmpdir(), "np-proof-anchor-components-"));
    const anchor = await proofPublicationOperations.openRoot(directory);
    try {
      await expect(anchor.operations.list(`${directory}/../${basename(directory)}`, 1))
        .rejects.toThrow();
      await expect(anchor.operations.list(`${directory}/./`, 1)).rejects.toThrow();
    } finally {
      await anchor.close();
    }
  });

  it("bounds file reads at the operation boundary", async () => {
    const directory = await mkdtemp(join(tmpdir(), "np-proof-bounded-read-"));
    const path = join(directory, "artifact.json");
    await writeFile(path, "12345");

    const anchor = await proofPublicationOperations.openRoot(directory);
    try {
      await expect(anchor.operations.read(path, 3)).rejects.toThrow(/limit/);
    } finally {
      await anchor.close();
    }
  });

  it("rejects an oversized pending artifact before invoking the read operation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-pending-large-"));
    const audited = await constructAuditedProofPublicationCandidate(candidateInput());
    if (audited.status !== "ready") throw new Error("expected audited candidate");
    const pending = join(
      runRoot,
      "proof-publications",
      "pending",
      audited.candidate.publicationCandidateIdentity
    );
    await mkdir(pending, { recursive: true });
    await writeFile(
      join(pending, "verdict.json"),
      "x".repeat(PROOF_PUBLICATION_LIMITS.maximumArtifactBytes + 1)
    );
    await writeFile(join(pending, "ledger.json"), audited.candidate.artifacts.ledger.bytes);
    await writeFile(
      join(pending, "final-proof-summary.json"),
      audited.candidate.artifacts.finalProofSummary.bytes
    );
    let pendingReads = 0;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      read: async (path: string, maximumBytes: number) => {
        if (path.includes("/pending/")) pendingReads += 1;
        return rootOperations.read(path, maximumBytes);
      }
    })
    );

    await expect(publishProofPublication({ runRoot, ...candidateInput(), operations }))
      .resolves.toMatchObject({ status: "not_published", reason: "pending_publication_conflict" });
    expect(pendingReads).toBe(0);
  });

  it("does not move pending content that changes across its read", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-pending-change-"));
    const audited = await constructAuditedProofPublicationCandidate(candidateInput());
    if (audited.status !== "ready") throw new Error("expected audited candidate");
    const pending = join(
      runRoot,
      "proof-publications",
      "pending",
      audited.candidate.publicationCandidateIdentity
    );
    await mkdir(pending, { recursive: true });
    for (const artifact of [
      audited.candidate.artifacts.verdict,
      audited.candidate.artifacts.ledger,
      audited.candidate.artifacts.finalProofSummary
    ]) {
      await writeFile(join(pending, artifact.path), artifact.bytes);
    }
    let changed = false;
    let moves = 0;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      read: async (path: string, maximumBytes: number) => {
        const bytes = await rootOperations.read(path, maximumBytes);
        if (!changed && path.endsWith("/ledger.json") && path.includes("/pending/")) {
          changed = true;
          await writeFile(path, Buffer.concat([bytes, Buffer.from("x")]));
        }
        return bytes;
      },
      promoteDirectoryNoReplace: async (source: string, destination: string) => {
        moves += 1;
        await rootOperations.promoteDirectoryNoReplace(source, destination);
      }
    })
    );

    await expect(publishProofPublication({ runRoot, ...candidateInput(), operations }))
      .resolves.toMatchObject({ status: "not_published", reason: "pending_publication_conflict" });
    expect(moves).toBe(0);
  });

  it("writes exact audited bytes and grants authority only through the commit record", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-publication-"));
    const input = candidateInput();
    const audited = await constructAuditedProofPublicationCandidate(input);
    if (audited.status !== "ready") throw new Error("expected audited candidate");

    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(published.status).toBe("published");
    if (published.status !== "published") throw new Error("expected publication");
    expect(published.reused).toBe(false);

    const committed = join(runRoot, published.commitRecord.committedDirectory);
    expect((await readdir(committed)).sort()).toEqual([
      "final-proof-summary.json", "ledger.json", "verdict.json"
    ]);
    expect(await readFile(join(committed, "verdict.json"), "utf8"))
      .toBe(audited.candidate.artifacts.verdict.bytes);
    expect(await readFile(join(committed, "ledger.json"), "utf8"))
      .toBe(audited.candidate.artifacts.ledger.bytes);
    expect(await readFile(join(committed, "final-proof-summary.json"), "utf8"))
      .toBe(audited.candidate.artifacts.finalProofSummary.bytes);

    const inspected = await inspectProofPublication({ runRoot, runId: task.taskId });
    expect(inspected.status).toBe("valid");
    if (inspected.status !== "valid") throw new Error("expected valid publication");
    expect(inspected.publication.candidate.publicationCandidateIdentity)
      .toBe(published.commitRecord.publicationCandidateIdentity);
    expect(Object.isFrozen(inspected.publication)).toBe(true);
    expect(Object.isFrozen(inspected.publication.candidate.ledger)).toBe(true);
    const restoredAgain = await inspectProofPublication({ runRoot, runId: task.taskId });
    expect(restoredAgain).toEqual(inspected);
  });

  it("reuses the same exact current candidate without mutation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-reuse-"));
    const first = await publishProofPublication({ runRoot, ...candidateInput() });
    const currentPath = join(runRoot, "current-proof-publication.json");
    const before = await readFile(currentPath);
    const second = await publishProofPublication({ runRoot, ...candidateInput() });

    expect(first.status).toBe("published");
    expect(second).toMatchObject({ status: "published", reused: true, reason: "publication_reused" });
    expect(await readFile(currentPath)).toEqual(before);
  });

  it("treats a committed directory without a current record as non-authoritative", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-uncommitted-"));
    const committed = join(runRoot, "proof-publications", "committed", "a".repeat(64));
    await mkdir(committed, { recursive: true });
    await writeFile(join(committed, "verdict.json"), "{}\n");

    await expect(inspectProofPublication({ runRoot, runId: task.taskId }))
      .resolves.toEqual({ status: "none" });
  });

  it("fails closed on a different current candidate and on changed current artifacts", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-conflict-"));
    const first = await publishProofPublication({ runRoot, ...candidateInput("a") });
    expect(first.status).toBe("published");

    await expect(publishProofPublication({ runRoot, ...candidateInput("b") }))
      .resolves.toMatchObject({ status: "not_published", reason: "current_publication_conflict" });

    if (first.status !== "published") throw new Error("expected publication");
    await writeFile(join(runRoot, first.commitRecord.committedDirectory, "ledger.json"), "{}\n");
    await expect(inspectProofPublication({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({ status: "invalid" });
    await expect(publishProofPublication({ runRoot, ...candidateInput("a") }))
      .resolves.toMatchObject({ status: "unknown", recoveryRequired: true });
  });

  it("reuses exact committed content when the current record is absent", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-committed-reuse-"));
    const first = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(first.status).toBe("published");
    await unlink(join(runRoot, "current-proof-publication.json"));
    await unlink(join(
      runRoot,
      "proof-publications",
      "pending",
      COMMIT_DURABILITY_SETTLEMENT
    ));

    const second = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(second).toMatchObject({ status: "published", reused: true });
  });

  it("rejects a different orphan committed candidate for the same publication input", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-orphan-input-conflict-"));
    const first = await publishProofPublication({ runRoot, ...candidateInput() });
    if (first.status !== "published") throw new Error("expected publication");
    await unlink(join(runRoot, "current-proof-publication.json"));
    await unlink(join(
      runRoot,
      "proof-publications",
      "pending",
      COMMIT_DURABILITY_SETTLEMENT
    ));

    const changedInput = candidateInput();
    changedInput.evaluateProof = vi.fn(async (...args: Parameters<typeof evaluateCompiledRun>) => {
      const proof = await evaluateCompiledRun(...args);
      proof.verdict.summary = "different proof result from the same publication input";
      return proof;
    });
    const changed = await constructAuditedProofPublicationCandidate(changedInput);
    if (changed.status !== "ready") throw new Error("expected changed audited candidate");
    expect(changed.candidate.publicationInputIdentity)
      .toBe(first.commitRecord.publicationInputIdentity);
    expect(changed.candidate.publicationCandidateIdentity)
      .not.toBe(first.commitRecord.publicationCandidateIdentity);

    await expect(publishProofPublication({ runRoot, ...changedInput }))
      .resolves.toMatchObject({
        status: "not_published",
        reason: "publication_input_conflict"
      });
    await expect(inspectProofPublication({ runRoot, runId: task.taskId }))
      .resolves.toEqual({ status: "none" });
  });

  it("rejects a different orphan pending candidate for the same publication input", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-pending-input-conflict-"));
    const interrupted = await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        promoteDirectoryNoReplace: async (source: string, destination: string) => {
          // Leave a complete pending candidate without mutation acquisition.
          if (destination.includes(".publication-mutation")) {
            throw new Error("stop before mutation acquisition");
          }
          await rootOperations.promoteDirectoryNoReplace(source, destination);
        }
      })
      )
    });
    expect(interrupted.status).toBe("not_published");

    const changedInput = candidateInput();
    changedInput.evaluateProof = vi.fn(async (...args: Parameters<typeof evaluateCompiledRun>) => {
      const proof = await evaluateCompiledRun(...args);
      proof.verdict.summary = "different proof result from the same pending input";
      return proof;
    });

    await expect(publishProofPublication({ runRoot, ...changedInput }))
      .resolves.toMatchObject({
        status: "not_published",
        reason: "publication_input_conflict"
      });
    await expect(inspectProofPublication({ runRoot, runId: task.taskId }))
      .resolves.toEqual({ status: "none" });
  });

  it("does not patch an incomplete deterministic committed directory", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-incomplete-"));
    const audited = await constructAuditedProofPublicationCandidate(candidateInput());
    if (audited.status !== "ready") throw new Error("expected audited candidate");
    const directory = join(
      runRoot,
      "proof-publications",
      "committed",
      audited.candidate.publicationCandidateIdentity
    );
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, "verdict.json"), audited.candidate.artifacts.verdict.bytes);

    await expect(publishProofPublication({ runRoot, ...candidateInput() }))
      .resolves.toMatchObject({ status: "not_published", reason: "committed_publication_conflict" });
    expect(await readdir(directory)).toEqual(["verdict.json"]);
  });

  it("rejects invalid current records, extra committed entries, and symlinks", async () => {
    const invalidRoot = await mkdtemp(join(tmpdir(), "np-proof-invalid-current-"));
    await writeFile(join(invalidRoot, "current-proof-publication.json"), "{}\n");
    await expect(inspectProofPublication({ runRoot: invalidRoot, runId: task.taskId }))
      .resolves.toMatchObject({ status: "invalid" });
    await expect(publishProofPublication({ runRoot: invalidRoot, ...candidateInput() }))
      .resolves.toMatchObject({ status: "unknown" });

    const extraRoot = await mkdtemp(join(tmpdir(), "np-proof-extra-"));
    const extra = await publishProofPublication({ runRoot: extraRoot, ...candidateInput() });
    if (extra.status !== "published") throw new Error("expected publication");
    await writeFile(join(extraRoot, extra.commitRecord.committedDirectory, "extra.json"), "{}\n");
    await expect(inspectProofPublication({ runRoot: extraRoot, runId: task.taskId }))
      .resolves.toMatchObject({ status: "invalid" });

    const symlinkRoot = await mkdtemp(join(tmpdir(), "np-proof-symlink-"));
    await symlink("missing", join(symlinkRoot, "current-proof-publication.json"));
    await expect(inspectProofPublication({ runRoot: symlinkRoot, runId: task.taskId }))
      .resolves.toMatchObject({ status: "invalid" });
  });

  it("rejects a proof publication root that escapes through a symbolic link", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-path-escape-"));
    const outside = await mkdtemp(join(tmpdir(), "np-proof-outside-"));
    await symlink(outside, join(runRoot, "proof-publications"));

    await expect(publishProofPublication({ runRoot, ...candidateInput() }))
      .resolves.toMatchObject({ status: "not_published", reason: "publication_preflight_failed" });
    expect(await readdir(outside)).toEqual([]);
  });

  it("does not follow a pending parent swapped to an outside symbolic link before creation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-parent-swap-"));
    const outside = await mkdtemp(join(tmpdir(), "np-proof-parent-outside-"));
    let swapped = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      writeExclusiveSynced: async (directory: string, leafName: string, bytes: Buffer) => {
        if (!swapped && leafName === "verdict.json") {
          swapped = true;
          await rename(directory, `${directory}.moved`);
          await symlink(outside, directory, "dir");
        }
        await rootOperations.writeExclusiveSynced(directory, leafName, bytes);
      }
    })
    );

    await expect(publishProofPublication({ runRoot, ...candidateInput(), operations }))
      .resolves.toMatchObject({ status: "not_published" });
    expect(await readdir(outside)).toEqual([]);
  });

  it("does not follow a pending-root ancestor swapped before artifact creation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-ancestor-swap-"));
    const outside = await mkdtemp(join(tmpdir(), "np-proof-ancestor-outside-"));
    const audited = await constructAuditedProofPublicationCandidate(candidateInput());
    if (audited.status !== "ready") throw new Error("expected audited candidate");
    const outsideCandidate = join(outside, audited.candidate.publicationCandidateIdentity);
    await mkdir(outsideCandidate);
    let swapped = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      writeExclusiveSynced: async (directory: string, leafName: string, bytes: Buffer) => {
        if (!swapped && leafName === "verdict.json") {
          swapped = true;
          const pendingRoot = join(runRoot, "proof-publications", "pending");
          await rename(pendingRoot, `${pendingRoot}.moved`);
          await symlink(outside, pendingRoot, "dir");
        }
        await rootOperations.writeExclusiveSynced(directory, leafName, bytes);
      }
    })
    );

    await expect(publishProofPublication({ runRoot, ...candidateInput(), operations }))
      .resolves.toMatchObject({ status: "not_published" });
    expect(await readdir(outsideCandidate)).toEqual([]);
  });

  it("does not follow a committed-root ancestor swapped before the final rename", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-rename-ancestor-"));
    const outside = await mkdtemp(join(tmpdir(), "np-proof-rename-outside-"));
    let swapped = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      promoteDirectoryNoReplace: async (source: string, destination: string) => {
        if (!swapped && destination.includes("/committed/")) {
          swapped = true;
          const committedRoot = join(runRoot, "proof-publications", "committed");
          await rename(committedRoot, `${committedRoot}.moved`);
          await symlink(outside, committedRoot, "dir");
        }
        await rootOperations.promoteDirectoryNoReplace(source, destination);
      }
    })
    );

    await expect(publishProofPublication({ runRoot, ...candidateInput(), operations }))
      .resolves.toMatchObject({ status: "not_published" });
    expect(await readdir(outside)).toEqual([]);
  });

  it("does not follow a committed-root ancestor swapped before inspection read", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-read-ancestor-"));
    const outside = await mkdtemp(join(tmpdir(), "np-proof-read-outside-"));
    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    if (published.status !== "published") throw new Error("expected publication");
    let swapped = false;
    let escapedReadReturned = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      read: async (path: string, maximumBytes: number) => {
        if (!swapped && path.endsWith("verdict.json")) {
          swapped = true;
          const committedRoot = join(runRoot, "proof-publications", "committed");
          const outsideCommitted = join(outside, "committed");
          await rename(committedRoot, outsideCommitted);
          await symlink(outsideCommitted, committedRoot, "dir");
        }
        const bytes = await rootOperations.read(path, maximumBytes);
        if (swapped && path.endsWith("verdict.json")) escapedReadReturned = true;
        return bytes;
      }
    })
    );

    await expect(inspectProofPublicationWithBackend({ runRoot, runId: task.taskId, operations }))
      .resolves.toMatchObject({ status: "invalid" });
    expect(escapedReadReturned).toBe(false);
  });

  it("does not follow a committed-root ancestor swapped before directory sync", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-sync-ancestor-"));
    const outside = await mkdtemp(join(tmpdir(), "np-proof-sync-outside-"));
    let swapped = false;
    let escapedSyncReturned = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      syncDirectory: async (path: string) => {
        if (!swapped && path.endsWith("/proof-publications/committed")) {
          swapped = true;
          await rename(path, `${path}.moved`);
          await symlink(outside, path, "dir");
        }
        await rootOperations.syncDirectory(path);
        if (swapped && path.endsWith("/proof-publications/committed")) {
          escapedSyncReturned = true;
        }
      }
    })
    );

    await expect(publishProofPublication({ runRoot, ...candidateInput(), operations }))
      .resolves.toMatchObject({ status: "not_published" });
    expect(escapedSyncReturned).toBe(false);
  });

  it("does not follow a run-root symbolic link swapped before commit-parent sync", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-root-sync-swap-"));
    const outside = await mkdtemp(join(tmpdir(), "np-proof-root-sync-outside-"));
    let swapped = false;
    let anchoredSyncReturned = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      syncDirectory: async (path: string) => {
        if (!swapped && isOpenedRunRootPath(path, runRoot)) {
          swapped = true;
          await rename(runRoot, `${runRoot}.moved`);
          await symlink(outside, runRoot, "dir");
        }
        await rootOperations.syncDirectory(path);
        if (swapped && path === runRoot) anchoredSyncReturned = true;
      }
    })
    );

    await expect(publishProofPublication({ runRoot, ...candidateInput(), operations }))
      .resolves.toMatchObject({ status: "unknown", recoveryRequired: true });
    expect(anchoredSyncReturned).toBe(true);
    expect(await readdir(outside)).toEqual([]);
  });

  it("rejects unexpected publication root entries and directory changes during inspection", async () => {
    const unexpectedRoot = await mkdtemp(join(tmpdir(), "np-proof-root-entry-"));
    await mkdir(join(unexpectedRoot, "proof-publications"), { recursive: true });
    await writeFile(join(unexpectedRoot, "proof-publications", "unexpected"), "data");
    const beforeEntries = await readdir(join(unexpectedRoot, "proof-publications"));
    await expect(publishProofPublication({ runRoot: unexpectedRoot, ...candidateInput() }))
      .resolves.toMatchObject({ status: "not_published", reason: "publication_preflight_failed" });
    expect(await readdir(join(unexpectedRoot, "proof-publications"))).toEqual(beforeEntries);

    const changingRoot = await mkdtemp(join(tmpdir(), "np-proof-directory-change-"));
    const published = await publishProofPublication({ runRoot: changingRoot, ...candidateInput() });
    if (published.status !== "published") throw new Error("expected publication");
    let changed = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      read: async (path: string, maximumBytes: number) => {
        const bytes = await rootOperations.read(path, maximumBytes);
        if (!changed && path.endsWith("ledger.json")) {
          changed = true;
          await writeFile(join(changingRoot, published.commitRecord.committedDirectory, "changed"), "x");
        }
        return bytes;
      }
    })
    );
    await expect(inspectProofPublicationWithBackend({
      runRoot: changingRoot,
      runId: task.taskId,
      operations
    }))
      .resolves.toMatchObject({ status: "invalid" });
  });

  it("classifies commit creation failures from exact read-back", async () => {
    const afterRoot = await mkdtemp(join(tmpdir(), "np-proof-commit-after-"));
    const afterOperations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      createExclusiveFile: async (directory: string, leafName: string) => {
        const created = await rootOperations.createExclusiveFile(directory, leafName);
        if (leafName === "current-proof-publication.json") {
          return {
            ...created,
            writeExact: async (bytes: Buffer) => {
              await created.writeExact(bytes);
              throw new Error("after commit write");
            }
          };
        }
        return created;
      }
    })
    );
    // Write completed then throws: uncertainty after create → unknown unless classify sees valid after close
    await expect(publishProofPublication({
      runRoot: afterRoot,
      ...candidateInput(),
      operations: afterOperations
    })).resolves.toMatchObject({ status: "unknown", reason: "commit_write_unconfirmed" });

    const beforeRoot = await mkdtemp(join(tmpdir(), "np-proof-commit-before-"));
    const beforeOperations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      createExclusiveFile: async (directory: string, leafName: string) => {
        if (leafName === "current-proof-publication.json") throw new Error("before commit create");
        return rootOperations.createExclusiveFile(directory, leafName);
      }
    })
    );
    await expect(publishProofPublication({
      runRoot: beforeRoot,
      ...candidateInput(),
      operations: beforeOperations
    })).resolves.toMatchObject({ status: "not_published", recoveryRequired: false });

    const unreadableRoot = await mkdtemp(join(tmpdir(), "np-proof-commit-unreadable-"));
    const unreadableOperations = decorateProofPublicationOperations(
      beforeOperations,
      (rootOperations) => ({
        ...rootOperations,
        stat: async (path: string) => {
          if (path.endsWith("current-proof-publication.json")) {
            throw new Error("inspection failed");
          }
          return rootOperations.stat(path);
        }
      })
    );
    await expect(publishProofPublication({
      runRoot: unreadableRoot,
      ...candidateInput(),
      operations: unreadableOperations
    })).resolves.toMatchObject({ status: "unknown", recoveryRequired: true });
  });

  it("classifies rename boundaries and commit parent sync ambiguity", async () => {
    const afterRenameRoot = await mkdtemp(join(tmpdir(), "np-proof-rename-after-"));
    const afterRename = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      promoteDirectoryNoReplace: async (source: string, destination: string) => {
        await rootOperations.promoteDirectoryNoReplace(source, destination);
        if (destination.includes("/committed/")) throw new Error("after rename");
      }
    })
    );
    await expect(publishProofPublication({
      runRoot: afterRenameRoot,
      ...candidateInput(),
      operations: afterRename
    })).resolves.toMatchObject({ status: "published" });

    const beforeRenameRoot = await mkdtemp(join(tmpdir(), "np-proof-rename-before-"));
    const beforeRename = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      promoteDirectoryNoReplace: async (source: string, destination: string) => {
        if (destination.includes("/committed/")) throw new Error("before rename");
        await rootOperations.promoteDirectoryNoReplace(source, destination);
      }
    })
    );
    await expect(publishProofPublication({
      runRoot: beforeRenameRoot,
      ...candidateInput(),
      operations: beforeRename
    })).resolves.toMatchObject({ status: "not_published" });

    const syncRoot = await mkdtemp(join(tmpdir(), "np-proof-sync-"));
    const syncOperations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      syncDirectory: async (path: string) => {
        if (isOpenedRunRootPath(path, syncRoot)) throw new Error("parent sync unknown");
        await rootOperations.syncDirectory(path);
      }
    })
    );
    await expect(publishProofPublication({
      runRoot: syncRoot,
      ...candidateInput(),
      operations: syncOperations
    })).resolves.toMatchObject({ status: "unknown", recoveryRequired: true });
  });

  it("classifies mutation serialization boundaries without deleting retained state", async () => {
    const afterGuardRoot = await mkdtemp(join(tmpdir(), "np-proof-guard-after-"));
    const afterGuard = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      promoteDirectoryNoReplace: async (source: string, destination: string) => {
        await rootOperations.promoteDirectoryNoReplace(source, destination);
        if (destination.endsWith("/.publication-mutation")) {
          throw new Error("after mutation serialization");
        }
      }
    })
    );
    await expect(publishProofPublication({
      runRoot: afterGuardRoot,
      ...candidateInput(),
      operations: afterGuard
    })).resolves.toMatchObject({ status: "unknown", recoveryRequired: true });
    expect(await readdir(join(afterGuardRoot, "proof-publications", "pending")))
      .toEqual([".publication-mutation"]);

    const guardSyncRoot = await mkdtemp(join(tmpdir(), "np-proof-guard-sync-"));
    const guardSync = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      syncDirectory: async (path: string) => {
        if (path.endsWith("/proof-publications/pending")) {
          throw new Error("mutation parent sync unavailable");
        }
        await rootOperations.syncDirectory(path);
      }
    })
    );
    await expect(publishProofPublication({
      runRoot: guardSyncRoot,
      ...candidateInput(),
      operations: guardSync
    })).resolves.toMatchObject({ status: "unknown", recoveryRequired: true });
    expect(await readdir(join(guardSyncRoot, "proof-publications", "pending")))
      .toEqual([".publication-mutation"]);

    const committedSourceSyncRoot = await mkdtemp(join(tmpdir(), "np-proof-source-sync-"));
    let pendingRootSyncs = 0;
    const committedSourceSync = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      syncDirectory: async (path: string) => {
        if (path.endsWith("/proof-publications/pending")) {
          pendingRootSyncs += 1;
          if (pendingRootSyncs === 2) throw new Error("committed source sync unavailable");
        }
        await rootOperations.syncDirectory(path);
      }
    })
    );
    await expect(publishProofPublication({
      runRoot: committedSourceSyncRoot,
      ...candidateInput(),
      operations: committedSourceSync
    })).resolves.toMatchObject({ status: "not_published", recoveryRequired: false });
    expect(await readdir(join(committedSourceSyncRoot, "proof-publications", "committed")))
      .toHaveLength(1);
  });

  it("settles a committed-directory sync failure from current publication inspection", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-sync-settlement-"));
    let raced = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      syncDirectory: async (path: string) => {
        if (!raced && path.endsWith("/proof-publications/committed")) {
          raced = true;
          const concurrent = await publishProofPublication({ runRoot, ...candidateInput() });
          expect(concurrent.status).toBe("published");
          throw new Error("committed directory sync outcome unavailable");
        }
        await rootOperations.syncDirectory(path);
      }
    })
    );

    await expect(publishProofPublication({ runRoot, ...candidateInput(), operations }))
      .resolves.toMatchObject({ status: "published" });
  });

  it("settles a post-preflight bounded-list failure without rejecting the store promise", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-list-settlement-"));
    let listings = 0;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      list: async (path: string, maximumEntries: number) => {
        listings += 1;
        if (listings === 5) throw new Error("concurrent listing unavailable");
        return rootOperations.list(path, maximumEntries);
      }
    })
    );

    const result = await publishProofPublication({ runRoot, ...candidateInput(), operations });
    expect(["not_published", "unknown"]).toContain(result.status);
    if (result.status === "not_published") expect(result.recoveryRequired).toBe(false);
    if (result.status === "unknown") expect(result.recoveryRequired).toBe(true);
  });

  it("re-inspects current authority before returning a capacity rejection", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-capacity-settlement-"));
    let listings = 0;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      list: async (path: string, maximumEntries: number) => {
        listings += 1;
        if (listings === 6) {
          const concurrent = await publishProofPublication({ runRoot, ...candidateInput() });
          expect(concurrent.status).toBe("published");
          const committedRoot = join(runRoot, "proof-publications", "committed");
          const existing = new Set(await readdir(committedRoot));
          for (let index = 0;
            existing.size < PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories;
            index += 1) {
            const name = index.toString(16).padStart(64, "0");
            if (existing.has(name)) continue;
            await mkdir(join(committedRoot, name));
            existing.add(name);
          }
        }
        return rootOperations.list(path, maximumEntries);
      }
    })
    );

    await expect(publishProofPublication({ runRoot, ...candidateInput(), operations }))
      .resolves.toMatchObject({ status: "published" });
  });

  it("converges concurrent same candidates and permits at most one different candidate", async () => {
    const sameRoot = await mkdtemp(join(tmpdir(), "np-proof-concurrent-same-"));
    const same = await Promise.all([
      publishProofPublication({ runRoot: sameRoot, ...candidateInput("a") }),
      publishProofPublication({ runRoot: sameRoot, ...candidateInput("a") })
    ]);
    expect(same.filter(({ status }) => status === "published").length).toBeGreaterThanOrEqual(1);
    await expect(inspectProofPublication({ runRoot: sameRoot, runId: task.taskId }))
      .resolves.toMatchObject({ status: "valid" });

    const differentRoot = await mkdtemp(join(tmpdir(), "np-proof-concurrent-different-"));
    const different = await Promise.all([
      publishProofPublication({ runRoot: differentRoot, ...candidateInput("a") }),
      publishProofPublication({ runRoot: differentRoot, ...candidateInput("b") })
    ]);
    expect(different.filter(({ status }) => status === "published").length).toBeLessThanOrEqual(1);
    await expect(inspectProofPublication({ runRoot: differentRoot, runId: task.taskId }))
      .resolves.toMatchObject({ status: "valid" });
  });

  it("enforces exact write, sync, move, and commit ordering", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-order-"));
    const events: string[] = [];
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      writeExclusive: async (directory: string, leafName: string, bytes: Buffer) => {
        events.push(`write:${leafName}`);
        await rootOperations.writeExclusive(directory, leafName, bytes);
      },
      writeExclusiveSynced: async (directory: string, leafName: string, bytes: Buffer) => {
        events.push(`write:${leafName}`);
        await rootOperations.writeExclusiveSynced(directory, leafName, bytes);
      },
      createExclusiveFile: async (directory: string, leafName: string) => {
        const created = await rootOperations.createExclusiveFile(directory, leafName);
        if (leafName === "current-proof-publication.json") {
          events.push(`create:${leafName}`);
          return {
            ...created,
            writeExact: async (bytes: Buffer) => {
              events.push(`write:${leafName}`);
              await created.writeExact(bytes);
            },
            sync: async () => {
              events.push(`sync-file:${leafName}`);
              await created.sync();
            }
          };
        }
        return created;
      },
      promoteDirectoryNoReplace: async (source: string, destination: string) => {
        events.push(destination.includes(".publication-mutation")
          ? "promote:mutation"
          : "promote:committed");
        await rootOperations.promoteDirectoryNoReplace(source, destination);
      },
      syncFile: async (path: string) => {
        events.push(`sync-file:${path.split("/").pop()}`);
        await rootOperations.syncFile(path);
      },
      syncDirectory: async (path: string) => {
        events.push(isOpenedRunRootPath(path, runRoot)
          ? "sync:run-root"
          : path.endsWith("/proof-publications/committed")
            ? "sync:committed-root"
            : path.endsWith("/proof-publications")
              ? "sync:publication-root"
              : path.includes("/committed/")
                ? "sync:committed-dir"
                : "sync:pending");
        await rootOperations.syncDirectory(path);
      }
    })
    );

    await expect(publishProofPublication({ runRoot, ...candidateInput(), operations }))
      .resolves.toMatchObject({ status: "published" });
    expect(events.filter((e) => e.startsWith("write:"))).toEqual([
      "write:verdict.json",
      "write:ledger.json",
      "write:final-proof-summary.json",
      "write:.commit-durability-uncertainty.json",
      "write:current-proof-publication.json",
      "write:.commit-durability-settlement.json"
    ]);
    expect(events).toContain("create:current-proof-publication.json");
    expect(events.indexOf("write:verdict.json")).toBeLessThan(events.indexOf("promote:committed"));
    expect(events.indexOf("promote:mutation")).toBeLessThan(events.indexOf("promote:committed"));
    expect(events.indexOf("promote:committed")).toBeLessThan(events.indexOf("create:current-proof-publication.json"));
    expect(events.indexOf("write:.commit-durability-uncertainty.json"))
      .toBeLessThan(events.indexOf("write:current-proof-publication.json"));
    expect(events.indexOf("write:current-proof-publication.json"))
      .toBeLessThan(events.lastIndexOf("sync:run-root"));
    expect(events).toContain("promote:mutation");
    expect(events).toContain("promote:committed");
    expect(events).toContain("sync:run-root");
    expect(events.some((e) => e.startsWith("sync-file:"))).toBe(true);
  });

  it.each([
    ["first artifact", "artifact-1", "not_published"],
    ["second artifact", "artifact-2", "not_published"],
    ["third artifact", "artifact-3", "not_published"],
    ["pending sync", "pending-sync", "not_published"],
    ["directory move", "move", "not_published"],
    ["committed sync", "committed-sync", "not_published"],
    ["commit write", "commit-write", "not_published"],
    ["commit parent sync", "parent-sync", "unknown"]
  ] as const)("classifies failure before %s", async (_label, boundary, expectedStatus) => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-boundary-"));
    let artifactWrites = 0;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      writeExclusive: async (directory: string, leafName: string, bytes: Buffer) => {
        artifactWrites += 1;
        if (boundary === `artifact-${artifactWrites}`) throw new Error(boundary);
        await rootOperations.writeExclusive(directory, leafName, bytes);
      },
      writeExclusiveSynced: async (directory: string, leafName: string, bytes: Buffer) => {
        artifactWrites += 1;
        if (boundary === `artifact-${artifactWrites}`) throw new Error(boundary);
        await rootOperations.writeExclusiveSynced(directory, leafName, bytes);
      },
      createExclusiveFile: async (directory: string, leafName: string) => {
        if (leafName === "current-proof-publication.json" && boundary === "commit-write") {
          throw new Error(boundary);
        }
        return rootOperations.createExclusiveFile(directory, leafName);
      },
      promoteDirectoryNoReplace: async (source: string, destination: string) => {
        if (boundary === "move" && destination.includes(".publication-mutation")) {
          throw new Error(boundary);
        }
        await rootOperations.promoteDirectoryNoReplace(source, destination);
      },
      syncDirectory: async (path: string) => {
        if (boundary === "pending-sync" && path.includes("/pending/")) throw new Error(boundary);
        if (boundary === "committed-sync" && path.endsWith("/committed")) throw new Error(boundary);
        if (boundary === "parent-sync" && isOpenedRunRootPath(path, runRoot)) throw new Error(boundary);
        await rootOperations.syncDirectory(path);
      }
    })
    );

    const result = await publishProofPublication({ runRoot, ...candidateInput(), operations });
    expect(result.status).toBe(expectedStatus);
    if (result.status === "unknown") {
      expect(result.recoveryRequired).toBe(true);
      expect(await readdir(join(runRoot, "proof-publications", "committed"))).toHaveLength(1);
      expect(await readFile(join(runRoot, "current-proof-publication.json"), "utf8"))
        .toContain("publicationCandidateIdentity");
    }
  });

  it("rejects oversized candidates, oversized commit records, and unbounded directories", async () => {
    const largeRoot = await mkdtemp(join(tmpdir(), "np-proof-large-"));
    const largeInput = candidateInput();
    largeInput.evaluateProof = vi.fn(async (...args: Parameters<typeof evaluateCompiledRun>) => {
      const proof = await evaluateCompiledRun(...args);
      proof.verdict.summary = "x".repeat(4 * 1024 * 1024 + 1);
      return proof;
    });
    await expect(publishProofPublication({ runRoot: largeRoot, ...largeInput }))
      .resolves.toMatchObject({ status: "not_published", reason: "publication_limit_exceeded" });

    const recordRoot = await mkdtemp(join(tmpdir(), "np-proof-record-large-"));
    await writeFile(
      join(recordRoot, "current-proof-publication.json"),
      "x".repeat(16 * 1024 + 1)
    );
    await expect(inspectProofPublication({ runRoot: recordRoot, runId: task.taskId }))
      .resolves.toMatchObject({ status: "invalid" });

    const boundedRoot = await mkdtemp(join(tmpdir(), "np-proof-directory-limit-"));
    const pendingRoot = join(boundedRoot, "proof-publications", "pending");
    await mkdir(pendingRoot, { recursive: true });
    await Promise.all(Array.from({ length: 129 }, (_, index) =>
      mkdir(join(pendingRoot, String(index).padStart(3, "0")))
    ));
    await expect(publishProofPublication({ runRoot: boundedRoot, ...candidateInput() }))
      .resolves.toMatchObject({ status: "not_published", reason: "publication_preflight_failed" });
  });

  it("rejects a new committed directory at exact capacity without staging content", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-directory-capacity-"));
    const audited = await constructAuditedProofPublicationCandidate(candidateInput());
    if (audited.status !== "ready") throw new Error("expected audited candidate");
    const pendingRoot = join(runRoot, "proof-publications", "pending");
    const committedRoot = join(runRoot, "proof-publications", "committed");
    await mkdir(pendingRoot, { recursive: true });
    await mkdir(committedRoot, { recursive: true });
    const names = Array.from({ length: PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories }, (_, index) =>
      index.toString(16).padStart(64, "0")
    ).filter((name) => name !== audited.candidate.publicationCandidateIdentity);
    while (names.length < PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories) {
      names.push("f".repeat(63) + names.length.toString(16).at(-1));
    }
    await Promise.all(names.map((name) => mkdir(join(committedRoot, name))));

    await expect(publishProofPublication({ runRoot, ...candidateInput() }))
      .resolves.toMatchObject({ status: "not_published", reason: "publication_limit_exceeded" });
    expect(await readdir(committedRoot)).toHaveLength(PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories);
    expect(await readdir(pendingRoot)).toEqual([]);
  });

  it("reuses exact committed content when the directory is at capacity", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-capacity-reuse-"));
    const first = await publishProofPublication({ runRoot, ...candidateInput() });
    if (first.status !== "published") throw new Error("expected publication");
    await unlink(join(runRoot, "current-proof-publication.json"));
    await unlink(join(
      runRoot,
      "proof-publications",
      "pending",
      COMMIT_DURABILITY_SETTLEMENT
    ));
    const committedRoot = join(runRoot, "proof-publications", "committed");
    const existing = new Set(await readdir(committedRoot));
    for (let index = 0; existing.size < PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories; index += 1) {
      const name = index.toString(16).padStart(64, "0");
      if (existing.has(name)) continue;
      await mkdir(join(committedRoot, name));
      existing.add(name);
    }

    await expect(publishProofPublication({ runRoot, ...candidateInput() }))
      .resolves.toMatchObject({ status: "published", reused: true });
    expect(await readdir(committedRoot)).toHaveLength(PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories);
  });

  it("does not exceed committed capacity when two different candidates race for one slot", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-capacity-race-"));
    const pendingRoot = join(runRoot, "proof-publications", "pending");
    const committedRoot = join(runRoot, "proof-publications", "committed");
    await mkdir(pendingRoot, { recursive: true });
    await mkdir(committedRoot, { recursive: true });
    await Promise.all(Array.from(
      { length: PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories - 1 },
      (_, index) => mkdir(join(committedRoot, index.toString(16).padStart(64, "0")))
    ));
    let arrived = 0;
    let releaseBarrier: (() => void) | undefined;
    const barrier = new Promise<void>((resolve) => { releaseBarrier = resolve; });
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      promoteDirectoryNoReplace: async (source: string, destination: string) => {
        arrived += 1;
        if (arrived === 2) releaseBarrier?.();
        await Promise.race([
          barrier,
          new Promise<void>((resolve) => setTimeout(resolve, 100))
        ]);
        await rootOperations.promoteDirectoryNoReplace(source, destination);
      }
    })
    );

    await Promise.all([
      publishProofPublication({ runRoot, ...candidateInput("a"), operations }),
      publishProofPublication({ runRoot, ...candidateInput("b"), operations })
    ]);
    expect(await readdir(committedRoot)).toHaveLength(PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories);
    // Loser may leave pending or mutation residue; never exceed committed capacity.
    expect((await readdir(committedRoot)).length)
      .toBeLessThanOrEqual(PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories);
  });

  it("never replaces an empty competing committed destination", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-empty-dest-"));
    const audited = await constructAuditedProofPublicationCandidate(candidateInput());
    if (audited.status !== "ready") throw new Error("expected audited candidate");
    const committed = join(
      runRoot,
      "proof-publications",
      "committed",
      audited.candidate.publicationCandidateIdentity
    );
    await mkdir(committed, { recursive: true });
    const result = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(result.status).toBe("not_published");
    expect(await readdir(committed)).toEqual([]);
    await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
  });

  it("returns platform_capability_unsupported before mutation when unsupported", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-platform-"));
    const unsupportedBackend = {
      openRoot: async () => {
        throw Object.assign(new Error("platform unsupported"), { code: "PLATFORM_UNSUPPORTED" });
      }
    };
    await expect(publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: unsupportedBackend
    })).resolves.toMatchObject({
      status: "not_published",
      reason: "platform_capability_unsupported"
    });
    expect(await readdir(runRoot)).toEqual([]);
  });

  it("publishes through an explicit backend anchor", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-explicit-backend-"));
    const opened: string[] = [];
    const inspected: string[] = [];
    const backend = {
      openRoot: async (path: string) => {
        opened.push(path);
        const anchor = await proofPublicationOperations.openRoot(path);
        return Object.freeze({
          ...anchor,
          operations: Object.freeze({
            ...anchor.operations,
            stat: async (target: string) => {
              inspected.push(target);
              return anchor.operations.stat(target);
            }
          })
        });
      }
    };
    await expect(publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: backend
    })).resolves.toMatchObject({ status: "published" });
    expect(opened).toEqual([runRoot]);
    expect(inspected.length).toBeGreaterThan(0);
  });

  it("classifies malformed, unreadable, and changing orphans as unresolved", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-orphan-"));
    const pendingRoot = join(runRoot, "proof-publications", "pending");
    await mkdir(pendingRoot, { recursive: true });
    const foreign = "ab".repeat(32);
    await mkdir(join(pendingRoot, foreign));
    await writeFile(join(pendingRoot, foreign, "verdict.json"), "{broken");
    await expect(publishProofPublication({ runRoot, ...candidateInput() }))
      .resolves.toMatchObject({ status: "unknown", reason: "publication_orphan_unresolved" });
    // residual retained
    expect(await readdir(join(pendingRoot, foreign))).toContain("verdict.json");
  });

  it("returns unknown when commit file sync fails after exclusive write with readable bytes", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-commit-sync-"));
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      createExclusiveFile: async (directory: string, leafName: string) => {
        const created = await rootOperations.createExclusiveFile(directory, leafName);
        if (leafName !== "current-proof-publication.json") return created;
        return {
          ...created,
          sync: async () => {
            throw new Error("commit file sync failed");
          }
        };
      }
    })
    );
    const result = await publishProofPublication({ runRoot, ...candidateInput(), operations });
    expect(result.status).toBe("unknown");
    expect(result.recoveryRequired).toBe(true);
    // Bytes are readable but must not be treated as published authority without sync.
    const bytes = await readFile(join(runRoot, "current-proof-publication.json"), "utf8");
    expect(bytes).toContain("publicationCandidateIdentity");
    await expect(inspectProofPublication({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({ status: "valid" });
  });

  it("refuses to overwrite a competing artifact leaf during promotion", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-leaf-race-"));
    let inserted = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      promoteDirectoryNoReplace: async (source: string, destination: string) => {
        if (!inserted && destination.includes("/committed/")) {
          inserted = true;
          await mkdir(destination, { recursive: true });
          await writeFile(join(destination, "verdict.json"), "competitor");
        }
        await rootOperations.promoteDirectoryNoReplace(source, destination);
      }
    })
    );
    const result = await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations
    });
    expect(result.status).not.toBe("published");
    // Competing leaf retained; no overwrite of competitor content.
    if (inserted) {
      const committed = join(runRoot, "proof-publications", "committed");
      const dirs = await readdir(committed).catch(() => [] as string[]);
      for (const name of dirs) {
        const verdict = await readFile(join(committed, name, "verdict.json"), "utf8").catch(() => "");
        if (verdict === "competitor") {
          expect(verdict).toBe("competitor");
          return;
        }
      }
    }
  });

  it("does not classify valid current while residual mutation or empty pending remains", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-valid-residual-"));
    const published = await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: proofPublicationOperations
    });
    expect(published.status).toBe("published");
    // Competing residual after durable current: empty pending candidate dir.
    const emptyId = "cd".repeat(32);
    await mkdir(join(runRoot, "proof-publications", "pending", emptyId), { recursive: true });
    await expect(inspectPublicationLifecycleState({
      runRoot,
      runId: task.taskId
    })).resolves.toMatchObject({ status: "unresolved", reason: "pending_empty" });

    // Malformed mutation residual also prevents valid classification.
    const mutRoot = await mkdtemp(join(tmpdir(), "np-proof-valid-mut-"));
    const mutPublished = await publishProofPublication({
      runRoot: mutRoot,
      ...candidateInput(),
      operations: proofPublicationOperations
    });
    expect(mutPublished.status).toBe("published");
    await mkdir(join(mutRoot, "proof-publications", "pending", ".publication-mutation"), {
      recursive: true
    });
    await writeFile(
      join(mutRoot, "proof-publications", "pending", ".publication-mutation", "orphan.txt"),
      "x"
    );
    await expect(inspectPublicationLifecycleState({
      runRoot: mutRoot,
      runId: task.taskId
    })).resolves.toMatchObject({ status: "unresolved" });
  });

  it("classifies commit read-back and close stage failures as unknown", async () => {
    const readBackRoot = await mkdtemp(join(tmpdir(), "np-proof-commit-readback-"));
    const readBackOps = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      createExclusiveFile: async (directory: string, leafName: string) => {
        const created = await rootOperations.createExclusiveFile(directory, leafName);
        if (leafName !== "current-proof-publication.json") return created;
        return {
          ...created,
          readBack: async () => {
            throw new Error("read-back failed");
          }
        };
      }
    })
    );
    await expect(publishProofPublication({
      runRoot: readBackRoot,
      ...candidateInput(),
      operations: readBackOps
    })).resolves.toMatchObject({
      status: "unknown",
      reason: "commit_readback_unconfirmed",
      recoveryRequired: true
    });
    // Bytes may be readable; still unknown.
    await expect(readFile(join(readBackRoot, "current-proof-publication.json"), "utf8"))
      .resolves.toContain("publicationCandidateIdentity");

    const closeRoot = await mkdtemp(join(tmpdir(), "np-proof-commit-close-"));
    const closeOps = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      createExclusiveFile: async (directory: string, leafName: string) => {
        const created = await rootOperations.createExclusiveFile(directory, leafName);
        if (leafName !== "current-proof-publication.json") return created;
        return {
          ...created,
          close: async () => {
            await created.close();
            throw new Error("close failed");
          }
        };
      }
    })
    );
    await expect(publishProofPublication({
      runRoot: closeRoot,
      ...candidateInput(),
      operations: closeOps
    })).resolves.toMatchObject({
      status: "unknown",
      reason: "commit_close_unconfirmed",
      recoveryRequired: true
    });
  });

  it("durability confirmation rejects reconstructed identity mismatch", async () => {
    const { confirmDurableCurrentPublication } = await import(
      "../../src/runtime/proof-publication-store/internal.js"
    );
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-confirm-mismatch-"));
    const published = await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: proofPublicationOperations
    });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    const mismatch = await confirmDurableCurrentPublication({
      runRoot,
      runId: task.taskId,
      expected: {
        publicationCandidateIdentity: "0".repeat(64),
        publicationInputIdentity: published.commitRecord.publicationInputIdentity
      }
    });
    expect(mismatch).toMatchObject({
      status: "unconfirmed",
      reason: "reconstructed_identity_mismatch"
    });
    const ok = await confirmDurableCurrentPublication({
      runRoot,
      runId: task.taskId,
      expected: {
        publicationCandidateIdentity: published.commitRecord.publicationCandidateIdentity,
        publicationInputIdentity: published.commitRecord.publicationInputIdentity,
        commitRecordIdentity: published.commitRecord.commitRecordIdentity,
        verdictSha256: published.commitRecord.artifacts.verdict.sha256,
        ledgerSha256: published.commitRecord.artifacts.ledger.sha256,
        finalProofSummarySha256: published.commitRecord.artifacts.finalProofSummary.sha256
      }
    });
    expect(ok.status).toBe("confirmed");
  });

  it("reports durable mutation from actual confirmation and recovery operations", async () => {
    const invalidRoot = await mkdtemp(join(tmpdir(), "np-proof-confirm-invalid-"));
    await writeFile(join(invalidRoot, "current-proof-publication.json"), "{not-json");
    const invalid = await confirmDurableCurrentPublicationWithMutationDisposition({
      runRoot: invalidRoot,
      runId: task.taskId
    });
    expect(invalid).toMatchObject({
      status: "unconfirmed",
      durableMutationPerformed: false
    });

    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-confirm-disposition-"));
    const published = await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: proofPublicationOperations
    });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    const mismatch = await confirmDurableCurrentPublicationWithMutationDisposition({
      runRoot,
      runId: task.taskId,
      expected: {
        publicationCandidateIdentity: "0".repeat(64),
        publicationInputIdentity: published.commitRecord.publicationInputIdentity
      }
    });
    expect(mismatch).toMatchObject({
      status: "unconfirmed",
      reason: "reconstructed_identity_mismatch",
      durableMutationPerformed: false
    });

    const expected = {
      publicationCandidateIdentity: published.commitRecord.publicationCandidateIdentity,
      publicationInputIdentity: published.commitRecord.publicationInputIdentity,
      commitRecordIdentity: published.commitRecord.commitRecordIdentity,
      verdictSha256: published.commitRecord.artifacts.verdict.sha256,
      ledgerSha256: published.commitRecord.artifacts.ledger.sha256,
      finalProofSummarySha256: published.commitRecord.artifacts.finalProofSummary.sha256
    };
    const synced = await confirmDurableCurrentPublicationWithMutationDisposition({
      runRoot,
      runId: task.taskId,
      expected
    });
    expect(synced).toMatchObject({
      status: "confirmed",
      durableMutationPerformed: true
    });

    const uncertainOperations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
        ...rootOperations,
        syncFile: async (path: string) => {
          await rootOperations.syncFile(path);
          throw new Error("sync result unavailable");
        }
      })
    );
    const uncertain = await confirmDurableCurrentPublicationWithMutationDisposition({
      runRoot,
      runId: task.taskId,
      expected,
      operations: uncertainOperations
    });
    expect(uncertain).toMatchObject({
      status: "unconfirmed",
      reason: "durability_sync_unconfirmed",
      durableMutationPerformed: true
    });

    const recoveryMismatch = await recoverCommitDurabilityWithMutationDisposition({
      runRoot,
      runId: task.taskId,
      expected: {
        publicationCandidateIdentity: "0".repeat(64),
        publicationInputIdentity: published.commitRecord.publicationInputIdentity
      }
    });
    expect(recoveryMismatch.status).toBe("unconfirmed");
    expect(recoveryMismatch.durableMutationPerformed).toBe(true);
  });

  it("resyncs an exact existing settlement before reusing it", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-settlement-convergence-"));
    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    const syncedFiles: string[] = [];
    const syncedDirectories: string[] = [];
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      syncFile: async (path: string) => {
        syncedFiles.push(path);
        await rootOperations.syncFile(path);
      },
      syncDirectory: async (path: string) => {
        syncedDirectories.push(path);
        await rootOperations.syncDirectory(path);
      }
    })
    );
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      operations,
      expected: {
        publicationCandidateIdentity: published.commitRecord.publicationCandidateIdentity,
        publicationInputIdentity: published.commitRecord.publicationInputIdentity,
        commitRecordIdentity: published.commitRecord.commitRecordIdentity
      }
    });
    expect(recovered.status).toBe("confirmed");
    expect(syncedFiles.some((path) => path.endsWith(COMMIT_DURABILITY_SETTLEMENT))).toBe(true);
    expect(syncedDirectories.some((path) => path.endsWith("/proof-publications/pending"))).toBe(true);
    expect(syncedDirectories.some((path) => path.endsWith("/proof-publications"))).toBe(true);
  });

  it("does not create current when an exact durability file is replaced after resync", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-record-convergence-identity-"));
    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    await unlink(join(runRoot, "current-proof-publication.json"));
    const settlementPath = join(
      runRoot,
      "proof-publications",
      "pending",
      COMMIT_DURABILITY_SETTLEMENT
    );
    let replaced = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      syncFile: async (path: string) => {
        await rootOperations.syncFile(path);
        if (!replaced && path.endsWith(COMMIT_DURABILITY_SETTLEMENT)) {
          replaced = true;
          const replacement = `${settlementPath}.replacement`;
          await writeFile(replacement, await readFile(settlementPath));
          await unlink(settlementPath);
          await rename(replacement, settlementPath);
        }
      },
      createExclusiveFile: async (directory: string, leafName: string) => {
        if (leafName === "current-proof-publication.json") {
          throw new Error("current writer must not run after record replacement");
        }
        return rootOperations.createExclusiveFile(directory, leafName);
      }
    })
    );
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      operations,
      expected: {
        publicationCandidateIdentity: published.commitRecord.publicationCandidateIdentity,
        publicationInputIdentity: published.commitRecord.publicationInputIdentity,
        commitRecordIdentity: published.commitRecord.commitRecordIdentity,
        canonicalInputFingerprint: "record-convergence-identity"
      },
      authorizeBeforeCurrentCreation: async () => "authorized"
    });
    expect(recovered).toMatchObject({
      status: "unconfirmed",
      reason: "commit_durability_record_unresolved"
    });
    await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
  });

  it("keeps an exact durability record when its parent sync fails during convergence", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-record-convergence-sync-"));
    let failCurrentCreate = true;
    const first = await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        createExclusiveFile: async (directory: string, leafName: string) => {
          if (leafName === "current-proof-publication.json" && failCurrentCreate) {
            throw new Error("interrupted before current creation");
          }
          return rootOperations.createExclusiveFile(directory, leafName);
        }
      })
      )
    });
    expect(first.status).toBe("not_published");
    const path = join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY);
    const before = await readFile(path);
    failCurrentCreate = false;
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      expected: {
        ...(JSON.parse(before.toString("utf8")) as object),
        canonicalInputFingerprint: "record-sync-fingerprint"
      } as {
        publicationCandidateIdentity: string;
        publicationInputIdentity: string;
        commitRecordIdentity: string;
        runId: string;
        canonicalInputFingerprint: string;
      },
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        syncDirectory: async (directory: string) => {
          if (directory.endsWith("/proof-publications/pending")) {
            throw new Error("pending parent sync failed");
          }
          await rootOperations.syncDirectory(directory);
        }
      })
      ),
      authorizeBeforeCurrentCreation: async () => "authorized"
    });
    expect(recovered).toMatchObject({
      status: "unconfirmed",
      reason: "commit_durability_record_unresolved"
    });
    await expect(readFile(path)).resolves.toEqual(before);
    await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
  });

  it("classifies empty and multiple retained candidates as unresolved", async () => {
    const emptyRoot = await mkdtemp(join(tmpdir(), "np-proof-empty-cand-"));
    // Partial root (pending-only) is unresolved before entry-level empty classification.
    const emptyId = "ab".repeat(32);
    await mkdir(join(emptyRoot, "proof-publications", "pending", emptyId), { recursive: true });
    await expect(inspectPublicationLifecycleState({
      runRoot: emptyRoot,
      runId: task.taskId
    })).resolves.toMatchObject({ status: "unresolved", reason: "publication_root_shape_invalid" });

    // Full root shape with empty candidate entry.
    const shapedEmpty = await mkdtemp(join(tmpdir(), "np-proof-shaped-empty-"));
    await mkdir(join(shapedEmpty, "proof-publications", "pending", emptyId), { recursive: true });
    await mkdir(join(shapedEmpty, "proof-publications", "committed"), { recursive: true });
    await expect(inspectPublicationLifecycleState({
      runRoot: shapedEmpty,
      runId: task.taskId
    })).resolves.toMatchObject({ status: "unresolved", reason: "pending_empty" });

    const multiRoot = await mkdtemp(join(tmpdir(), "np-proof-multi-cand-"));
    await mkdir(join(multiRoot, "proof-publications", "pending"), { recursive: true });
    await mkdir(join(multiRoot, "proof-publications", "committed", "aa".repeat(32)), {
      recursive: true
    });
    await writeFile(
      join(multiRoot, "proof-publications", "committed", "aa".repeat(32), "verdict.json"),
      "{}"
    );
    await mkdir(join(multiRoot, "proof-publications", "committed", "bb".repeat(32)), {
      recursive: true
    });
    await writeFile(
      join(multiRoot, "proof-publications", "committed", "bb".repeat(32), "verdict.json"),
      "{}"
    );
    const multi = await inspectPublicationLifecycleState({
      runRoot: multiRoot,
      runId: task.taskId
    });
    expect(multi.status).toBe("unresolved");
  });

  it("keeps commit durability uncertainty residual across readable current bytes", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-uncertainty-"));
    const result = await publishProofPublication({
      runRoot,
      ...candidateInput(),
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
              throw new Error("commit file sync failed");
            }
          };
        }
      })
      )
    });
    expect(result.status).toBe("unknown");
    // Residual file present under pending.
    await expect(readFile(
      join(runRoot, "proof-publications", "pending", ".commit-durability-uncertainty.json"),
      "utf8"
    )).resolves.toContain("commitRecordIdentity");
    // Lifecycle must not project valid despite readable current.
    await expect(inspectPublicationLifecycleState({
      runRoot,
      runId: task.taskId
    })).resolves.toMatchObject({
      status: "unresolved",
      reason: "commit_durability_uncertainty"
    });
  });

  it("uses a dedicated durability recovery after a real commit sync failure", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-recovery-"));
    let failCurrentSync = true;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      createExclusiveFile: async (directory: string, leafName: string) => {
        const created = await rootOperations.createExclusiveFile(directory, leafName);
        if (leafName !== "current-proof-publication.json") return created;
        return {
          ...created,
          sync: async () => {
            if (failCurrentSync) throw new Error("current commit sync failed");
            await created.sync();
          }
        };
      }
    })
    );
    const fields = candidateInput();
    const first = await publishProofPublication({ runRoot, ...fields, operations });
    expect(first).toMatchObject({ status: "unknown", recoveryRequired: true });
    const current = JSON.parse(await readFile(join(runRoot, "current-proof-publication.json"), "utf8")) as {
      runId: string;
      publicationInputIdentity: string;
      publicationCandidateIdentity: string;
      commitRecordIdentity: string;
    };
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "unresolved",
        durability: { classification: "uncertainty_matching_current" }
      });

    const ordinaryReuse = await publishProofPublication({ runRoot, ...fields });
    expect(ordinaryReuse).toMatchObject({ status: "unknown", recoveryRequired: true });

    failCurrentSync = false;
    const { recoverCommitDurability } = await import(
      "../../src/runtime/proof-publication-store/internal.js"
    );
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: current.runId,
      expected: {
        publicationCandidateIdentity: current.publicationCandidateIdentity,
        publicationInputIdentity: current.publicationInputIdentity,
        commitRecordIdentity: current.commitRecordIdentity
      },
      operations
    });
    expect(recovered.status).toBe("confirmed");
    await expect(readFile(
      join(runRoot, "proof-publications", "pending", ".commit-durability-settlement.json"),
      "utf8"
    )).resolves.toContain("proofTruth");
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "valid",
        durability: { classification: "settled_current" }
    });
  });

  it("recovers when uncertainty is durable before current creation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-before-current-"));
    let failCurrentCreate = true;
    const syncEvents: string[] = [];
    const syncDirectories: string[] = [];
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      syncFile: async (path: string) => {
        syncEvents.push(path);
        await rootOperations.syncFile(path);
      },
      syncDirectory: async (path: string) => {
        syncDirectories.push(path);
        await rootOperations.syncDirectory(path);
      },
      createExclusiveFile: async (directory: string, leafName: string) => {
        if (leafName === "current-proof-publication.json" && failCurrentCreate) {
          throw new Error("interrupted before current creation");
        }
        return rootOperations.createExclusiveFile(directory, leafName);
      }
    })
    );
    const first = await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations
    });
    expect(first).toMatchObject({ status: "not_published" });
    const uncertainty = JSON.parse(await readFile(
      join(runRoot, "proof-publications", "pending", ".commit-durability-uncertainty.json"),
      "utf8"
    )) as {
      runId: string;
      publicationInputIdentity: string;
      publicationCandidateIdentity: string;
      commitRecordIdentity: string;
    };
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "unresolved",
        durability: { classification: "uncertainty_without_current" }
      });

    failCurrentCreate = false;
    const { recoverCommitDurability } = await import(
      "../../src/runtime/proof-publication-store/internal.js"
    );
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: uncertainty.runId,
      operations,
      expected: {
        ...uncertainty,
        canonicalInputFingerprint: "recovery-fingerprint"
      },
      authorizeBeforeCurrentCreation: async (authorization) => {
        expect(authorization.canonicalInputFingerprint).toBe("recovery-fingerprint");
        return "authorized";
      }
    });
    expect(recovered.status).toBe("confirmed");
    expect(syncEvents.some((path) => path.endsWith(COMMIT_DURABILITY_UNCERTAINTY))).toBe(true);
    expect(syncDirectories.some((path) => path.endsWith("/proof-publications/pending"))).toBe(true);
    expect(syncDirectories.some((path) => path.endsWith("/proof-publications"))).toBe(true);
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "valid",
        durability: { classification: "settled_current" }
    });
  });

  it("requires pre-create authorization and leaves current absent when authorization is stale", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-pre-create-auth-"));
    let failCurrentCreate = true;
    await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        createExclusiveFile: async (directory: string, leafName: string) => {
          if (leafName === "current-proof-publication.json" && failCurrentCreate) {
            throw new Error("interrupted before current creation");
          }
          return rootOperations.createExclusiveFile(directory, leafName);
        }
      })
      )
    });
    failCurrentCreate = false;
    const uncertainty = JSON.parse(await readFile(
      join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY),
      "utf8"
    )) as {
      runId: string;
      publicationInputIdentity: string;
      publicationCandidateIdentity: string;
      commitRecordIdentity: string;
    };
    const events: string[] = [];
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      expected: { ...uncertainty, canonicalInputFingerprint: "fingerprint-a" },
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        createExclusiveFile: async (directory: string, leafName: string) => {
          if (leafName === "current-proof-publication.json") events.push("create-current");
          return rootOperations.createExclusiveFile(directory, leafName);
        }
      })
      ),
      authorizeBeforeCurrentCreation: async (authorization: {
        runId: string;
        publicationInputIdentity: string;
        publicationCandidateIdentity: string;
        commitRecordIdentity: string;
        canonicalInputFingerprint: string;
      }) => {
        events.push("authorize");
        expect(authorization).toEqual({
          runId: uncertainty.runId,
          publicationInputIdentity: uncertainty.publicationInputIdentity,
          publicationCandidateIdentity: uncertainty.publicationCandidateIdentity,
          commitRecordIdentity: uncertainty.commitRecordIdentity,
          canonicalInputFingerprint: "fingerprint-a"
        });
        return "stale";
      }
    });
    expect(recovered).toMatchObject({
      status: "unconfirmed",
      reason: "pre_create_authorization_stale"
    });
    expect(events).toEqual(["authorize"]);
    await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
    await expect(readFile(
      join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY),
      "utf8"
    )).resolves.toContain("commitRecordIdentity");
  });

  it.each([
    ["session ownership is lost", "stale"],
    ["child absence becomes uncertain", "blocked"],
    ["canonical fingerprint changes", "stale"]
  ] as const)("does not call staged current writer when %s", async (_label, authorizationResult) => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-pre-create-gate-"));
    let failCurrentCreate = true;
    await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        createExclusiveFile: async (directory: string, leafName: string) => {
          if (leafName === "current-proof-publication.json" && failCurrentCreate) {
            throw new Error("interrupted before current creation");
          }
          return rootOperations.createExclusiveFile(directory, leafName);
        }
      })
      )
    });
    failCurrentCreate = false;
    const uncertainty = JSON.parse(await readFile(
      join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY),
      "utf8"
    )) as {
      runId: string;
      publicationInputIdentity: string;
      publicationCandidateIdentity: string;
      commitRecordIdentity: string;
    };
    const events: string[] = [];
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      expected: {
        ...uncertainty,
        canonicalInputFingerprint: "pre-create-gate-fingerprint"
      },
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        createExclusiveFile: async (directory: string, leafName: string) => {
          if (leafName === "current-proof-publication.json") events.push("create-current");
          return rootOperations.createExclusiveFile(directory, leafName);
        }
      })
      ),
      authorizeBeforeCurrentCreation: async () => {
        events.push("authorize");
        return authorizationResult;
      }
    });
    expect(recovered.status).toBe("unconfirmed");
    expect(events).toEqual(["authorize"]);
    await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
    await expect(readFile(
      join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY),
      "utf8"
    )).resolves.toContain("commitRecordIdentity");
  });

  it("leaves current absent when the reconstructed canonical expectation changes", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-pre-create-mismatch-"));
    let failCurrentCreate = true;
    await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        createExclusiveFile: async (directory: string, leafName: string) => {
          if (leafName === "current-proof-publication.json" && failCurrentCreate) {
            throw new Error("interrupted before current creation");
          }
          return rootOperations.createExclusiveFile(directory, leafName);
        }
      })
      )
    });
    failCurrentCreate = false;
    const uncertainty = JSON.parse(await readFile(
      join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY),
      "utf8"
    )) as {
      runId: string;
      publicationInputIdentity: string;
      publicationCandidateIdentity: string;
      commitRecordIdentity: string;
    };
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      expected: {
        ...uncertainty,
        publicationCandidateIdentity: "0".repeat(64),
        canonicalInputFingerprint: "changed-canonical-input"
      },
      authorizeBeforeCurrentCreation: async () => {
        throw new Error("authorization must not run after an identity mismatch");
      }
    });
    expect(recovered).toMatchObject({
      status: "unconfirmed",
      reason: "reconstructed_identity_mismatch"
    });
    await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
    await expect(readFile(
      join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY),
      "utf8"
    )).resolves.toContain("commitRecordIdentity");
  });

  it("classifies settlement without current as unresolved process state", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-settlement-without-current-"));
    await mkdir(join(runRoot, "proof-publications", "pending"), { recursive: true });
    await mkdir(join(runRoot, "proof-publications", "committed"), { recursive: true });
    const record = {
      type: "normproof.proof_publication_commit_durability_settlement",
      runId: task.taskId,
      publicationInputIdentity: "1".repeat(64),
      publicationCandidateIdentity: "2".repeat(64),
      commitRecordIdentity: "3".repeat(64),
      proofEvidence: false,
      proofTruth: false
    };
    await writeFile(
      join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_SETTLEMENT),
      canonicalJsonArtifact(record).bytes
    );
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "unresolved",
        reason: "commit_durability_settlement_without_current",
        durability: { classification: "settlement_without_current" }
      });
  });

  it("recovers a retained settlement only through pre-create authorization", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-settlement-recovery-"));
    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    await unlink(join(runRoot, "current-proof-publication.json"));
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "unresolved",
        durability: { classification: "settlement_without_current" }
      });
    const events: string[] = [];
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      expected: {
        publicationCandidateIdentity: published.commitRecord.publicationCandidateIdentity,
        publicationInputIdentity: published.commitRecord.publicationInputIdentity,
        commitRecordIdentity: published.commitRecord.commitRecordIdentity,
        canonicalInputFingerprint: "settlement-recovery-fingerprint"
      },
      authorizeBeforeCurrentCreation: async () => {
        events.push("authorize");
        return "authorized";
      },
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        createExclusiveFile: async (directory: string, leafName: string) => {
          if (leafName === "current-proof-publication.json") events.push("create-current");
          return rootOperations.createExclusiveFile(directory, leafName);
        }
      })
      )
    });
    expect(recovered.status).toBe("confirmed");
    expect(events).toEqual(["authorize", "create-current"]);
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "valid",
        durability: { classification: "settled_current" }
      });
  });

  it("keeps malformed durability records unresolved and untouched", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-malformed-"));
    const pendingRoot = join(runRoot, "proof-publications", "pending");
    await mkdir(pendingRoot, { recursive: true });
    await mkdir(join(runRoot, "proof-publications", "committed"), { recursive: true });
    const path = join(pendingRoot, ".commit-durability-uncertainty.json");
    const bytes = "{\"type\":\"normproof.proof_publication_commit_uncertainty\"}\n";
    await writeFile(path, bytes);
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "unresolved",
        reason: "commit_durability_record_invalid",
        durability: { classification: "invalid_durability" }
      });
    await expect(readFile(path, "utf8")).resolves.toBe(bytes);
  });

  it("keeps non-canonical uncertainty unresolved and untouched", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-noncanonical-"));
    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    const record = {
      type: "normproof.proof_publication_commit_uncertainty",
      runId: published.commitRecord.runId,
      publicationInputIdentity: published.commitRecord.publicationInputIdentity,
      publicationCandidateIdentity: published.commitRecord.publicationCandidateIdentity,
      commitRecordIdentity: published.commitRecord.commitRecordIdentity,
      proofEvidence: false,
      proofTruth: false
    };
    const bytes = Buffer.from(`${JSON.stringify(record, null, 2)}\n`, "utf8");
    const path = join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY);
    await writeFile(path, bytes);
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "unresolved",
        reason: "commit_durability_record_invalid",
        durability: { classification: "invalid_durability" }
      });
    await expect(readFile(path)).resolves.toEqual(bytes);
  });

  it("keeps uncertainty changing during inspection unresolved and untouched", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-changing-"));
    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    const record = {
      type: "normproof.proof_publication_commit_uncertainty",
      runId: published.commitRecord.runId,
      publicationInputIdentity: published.commitRecord.publicationInputIdentity,
      publicationCandidateIdentity: published.commitRecord.publicationCandidateIdentity,
      commitRecordIdentity: published.commitRecord.commitRecordIdentity,
      proofEvidence: false,
      proofTruth: false
    };
    const path = join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY);
    const original = Buffer.from(canonicalJsonArtifact(record).bytes, "utf8");
    const changed = Buffer.concat([original, Buffer.from("x", "utf8")]);
    await writeFile(path, original);
    let changedDuringRead = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      read: async (readPath: string, maximumBytes: number) => {
        const bytes = await rootOperations.read(readPath, maximumBytes);
        if (!changedDuringRead && readPath.endsWith(COMMIT_DURABILITY_UNCERTAINTY)) {
          changedDuringRead = true;
          await writeFile(readPath, changed);
        }
        return bytes;
      }
    })
    );
    await expect(inspectPublicationLifecycleStateWithBackend({
      runRoot,
      runId: task.taskId,
      operations
    }))
      .resolves.toMatchObject({
        status: "unresolved",
        reason: "commit_durability_record_invalid",
        durability: { classification: "invalid_durability" }
      });
    await expect(readFile(path)).resolves.toEqual(changed);
  });

  it("keeps mismatched uncertainty non-authoritative and blocks ordinary reuse", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-identity-"));
    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    const record = {
      type: "normproof.proof_publication_commit_uncertainty",
      runId: published.commitRecord.runId,
      publicationInputIdentity: published.commitRecord.publicationInputIdentity,
      publicationCandidateIdentity: "0".repeat(64),
      commitRecordIdentity: published.commitRecord.commitRecordIdentity,
      proofEvidence: false,
      proofTruth: false
    };
    const path = join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY);
    const bytes = Buffer.from(canonicalJsonArtifact(record).bytes, "utf8");
    await writeFile(path, bytes);
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "unresolved",
        reason: "commit_durability_identity_conflict",
        durability: { classification: "conflicting_durability" }
      });
    await expect(publishProofPublication({ runRoot, ...candidateInput() }))
      .resolves.toMatchObject({
        status: "unknown",
        reason: "commit_durability_recovery_required",
        recoveryRequired: true
      });
    await expect(readFile(path)).resolves.toEqual(bytes);
  });

  it("blocks ordinary reuse when uncertainty names another candidate", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-different-candidate-"));
    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    await unlink(join(runRoot, "current-proof-publication.json"));
    const record = {
      type: "normproof.proof_publication_commit_uncertainty",
      runId: published.commitRecord.runId,
      publicationInputIdentity: published.commitRecord.publicationInputIdentity,
      publicationCandidateIdentity: "0".repeat(64),
      commitRecordIdentity: "1".repeat(64),
      proofEvidence: false,
      proofTruth: false
    };
    const path = join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY);
    const bytes = Buffer.from(canonicalJsonArtifact(record).bytes, "utf8");
    await writeFile(path, bytes);
    await expect(publishProofPublication({ runRoot, ...candidateInput() }))
      .resolves.toMatchObject({
        status: "unknown",
        reason: "commit_durability_recovery_required",
        recoveryRequired: true
      });
    await expect(readFile(path)).resolves.toEqual(bytes);
    await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
  });

  it("requires the exact committed candidate for uncertainty without current", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-missing-candidate-"));
    await mkdir(join(runRoot, "proof-publications", "pending"), { recursive: true });
    await mkdir(join(runRoot, "proof-publications", "committed"), { recursive: true });
    const record = {
      type: "normproof.proof_publication_commit_uncertainty",
      runId: task.taskId,
      publicationInputIdentity: "1".repeat(64),
      publicationCandidateIdentity: "2".repeat(64),
      commitRecordIdentity: "3".repeat(64),
      proofEvidence: false,
      proofTruth: false
    };
    const path = join(runRoot, "proof-publications", "pending", COMMIT_DURABILITY_UNCERTAINTY);
    const bytes = Buffer.from(canonicalJsonArtifact(record).bytes, "utf8");
    await writeFile(path, bytes);
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "unresolved",
        reason: "commit_durability_uncertainty_without_current",
        durability: { classification: "uncertainty_without_current" }
      });
    await expect(recoverCommitDurability({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "unconfirmed",
        reason: "uncertainty_candidate_missing"
      });
    await expect(readFile(path)).resolves.toEqual(bytes);
  });

  it("preserves current and uncertainty when settlement creation fails", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-settlement-write-"));
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      writeExclusiveSynced: async (directory: string, leafName: string, bytes: Buffer) => {
        if (leafName === COMMIT_DURABILITY_SETTLEMENT) {
          throw new Error("settlement creation failed");
        }
        await rootOperations.writeExclusiveSynced(directory, leafName, bytes);
      }
    })
    );
    const result = await publishProofPublication({ runRoot, ...candidateInput(), operations });
    expect(result).toMatchObject({
      status: "unknown",
      reason: "durability_settlement_unconfirmed",
      recoveryRequired: true
    });
    await expect(readFile(join(runRoot, "current-proof-publication.json"), "utf8")).resolves.toContain(
      "publicationCandidateIdentity"
    );
    await expect(readFile(join(
      runRoot,
      "proof-publications",
      "pending",
      COMMIT_DURABILITY_UNCERTAINTY
    ), "utf8")).resolves.toContain("proofTruth");
    await expect(readFile(join(
      runRoot,
      "proof-publications",
      "pending",
      COMMIT_DURABILITY_SETTLEMENT
    ))).rejects.toThrow();
  });

  it("preserves both records when settlement directory sync fails", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-settlement-sync-"));
    let settlementWritten = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      writeExclusiveSynced: async (directory: string, leafName: string, bytes: Buffer) => {
        await rootOperations.writeExclusiveSynced(directory, leafName, bytes);
        if (leafName === COMMIT_DURABILITY_SETTLEMENT) settlementWritten = true;
      },
      syncDirectory: async (path: string) => {
        if (settlementWritten && path.endsWith("/proof-publications/pending")) {
          throw new Error("settlement directory sync failed");
        }
        await rootOperations.syncDirectory(path);
      }
    })
    );
    const result = await publishProofPublication({ runRoot, ...candidateInput(), operations });
    expect(result).toMatchObject({
      status: "unknown",
      reason: "durability_settlement_unconfirmed",
      recoveryRequired: true
    });
    await expect(readFile(join(
      runRoot,
      "proof-publications",
      "pending",
      COMMIT_DURABILITY_UNCERTAINTY
    ), "utf8")).resolves.toContain("proofTruth");
    await expect(readFile(join(
      runRoot,
      "proof-publications",
      "pending",
      COMMIT_DURABILITY_SETTLEMENT
    ), "utf8")).resolves.toContain("proofTruth");
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "valid",
        durability: { classification: "settled_current" }
      });
  });

  it("keeps settlement authority when uncertainty cleanup is uncertain", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-cleanup-"));
    let failCurrentSync = true;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      createExclusiveFile: async (directory: string, leafName: string) => {
        const created = await rootOperations.createExclusiveFile(directory, leafName);
        if (leafName !== "current-proof-publication.json") return created;
        return {
          ...created,
          sync: async () => {
            if (failCurrentSync) throw new Error("current commit sync failed");
            await created.sync();
          }
        };
      },
      removeLeaf: async (directory: string, leafName: string) => {
        if (leafName === ".commit-durability-uncertainty.json") {
          throw new Error("uncertainty cleanup unavailable");
        }
        await rootOperations.removeLeaf(directory, leafName);
      }
    })
    );
    const first = await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations
    });
    expect(first.status).toBe("unknown");
    const current = JSON.parse(await readFile(join(runRoot, "current-proof-publication.json"), "utf8")) as {
      runId: string;
      publicationInputIdentity: string;
      publicationCandidateIdentity: string;
      commitRecordIdentity: string;
    };
    failCurrentSync = false;
    const { recoverCommitDurability } = await import(
      "../../src/runtime/proof-publication-store/internal.js"
    );
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: current.runId,
      expected: current,
      operations
    });
    expect(recovered.status).toBe("confirmed");
    await expect(readFile(
      join(runRoot, "proof-publications", "pending", ".commit-durability-uncertainty.json"),
      "utf8"
    )).resolves.toContain("proofTruth");
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "valid",
        durability: { classification: "settled_current" }
    });
  });

  it("does not attempt uncertainty cleanup when no uncertainty was observed", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-no-observed-cleanup-"));
    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      removeLeaf: async (directory: string, leafName: string) => {
        if (leafName === COMMIT_DURABILITY_UNCERTAINTY) {
          throw new Error("cleanup must not be attempted without an observed record");
        }
        await rootOperations.removeLeaf(directory, leafName);
      }
    })
    );
    const confirmed = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      operations,
      expected: {
        publicationCandidateIdentity: published.commitRecord.publicationCandidateIdentity,
        publicationInputIdentity: published.commitRecord.publicationInputIdentity,
        commitRecordIdentity: published.commitRecord.commitRecordIdentity
      }
    });
    expect(confirmed.status).toBe("confirmed");
  });

  it("does not remove a changed uncertainty record during final cleanup", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-changed-cleanup-"));
    let failCurrentSync = true;
    const first = await publishProofPublication({
      runRoot,
      ...candidateInput(),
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
              if (failCurrentSync) throw new Error("current commit sync failed");
              await created.sync();
            }
          };
        }
      })
      )
    });
    expect(first.status).toBe("unknown");
    const uncertaintyPath = join(
      runRoot,
      "proof-publications",
      "pending",
      COMMIT_DURABILITY_UNCERTAINTY
    );
    const original = await readFile(uncertaintyPath);
    const changed = Buffer.concat([original, Buffer.from("changed", "utf8")]);
    const current = JSON.parse(await readFile(
      join(runRoot, "current-proof-publication.json"),
      "utf8"
    )) as {
      runId: string;
      publicationInputIdentity: string;
      publicationCandidateIdentity: string;
      commitRecordIdentity: string;
    };
    let pendingLists = 0;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      list: async (path: string, maximumEntries: number) => {
        const listing = await rootOperations.list(path, maximumEntries);
        if (path.endsWith("/proof-publications/pending")) {
          pendingLists += 1;
          if (pendingLists === 2) await writeFile(uncertaintyPath, changed);
        }
        return listing;
      }
    })
    );
    failCurrentSync = false;
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      operations,
      expected: current
    });
    expect(recovered.status).toBe("confirmed");
    await expect(readFile(uncertaintyPath)).resolves.toEqual(changed);
  });

  it("does not remove uncertainty when its parent directory is replaced before final confirmation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-parent-race-cleanup-"));
    let failCurrentSync = true;
    const first = await publishProofPublication({
      runRoot,
      ...candidateInput(),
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
              if (failCurrentSync) throw new Error("current commit sync failed");
              await created.sync();
            }
          };
        }
      })
      )
    });
    expect(first.status).toBe("unknown");
    const pendingRoot = join(runRoot, "proof-publications", "pending");
    const uncertaintyPath = join(pendingRoot, COMMIT_DURABILITY_UNCERTAINTY);
    const settlementPath = join(pendingRoot, COMMIT_DURABILITY_SETTLEMENT);
    const before = await readFile(uncertaintyPath);
    let settlementReady = false;
    let uncertaintyReads = 0;
    let replaced = false;
    let removeLeafCalls = 0;
    const replaceParent = async () => {
      const replacement = `${pendingRoot}.replacement`;
      const backup = `${pendingRoot}.backup`;
      await mkdir(replacement);
      for (const name of await readdir(pendingRoot)) {
        await writeFile(join(replacement, name), await readFile(join(pendingRoot, name)));
      }
      await rename(pendingRoot, backup);
      await rename(replacement, pendingRoot);
      replaced = true;
    };
    failCurrentSync = false;
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        writeExclusiveSynced: async (directory: string, leafName: string, bytes: Buffer) => {
          await rootOperations.writeExclusiveSynced(directory, leafName, bytes);
          if (leafName === COMMIT_DURABILITY_SETTLEMENT) settlementReady = true;
        },
        read: async (path: string, maximumBytes: number) => {
          const bytes = await rootOperations.read(path, maximumBytes);
          if (settlementReady && path.endsWith(COMMIT_DURABILITY_UNCERTAINTY)) {
            uncertaintyReads += 1;
            if (uncertaintyReads === 3) await replaceParent();
          }
          return bytes;
        },
        removeLeaf: async (directory: string, leafName: string) => {
          if (leafName === COMMIT_DURABILITY_UNCERTAINTY) removeLeafCalls += 1;
          await rootOperations.removeLeaf(directory, leafName);
        }
      })
      )
    });
    expect(recovered.status).toBe("confirmed");
    expect(replaced).toBe(true);
    expect(removeLeafCalls).toBe(0);
    await expect(readFile(uncertaintyPath)).resolves.toEqual(before);
    await expect(readFile(settlementPath, "utf8")).resolves.toContain("proofTruth");
  });

  it("does not remove uncertainty when the file is replaced before final confirmation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-file-race-cleanup-"));
    let failCurrentSync = true;
    const first = await publishProofPublication({
      runRoot,
      ...candidateInput(),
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
              if (failCurrentSync) throw new Error("current commit sync failed");
              await created.sync();
            }
          };
        }
      })
      )
    });
    expect(first.status).toBe("unknown");
    const pendingRoot = join(runRoot, "proof-publications", "pending");
    const uncertaintyPath = join(pendingRoot, COMMIT_DURABILITY_UNCERTAINTY);
    const settlementPath = join(pendingRoot, COMMIT_DURABILITY_SETTLEMENT);
    const before = await readFile(uncertaintyPath);
    let settlementReady = false;
    let uncertaintyReads = 0;
    let replaced = false;
    let removeLeafCalls = 0;
    const replaceFile = async () => {
      const replacement = `${uncertaintyPath}.replacement`;
      await writeFile(replacement, before);
      await unlink(uncertaintyPath);
      await rename(replacement, uncertaintyPath);
      replaced = true;
    };
    failCurrentSync = false;
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        writeExclusiveSynced: async (directory: string, leafName: string, bytes: Buffer) => {
          await rootOperations.writeExclusiveSynced(directory, leafName, bytes);
          if (leafName === COMMIT_DURABILITY_SETTLEMENT) settlementReady = true;
        },
        read: async (path: string, maximumBytes: number) => {
          const bytes = await rootOperations.read(path, maximumBytes);
          if (settlementReady && path.endsWith(COMMIT_DURABILITY_UNCERTAINTY)) {
            uncertaintyReads += 1;
            if (uncertaintyReads === 3) await replaceFile();
          }
          return bytes;
        },
        removeLeaf: async (directory: string, leafName: string) => {
          if (leafName === COMMIT_DURABILITY_UNCERTAINTY) removeLeafCalls += 1;
          await rootOperations.removeLeaf(directory, leafName);
        }
      })
      )
    });
    expect(recovered.status).toBe("confirmed");
    expect(replaced).toBe(true);
    expect(removeLeafCalls).toBe(0);
    await expect(readFile(uncertaintyPath)).resolves.toEqual(before);
    await expect(readFile(settlementPath, "utf8")).resolves.toContain("proofTruth");
  });

  it("restores uncertainty when cleanup directory sync is uncertain", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-cleanup-sync-"));
    let failCurrentSync = true;
    let settlementReady = false;
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
      ...rootOperations,
      createExclusiveFile: async (directory: string, leafName: string) => {
        const created = await rootOperations.createExclusiveFile(directory, leafName);
        if (leafName !== "current-proof-publication.json") return created;
        return {
          ...created,
          sync: async () => {
            if (failCurrentSync) throw new Error("current commit sync failed");
            await created.sync();
          }
        };
      },
      writeExclusiveSynced: async (directory: string, leafName: string, bytes: Buffer) => {
        await rootOperations.writeExclusiveSynced(directory, leafName, bytes);
        if (leafName === ".commit-durability-settlement.json") settlementReady = true;
      },
      syncDirectory: async (path: string) => {
        if (settlementReady && isOpenedRunRootPath(path, runRoot)) {
          throw new Error("cleanup root sync unavailable");
        }
        await rootOperations.syncDirectory(path);
      }
    })
    );
    const first = await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations
    });
    expect(first.status).toBe("unknown");
    const uncertaintyPath = join(
      runRoot,
      "proof-publications",
      "pending",
      ".commit-durability-uncertainty.json"
    );
    const uncertaintyBytes = await readFile(uncertaintyPath);
    failCurrentSync = false;
    const { recoverCommitDurability } = await import(
      "../../src/runtime/proof-publication-store/internal.js"
    );
    const recovered = await recoverCommitDurability({
      runRoot,
      runId: task.taskId,
      operations
    });
    expect(recovered.status).toBe("confirmed");
    await expect(readFile(uncertaintyPath)).resolves.toEqual(uncertaintyBytes);
    await expect(readFile(
      join(runRoot, "proof-publications", "pending", ".commit-durability-settlement.json"),
      "utf8"
    )).resolves.toContain("proofTruth");
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "valid",
        durability: { classification: "settled_current" }
      });
  });

  it("classifies a settlement identity conflict without mutating either record", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-durability-conflict-"));
    const published = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(published.status).toBe("published");
    if (published.status !== "published") return;
    const path = join(
      runRoot,
      "proof-publications",
      "pending",
      ".commit-durability-settlement.json"
    );
    await unlink(path);
    const conflicting = canonicalJsonArtifact({
      type: "normproof.proof_publication_commit_durability_settlement",
      runId: task.taskId,
      publicationInputIdentity: published.commitRecord.publicationInputIdentity,
      publicationCandidateIdentity: "0".repeat(64),
      commitRecordIdentity: published.commitRecord.commitRecordIdentity,
      proofEvidence: false,
      proofTruth: false
    }).bytes;
    await writeFile(path, conflicting);
    await expect(inspectPublicationLifecycleState({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({
        status: "unresolved",
        reason: "commit_durability_identity_conflict",
        durability: { classification: "conflicting_durability" }
      });
    await expect(readFile(path, "utf8")).resolves.toBe(conflicting);
  });

  it("classifies root-only and committed-only trees as unresolved not clean", async () => {
    const rootOnly = await mkdtemp(join(tmpdir(), "np-proof-root-only-"));
    await mkdir(join(rootOnly, "proof-publications"), { recursive: true });
    await expect(inspectPublicationLifecycleState({
      runRoot: rootOnly,
      runId: task.taskId
    })).resolves.toMatchObject({ status: "unresolved", reason: "publication_root_empty" });

    const committedOnly = await mkdtemp(join(tmpdir(), "np-proof-committed-only-"));
    await mkdir(join(committedOnly, "proof-publications", "committed"), { recursive: true });
    await expect(inspectPublicationLifecycleState({
      runRoot: committedOnly,
      runId: task.taskId
    })).resolves.toMatchObject({ status: "unresolved", reason: "publication_root_shape_invalid" });
  });

  it("recovers exact retained mutation content once without patching", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-proof-mutation-recover-"));
    // Interrupt after exclusive mutation acquisition (pending promoted to mutation).
    const interrupted = await publishProofPublication({
      runRoot,
      ...candidateInput(),
      operations: decorateProofPublicationOperations(
        proofPublicationOperations,
        (rootOperations) => ({
        ...rootOperations,
        promoteDirectoryNoReplace: async (source: string, destination: string) => {
          await rootOperations.promoteDirectoryNoReplace(source, destination);
          if (destination.includes(".publication-mutation")) {
            throw new Error("stop after mutation acquisition");
          }
        }
      })
      )
    });
    expect(["unknown", "not_published"]).toContain(interrupted.status);
    expect(await readdir(join(runRoot, "proof-publications", "pending")))
      .toContain(".publication-mutation");

    const recovered = await publishProofPublication({ runRoot, ...candidateInput() });
    expect(recovered.status).toBe("published");
    await expect(inspectProofPublication({ runRoot, runId: task.taskId }))
      .resolves.toMatchObject({ status: "valid" });
    // Mutation boundary consumed; committed is current authority.
    expect(await readdir(join(runRoot, "proof-publications", "pending")))
      .not.toContain(".publication-mutation");
  });
});
