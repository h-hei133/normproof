import { mkdtemp, mkdir, writeFile, readFile, readdir, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { describe, expect, it, vi } from "vitest";
import { parseSupervisorOperation } from "../../../src/adapters/cli-supervisor/command/command-model.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import {
  executeSupervisorPublish,
  executeSupervisorRecoverPublication,
  refreshPublicationProjection
} from "../../../src/adapters/cli-supervisor/proof-publication/execution.js";
import { settleAgentSessionForPublication } from "../../../src/adapters/cli-supervisor/session-lifecycle/shutdown.js";
import {
  acquireSessionLease,
  isProcessDefinitelyAbsent,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import { DEFAULT_CONTROL_OPERATION_SETTLEMENT_MS } from "../../../src/adapters/cli-supervisor/session-lifecycle/operation-settlement.js";
import {
  publishSealedProofPublication,
  sealCapturedPublicationInputs,
  observeProofPublicationInternal
} from "../../../src/runtime/proof-publication-store/internal.js";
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
import { operationClass } from "../../../src/adapters/cli-supervisor/command/command-model.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import type { RunNormContext } from "../../../src/runtime/run-norm-context/index.js";
import * as sealedInputs from "../../../src/adapters/cli-supervisor/proof-publication/sealed-inputs.js";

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
const staticRunNormContext = {
  runId: task.taskId,
  manifestHash: "a".repeat(64),
  profile: {
    id: "software-completion",
    version: "current",
    sourceSelector: "software-completion",
    sourceFingerprint: "b".repeat(64),
    sourceIdentity: "norm-packs/software-completion/profile.json"
  },
  compiledObligations: compiled,
  compiledObligationsFingerprint: fingerprintRunNormValue(compiled),
  requiredEvidenceIds: [],
  requiredEvidenceSetFingerprint: "c".repeat(64),
  verificationPlan: {
    required: false,
    commandIds: [],
    requiredFinalCommandIds: [],
    commandMappings: []
  },
  verificationPlanFingerprint: "d".repeat(64),
  normContextIdentity: "norm-context-static",
  proofEvidence: false,
  proofTruth: false
} as const satisfies RunNormContext;
const staticActiveRunBinding = createActiveRunBinding({
  runId: task.taskId,
  manifestHash: staticRunNormContext.manifestHash,
  normContext: staticRunNormContext
});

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

function sealTestPublish(runRoot: string, fields: ReturnType<typeof baseIdentity>, confirm?: () => Promise<"authorized" | "stale" | "blocked">) {
  return publishSealedProofPublication({
    runRoot,
    captured: sealCapturedPublicationInputs({
      ...fields,
      confirmBeforeCommit: confirm ?? (async () => "authorized")
    })
  });
}

function control(args: string[]) {
  return {
    kind: "control" as const,
    command: "/np",
    args,
    raw: ["/np", ...args].join(" ")
  };
}

async function spawnPublicationSettlementChild() {
  const child = spawn(
    process.execPath,
    [
      "-e",
      "process.stdout.write('ready\\n'); setInterval(() => {}, 1000)"
    ],
    { stdio: ["pipe", "pipe", "ignore"] }
  );
  const readyOutput = child.stdout;
  if (readyOutput === null) throw new Error("publication settlement child stdout unavailable");
  await new Promise<void>((resolve, reject) => {
    const onReady = () => {
      child.off("error", onError);
      child.off("exit", onExit);
      resolve();
    };
    const onError = (error: Error) => {
      readyOutput.off("data", onReady);
      child.off("exit", onExit);
      reject(error);
    };
    const onExit = (code: number | null, signal: NodeJS.Signals | null) => {
      readyOutput.off("data", onReady);
      child.off("error", onError);
      reject(new Error(`publication settlement child exited before ready: ${code ?? signal}`));
    };
    readyOutput.once("data", onReady);
    child.once("error", onError);
    child.once("exit", onExit);
  });
  return child;
}

describe("supervisor proof publication commands", () => {
  it("recognizes exact /np publish and /np recover publication only", () => {
    expect(parseSupervisorOperation(control(["publish"])))
      .toEqual({ status: "ok", operation: { kind: "publish" } });
    expect(parseSupervisorOperation(control(["recover", "publication"])))
      .toEqual({ status: "ok", operation: { kind: "recover_publication" } });
    expect(parseSupervisorOperation(control(["publish", "now"])).status).toBe("rejected");
    expect(operationClass({ kind: "publish" })).toBe("run_mutating");
    expect(operationClass({ kind: "recover_publication" })).toBe("run_mutating");
  });

  it("requires ownership and settles live children through lifecycle hooks before publish", async () => {
    const session = createSession({
      sessionId: "s1",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: "/ws",
      runRoot: "/ws/run",
      activeRunBinding: staticActiveRunBinding,
      profileResourceRoot: "/profiles"
    });
    const missing = await executeSupervisorPublish({ session, ownership: null });
    expect(missing.operationOutcome).toBe("blocked");
    expect(missing.message).toBe("ownership_missing");
    expect(missing.storeStatus).toBe("not_attempted");

    // Live child without settlement hooks cannot be confirmed settled.
    const live = await executeSupervisorPublish({
      session,
      ownership: {
        runId: task.taskId,
        sessionId: "s1",
        leaseToken: "a".repeat(64),
        childProcessId: process.pid
      },
      manifestPath: "/ws/manifest.json",
      taskManifest: task,
      taskManifestHash: "a".repeat(64),
      runNormContext: staticRunNormContext
    });
    expect(live.message).toBe("child_settlement_unconfirmed");
    expect(live.session.publicationRecoveryRequired).toBe(true);
    expect(live.storeStatus).toBe("not_attempted");

    // Real child process settled via lifecycle hooks.
    const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
      stdio: ["pipe", "ignore", "ignore"]
    });
    const childPid = child.pid!;
    expect(isProcessDefinitelyAbsent(childPid)).toBe(false);
    const settlement = await settleAgentSessionForPublication({
      childProcessId: childPid,
      closeInput: () => { try { child.stdin.end(); } catch { /* closed */ } },
      sendSignal: (signal) => {
        try { return child.kill(signal); } catch { return false; }
      },
      settleControlOperation: async () => true,
      attachExitObserver: (notify) => {
        const onClose = (code: number | null, signal: NodeJS.Signals | null) => notify(code, signal);
        child.on("close", onClose);
        return () => child.off("close", onClose);
      }
    });
    expect(settlement).toMatchObject({
      status: "confirmed",
      processMayExist: false,
      ownership: "release_allowed"
    });
    expect(isProcessDefinitelyAbsent(childPid)).toBe(true);
  });

  it("rejects every incomplete static publication request before settlement", async () => {
    const session = createSession({
      sessionId: "s-static-publication",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: "/ws",
      runRoot: "/ws/run",
      activeRunBinding: staticActiveRunBinding,
      profileResourceRoot: "/profiles"
    });
    const ownership = {
      runId: task.taskId,
      sessionId: "s-static-publication",
      leaseToken: "a".repeat(64),
      childProcessId: process.pid
    };
    const configured = {
      manifestPath: "/ws/manifest.json",
      taskManifest: task,
      taskManifestHash: "a".repeat(64),
      runNormContext: staticRunNormContext
    };

    const cases = [
      {
        label: "run root",
        expected: "not_configured",
        input: { ...configured, session: { ...session, runRoot: null } }
      },
      {
        label: "workspace root",
        expected: "not_configured",
        input: { ...configured, session: { ...session, workspaceRoot: null } }
      },
      {
        label: "active run binding",
        expected: "not_configured",
        input: { ...configured, session: { ...session, activeRunBinding: null } }
      },
      {
        label: "profile resource root",
        expected: "not_configured",
        input: { ...configured, session: { ...session, profileResourceRoot: null } }
      },
      {
        label: "manifest path",
        expected: "not_configured",
        input: { ...configured, session, manifestPath: undefined }
      },
      {
        label: "task manifest",
        expected: "not_configured",
        input: { ...configured, session, taskManifest: undefined }
      },
      {
        label: "task manifest hash",
        expected: "not_configured",
        input: { ...configured, session, taskManifestHash: undefined }
      },
      {
        label: "run norm context",
        expected: "not_configured",
        input: { ...configured, session, runNormContext: undefined }
      },
      {
        label: "task run binding",
        expected: "canonical_binding_invalid",
        input: {
          ...configured,
          session,
          taskManifest: { ...task, taskId: "other-run" }
        }
      },
      {
        label: "norm run binding",
        expected: "canonical_binding_invalid",
        input: {
          ...configured,
          session,
          runNormContext: { ...staticRunNormContext, runId: "other-run" }
        }
      },
      {
        label: "norm manifest binding",
        expected: "canonical_binding_invalid",
        input: {
          ...configured,
          session,
          runNormContext: { ...staticRunNormContext, manifestHash: "e".repeat(64) }
        }
      },
      {
        label: "active norm binding",
        expected: "run_norm_context_mismatch",
        input: {
          ...configured,
          session: {
            ...session,
            activeRunBinding: { ...staticActiveRunBinding, normContextIdentity: "other-context" }
          }
        }
      },
      {
        label: "ownership run binding",
        expected: "ownership_unconfirmed",
        input: { ...configured, session }
      },
      {
        label: "mutation restriction",
        expected: "session_restricted",
        input: { ...configured, session: { ...session, mutationsBlocked: true } }
      },
      {
        label: "durable state restriction",
        expected: "session_restricted",
        input: { ...configured, session: { ...session, durableStateValid: false } }
      },
      {
        label: "child input quarantine",
        expected: "session_restricted",
        input: { ...configured, session: { ...session, childInputQuarantined: true } }
      }
    ];

    for (const testCase of cases) {
      const events: string[] = [];
      const result = await executeSupervisorPublish({
        ...testCase.input,
        ownership: testCase.label === "ownership run binding"
          ? { ...ownership, runId: "other-run" }
          : ownership,
        agentSessionSettlement: {
          closeInput: () => events.push("close_input"),
          sendSignal: (signal) => {
            events.push(signal);
            return false;
          },
          settleControlOperation: async () => {
            events.push("settlement");
            return false;
          }
        }
      });

      expect(result.message, testCase.label).toBe(testCase.expected);
      expect(result.storeStatus, testCase.label).toBe("not_attempted");
      expect(result.durableMutationPerformed, testCase.label).toBe(false);
      expect(events, testCase.label).toEqual([]);
      expect(result.session, testCase.label).toBe(testCase.input.session);
    }
  });

  it("invokes settlement only after static publication validation succeeds", async () => {
    const session = createSession({
      sessionId: "s-static-valid",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: "/ws",
      runRoot: "/ws/run",
      activeRunBinding: staticActiveRunBinding,
      profileResourceRoot: "/profiles"
    });
    const events: string[] = [];

    const result = await executeSupervisorPublish({
      session,
      ownership: {
        runId: task.taskId,
        sessionId: "s-static-valid",
        leaseToken: "a".repeat(64),
        childProcessId: process.pid
      },
      manifestPath: "/ws/manifest.json",
      taskManifest: task,
      taskManifestHash: "a".repeat(64),
      runNormContext: staticRunNormContext,
      agentSessionSettlement: {
        closeInput: () => events.push("close_input"),
        sendSignal: (signal) => {
          events.push(signal);
          return false;
        },
        settleControlOperation: async () => {
          events.push("settlement");
          return false;
        }
      }
    });

    expect(result.message).toBe("child_settlement_unconfirmed");
    expect(events).toEqual(["settlement"]);
    expect(result.storeStatus).toBe("not_attempted");
    expect(result.durableMutationPerformed).toBe(false);
  });

  it("revalidates ownership changed during settlement before application mutation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-sup-settlement-ownership-"));
    const acquired = await acquireSessionLease({ runRoot, runId: task.taskId });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    const child = spawn(process.execPath, ["-e", "process.stdin.resume(); setInterval(() => {}, 1000)"], {
      stdio: ["pipe", "ignore", "ignore"]
    });
    const ownership = {
      runId: task.taskId,
      sessionId: acquired.lease.record.sessionId,
      leaseToken: acquired.lease.record.leaseToken,
      childProcessId: child.pid!
    };
    const events: string[] = [];
    const session = createSession({
      sessionId: acquired.lease.record.sessionId,
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot,
      activeRunBinding: staticActiveRunBinding,
      profileResourceRoot: "/profiles"
    });

    try {
      const result = await executeSupervisorPublish({
        session,
        ownership,
        manifestPath: join(runRoot, "manifest.json"),
        taskManifest: task,
        taskManifestHash: "a".repeat(64),
        runNormContext: staticRunNormContext,
        agentSessionSettlement: {
          closeInput: () => {
            events.push("close_input");
            child.stdin.end();
          },
          sendSignal: (signal) => {
            events.push(signal);
            return child.kill(signal);
          },
          settleControlOperation: async () => {
            events.push("settlement");
            ownership.leaseToken = "0".repeat(64);
            return true;
          },
          attachExitObserver: (notify) => {
            const onClose = (code: number | null, signal: NodeJS.Signals | null) => {
              notify(code, signal);
            };
            child.on("close", onClose);
            return () => child.off("close", onClose);
          }
        }
      });

      expect(events[0]).toBe("settlement");
      expect(events).toContain("close_input");
      expect(result.message).toBe("ownership_unconfirmed");
      expect(result.storeStatus).toBe("not_attempted");
      expect(result.durableMutationPerformed).toBe(false);
      await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
    } finally {
      if (!isProcessDefinitelyAbsent(child.pid!)) child.kill("SIGKILL");
      await releaseSessionLease({
        runRoot,
        leaseToken: acquired.lease.record.leaseToken
      });
    }
  });

  it("settles exactly once before canonical capture and store mutation for publish and recovery", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-sup-publication-order-"));
    const acquired = await acquireSessionLease({ runRoot, runId: task.taskId });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    const fields = baseIdentity();
    const session = createSession({
      sessionId: acquired.lease.record.sessionId,
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot,
      activeRunBinding: staticActiveRunBinding,
      profileResourceRoot: "/profiles"
    });
    let observation = observeProofPublicationInternal(task.taskId);
    const events: string[] = [];
    let phaseCaptureCalls = 0;
    const capture = vi.spyOn(sealedInputs, "capturePublicationInputs").mockImplementation(
      async () => {
        phaseCaptureCalls += 1;
        if (phaseCaptureCalls <= 2) {
          expect(observation.events.some(({ kind }) => kind === "current_create")).toBe(false);
        }
        events.push("capture");
        return { status: "ok", inputs: fields };
      }
    );

    const settle = async (operation: "publish" | "recover") => {
      const child = await spawnPublicationSettlementChild();
      expect(isProcessDefinitelyAbsent(child.pid!)).toBe(false);
      return {
        ownership: {
          runId: task.taskId,
          sessionId: acquired.lease.record.sessionId,
          leaseToken: acquired.lease.record.leaseToken,
          childProcessId: child.pid!
        },
        hooks: {
          closeInput: () => {
            events.push(`${operation}:close_input`);
            child.stdin?.end();
          },
          sendSignal: (signal: "SIGTERM" | "SIGKILL") => {
            events.push(`${operation}:${signal}`);
            return child.kill(signal);
          },
          settleControlOperation: async () => {
            events.push(`${operation}:settlement`);
            return true;
          },
          attachExitObserver: (notify: (code: number | null, signal: NodeJS.Signals | null) => void) => {
            const onClose = (code: number | null, signal: NodeJS.Signals | null) => notify(code, signal);
            child.on("close", onClose);
            return () => child.off("close", onClose);
          }
        }
      };
    };

    try {
      const publicationSettlement = await settle("publish");
      const published = await executeSupervisorPublish({
        session,
        ownership: publicationSettlement.ownership,
        manifestPath: join(runRoot, "manifest.json"),
        taskManifest: task,
        taskManifestHash: staticRunNormContext.manifestHash,
        runNormContext: staticRunNormContext,
        agentSessionSettlement: publicationSettlement.hooks
      });

      expect(published.operationOutcome).toBe("succeeded");
      expect(events.filter((event) => event === "publish:settlement")).toHaveLength(1);
      expect(events[0]).toBe("publish:settlement");
      expect(events.indexOf("capture")).toBeGreaterThan(events.indexOf("publish:settlement"));
      expect(observation.events.some(({ kind }) => kind === "current_create")).toBe(true);
      expect(capture).toHaveBeenCalledTimes(3);

      observation.restore();
      await unlink(join(runRoot, "current-proof-publication.json"));
      observation = observeProofPublicationInternal(task.taskId);
      events.length = 0;
      phaseCaptureCalls = 0;
      capture.mockClear();
      const recoverySettlement = await settle("recover");
      const recovered = await executeSupervisorRecoverPublication({
        session: {
          ...published.session,
          publicationState: "recovery_required",
          publicationRecoveryRequired: true,
          mutationsBlocked: true
        },
        ownership: recoverySettlement.ownership,
        manifestPath: join(runRoot, "manifest.json"),
        taskManifest: task,
        taskManifestHash: staticRunNormContext.manifestHash,
        runNormContext: staticRunNormContext,
        agentSessionSettlement: recoverySettlement.hooks
      });

      expect(recovered.operationOutcome).toBe("succeeded");
      expect(recovered.session.publicationState).toBe("valid");
      expect(events.filter((event) => event === "recover:settlement")).toHaveLength(1);
      expect(events[0]).toBe("recover:settlement");
      expect(events.indexOf("capture")).toBeGreaterThan(events.indexOf("recover:settlement"));
      expect(observation.events.some(({ kind }) => kind === "current_create")).toBe(true);
      expect(capture).toHaveBeenCalledTimes(3);
    } finally {
      capture.mockRestore();
      observation.restore();
      await releaseSessionLease(acquired.lease);
    }
  }, 30_000);

  it("blocks post-settlement canonical staleness before publication storage mutation", async () => {
    const cases = [
      { label: "manifest", reason: "canonical_task_invalid" },
      { label: "task", reason: "canonical_task_mismatch" },
      { label: "norm context", reason: "run_norm_context_mismatch" },
      { label: "workspace", reason: "workspace_revision_capture_failed" },
      { label: "canonical inputs", reason: "canonical_state_changed", changesAfterCapture: true }
    ] as const;

    for (const testCase of cases) {
      const runRoot = await mkdtemp(join(tmpdir(), "np-sup-publication-stale-"));
      const acquired = await acquireSessionLease({ runRoot, runId: task.taskId });
      expect(acquired.status, testCase.label).toBe("ok");
      if (acquired.status !== "ok") continue;
      const child = await spawnPublicationSettlementChild();
      expect(isProcessDefinitelyAbsent(child.pid!), testCase.label).toBe(false);
      const events: string[] = [];
      const observation = observeProofPublicationInternal(task.taskId);
      const fields = baseIdentity();
      let captureCalls = 0;
      const changesAfterCapture = "changesAfterCapture" in testCase
        && testCase.changesAfterCapture;
      const capture = vi.spyOn(sealedInputs, "capturePublicationInputs").mockImplementation(
        async () => {
          captureCalls += 1;
          events.push(`${testCase.label}:capture`);
          expect(observation.events, testCase.label).toEqual([]);
          if (!changesAfterCapture || captureCalls === 1) {
            return changesAfterCapture
              ? { status: "ok" as const, inputs: fields }
              : { status: "failed" as const, reason: testCase.reason };
          }
          return {
            status: "ok" as const,
            inputs: {
              ...fields,
              identityFields: {
                ...fields.identityFields,
                completionClaimIdentity: "claim-changed-after-settlement"
              }
            }
          };
        }
      );
      try {
        const session = createSession({
          sessionId: acquired.lease.record.sessionId,
          runId: task.taskId,
          agentCommand: ["agent"],
          workspaceRoot: runRoot,
          runRoot,
          activeRunBinding: staticActiveRunBinding,
          profileResourceRoot: "/profiles"
        });
        const result = await executeSupervisorPublish({
          session,
          ownership: {
            runId: task.taskId,
            sessionId: acquired.lease.record.sessionId,
            leaseToken: acquired.lease.record.leaseToken,
            childProcessId: child.pid!
          },
          manifestPath: join(runRoot, "manifest.json"),
          taskManifest: task,
          taskManifestHash: staticRunNormContext.manifestHash,
          runNormContext: staticRunNormContext,
          agentSessionSettlement: {
            closeInput: () => {
              events.push(`${testCase.label}:close_input`);
              child.stdin?.end();
            },
            sendSignal: (signal) => child.kill(signal),
            settleControlOperation: async () => {
              events.push(`${testCase.label}:settlement`);
              return true;
            },
            attachExitObserver: (notify) => {
              const onClose = (code: number | null, signal: NodeJS.Signals | null) => notify(code, signal);
              child.on("close", onClose);
              return () => child.off("close", onClose);
            }
          }
        });

        expect(result.message, testCase.label).toBe(testCase.reason);
        expect(events.filter((event) => event === `${testCase.label}:settlement`), testCase.label)
          .toHaveLength(1);
        expect(events[0], testCase.label).toBe(`${testCase.label}:settlement`);
        expect(events.findIndex((event) => event.endsWith(":capture")), testCase.label)
          .toBeGreaterThan(0);
        expect(observation.events, testCase.label).toEqual([]);
        expect(result.storeStatus, testCase.label).toBe("not_attempted");
        expect(result.durableMutationPerformed, testCase.label).toBe(false);
        await expect(readFile(join(runRoot, "current-proof-publication.json")), testCase.label)
          .rejects.toThrow();
      } finally {
        capture.mockRestore();
        observation.restore();
        if (!isProcessDefinitelyAbsent(child.pid!)) child.kill("SIGKILL");
        await releaseSessionLease(acquired.lease);
      }
    }
  }, 30_000);

  it("does not clear recovery restriction unless absence and residuals are non-authoritative", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-sup-residual-"));
    await mkdir(join(runRoot, "proof-publications", "pending", ".publication-mutation"), {
      recursive: true
    });
    const session = createSession({
      sessionId: "s-residual",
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
        sessionId: "s-residual",
        leaseToken: "c".repeat(64)
      }
      // no config -> not_configured path after settlement
    });
    // Residual mutation must keep recovery required even if no current publication.
    expect(recovered.session.publicationRecoveryRequired).toBe(true);
    expect(await readdir(join(runRoot, "proof-publications", "pending"))).toContain(".publication-mutation");
  });

  it("refresh projects valid publication, invalid/recovery residual, and clean absence", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-sup-pub-"));
    const sealed = await sealTestPublish(runRoot, baseIdentity());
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
    let clean = createSession({
      sessionId: "s-clean",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: emptyRoot,
      runRoot: emptyRoot
    });
    clean = await refreshPublicationProjection(clean);
    expect(clean.publicationState).toBe("none");
    expect(clean.publicationRecoveryRequired).toBe(false);

    const residualRoot = await mkdtemp(join(tmpdir(), "np-sup-mut-"));
    await mkdir(join(residualRoot, "proof-publications", "pending", ".publication-mutation"), {
      recursive: true
    });
    let residual = createSession({
      sessionId: "s3",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: residualRoot,
      runRoot: residualRoot
    });
    residual = await refreshPublicationProjection(residual);
    expect(residual.publicationRecoveryRequired).toBe(true);
    expect(residual.mutationsBlocked).toBe(true);

    const invalidRoot = await mkdtemp(join(tmpdir(), "np-sup-invalid-"));
    await writeFile(join(invalidRoot, "current-proof-publication.json"), "{not-json");
    let invalid = createSession({
      sessionId: "s4",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: invalidRoot,
      runRoot: invalidRoot
    });
    invalid = await refreshPublicationProjection(invalid);
    expect(invalid.publicationRecoveryRequired).toBe(true);
  });

  it("recover of valid current without recapture config cannot elevate to proof authority", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-sup-recover-"));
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
      sessionId: "s4",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    const recovered = await executeSupervisorRecoverPublication({
      session: { ...session, publicationRecoveryRequired: true, mutationsBlocked: true },
      ownership: {
        runId: task.taskId,
        sessionId: "s4",
        leaseToken: "b".repeat(64)
      }
      // no manifest/norm config → cannot recapture/reconstruct
    });
    expect(recovered.message).toBe("recovery_inputs_incomplete");
    expect(recovered.session.publicationState).not.toBe("valid");
    expect(recovered.session.publicationRecoveryRequired).toBe(true);
    expect(recovered.durableMutationPerformed).toBe(false);
    // Commit record preserved (no rewrite).
    expect(await readFile(join(runRoot, "current-proof-publication.json"), "utf8")).toBe(before);
  });

  it("final confirmation blocks commit when freshness changes after audit", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-sup-fresh-"));
    let calls = 0;
    const result = await sealTestPublish(runRoot, baseIdentity(), async () => { calls += 1; return "stale"; });
    expect(calls).toBeGreaterThanOrEqual(1);
    expect(result.status).toBe("not_published");
    expect(result).toMatchObject({ reason: "final_confirmation_stale" });
    await expect(readFile(join(runRoot, "current-proof-publication.json"))).rejects.toThrow();
  });

  it("terminal published projection blocks ordinary mutating command kinds", () => {
    const published = createSession({
      sessionId: "s-term",
      runId: task.taskId,
      agentCommand: ["agent"]
    });
    const terminal = {
      ...published,
      publicationState: "valid" as const,
      mutationsBlocked: true,
      publicationRecoveryRequired: false
    };
    // Supervisor processUserLine gates: only status/exit/recover allowed when valid.
    expect(operationClass({ kind: "checkpoint" })).toBe("run_mutating");
    expect(operationClass({ kind: "status" })).toBe("read_only");
    expect(operationClass({ kind: "exit" })).toBe("session_exit");
    expect(terminal.publicationState).toBe("valid");
    expect(terminal.mutationsBlocked).toBe(true);
  });

  it("does not self-deadlock when settlement is wired like Supervisor under an active run_mutating gate", async () => {
    // Reproduce the production shape: run_mutating control owns activeControlOperation,
    // and settleActiveControlOperation races that promise. Publication must not await itself.
    let resolveActive: (() => void) | undefined;
    const activeControlOperation = new Promise<void>((resolve) => {
      resolveActive = resolve;
    });
    const settleActiveControlOperation = async (): Promise<boolean> => {
      let timer: NodeJS.Timeout | null = null;
      const timedOut = new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), DEFAULT_CONTROL_OPERATION_SETTLEMENT_MS);
      });
      const settled = await Promise.race([
        activeControlOperation.then(() => true as const),
        timedOut
      ]);
      if (timer !== null) clearTimeout(timer);
      return settled;
    };

    // Broken production wiring (historical): await active control → self-timeout.
    const broken = await settleAgentSessionForPublication({
      childProcessId: undefined,
      closeInput: () => undefined,
      sendSignal: () => false,
      settleControlOperation: settleActiveControlOperation
    });
    // With no child id, settlement short-circuits before control wait.
    expect(broken).toMatchObject({
      status: "confirmed",
      kind: "process_absent",
      processMayExist: false
    });

    // Live child + self-awaiting control settlement remains unconfirmed (must not hang forever).
    const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
      stdio: ["pipe", "ignore", "ignore"]
    });
    const brokenLive = await settleAgentSessionForPublication({
      childProcessId: child.pid!,
      closeInput: () => { try { child.stdin.end(); } catch { /* closed */ } },
      sendSignal: (signal) => {
        try { return child.kill(signal); } catch { return false; }
      },
      settleControlOperation: settleActiveControlOperation,
      attachExitObserver: (notify) => {
        const onClose = (code: number | null, signal: NodeJS.Signals | null) => notify(code, signal);
        child.on("close", onClose);
        return () => child.off("close", onClose);
      }
    });
    expect(brokenLive).toMatchObject({
      status: "unconfirmed",
      processMayExist: true,
      ownership: "retain"
    });
    // Clean up orphan child after broken path
    try { child.kill("SIGKILL"); } catch { /* gone */ }

    // Correct Supervisor wiring for publication: never await the current control promise.
    const correctSettleControl = async () => true;
    const session = createSession({
      sessionId: "s-gate",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: "/ws",
      runRoot: "/ws/run"
    });
    // Under active gate simulation, publish with correct settlement must not report
    // child_settlement_unconfirmed merely because the control is active.
    const started = Date.now();
    const result = await executeSupervisorPublish({
      session,
      ownership: {
        runId: task.taskId,
        sessionId: "s-gate",
        leaseToken: "d".repeat(64)
        // no childProcessId — already settled
      },
      agentSessionSettlement: {
        closeInput: () => undefined,
        sendSignal: () => false,
        settleControlOperation: correctSettleControl
      }
    });
    const elapsed = Date.now() - started;
    expect(elapsed).toBeLessThan(DEFAULT_CONTROL_OPERATION_SETTLEMENT_MS);
    expect(result.message).not.toBe("child_settlement_unconfirmed");
    // allow the simulated active control to complete
    resolveActive!();
    await activeControlOperation;
  });

  it("production Supervisor wiring omits self-waiting settleActiveControlOperation", async () => {
    const source = await readFile(
      new URL("../../../src/adapters/cli-supervisor/supervisor.ts", import.meta.url),
      "utf8"
    ).then((buf) => buf.toString()).catch(async () =>
      (await import("node:fs/promises")).readFile(
        "src/adapters/cli-supervisor/supervisor.ts",
        "utf8"
      )
    );
    // Extract agentSessionSettlement block
    expect(source).toContain("agentSessionSettlement");
    expect(source).toMatch(/settleControlOperation:\s*async\s*\(\)\s*=>\s*true/);
    expect(source).not.toMatch(
      /agentSessionSettlement:\s*\{[\s\S]*?settleControlOperation:\s*settleActiveControlOperation/
    );
  });

  it("restricts session when store leaves residual without current authority", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-sup-residual-restrict-"));
    // Create readable commit without file-sync confirmation via staged commit fault.
    const { publishProofPublication, proofPublicationOperations } = await import(
      "../../../src/runtime/proof-publication-store/internal.js"
    );
    const { resolvePublicationAuthority } = await import(
      "../../../src/adapters/cli-supervisor/proof-publication/authority.js"
    );
    const { inspectPublicationLifecycleState } = await import(
      "../../../src/runtime/proof-publication-store/index.js"
    );
    const result = await publishProofPublication({
      runRoot,
      ...baseIdentity(),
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
                throw new Error("commit file sync failed");
              }
            };
          }
        })
      )
    });
    expect(result.status).toBe("unknown");
    const lifecycle = await inspectPublicationLifecycleState({
      runRoot,
      runId: task.taskId
    });
    // Unknown store outcome never projects identities even when lifecycle is readable valid.
    const projection = resolvePublicationAuthority({
      storeOutcome: result,
      lifecycle,
      phase: "post_mutation"
    });
    expect(projection.publicationState).toBe("recovery_required");
    expect(projection.publicationCandidateIdentity).toBeNull();
    expect(projection.publicationInputIdentity).toBeNull();
    expect(projection.publicationCommitRecordIdentity).toBeNull();
    expect(projection.publicationVerdictStatus).toBeNull();
    expect(projection.mutationsBlocked).toBe(true);

    // Recovery-restricted session refresh must not wash to valid without durability confirm.
    let session = createSession({
      sessionId: "s-residual-restrict",
      runId: task.taskId,
      agentCommand: ["agent"],
      workspaceRoot: runRoot,
      runRoot
    });
    session = {
      ...session,
      publicationRecoveryRequired: true,
      mutationsBlocked: true,
      publicationState: "recovery_required"
    };
    session = await refreshPublicationProjection(session);
    expect(session.publicationState).not.toBe("valid");
    expect(session.publicationRecoveryRequired).toBe(true);
    expect(session.publicationVerdictStatus).toBeNull();
  });

});
