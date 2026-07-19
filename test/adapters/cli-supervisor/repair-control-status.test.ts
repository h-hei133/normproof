import { mkdir, readFile, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handleControlCommand } from "../../../src/adapters/cli-supervisor/command-handler.js";
import { renderStatus } from "../../../src/adapters/cli-supervisor/control-output.js";
import {
  createSession,
  markAttached,
  quarantineChildInput
} from "../../../src/adapters/cli-supervisor/session.js";
import { advanceRepairControlAt } from "../../../src/runtime/repair-control/advancement/advance.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import {
  createEquivalentGateDecision,
  createInitializedRepairControlLoop
} from "../../runtime/repair-control/fixture.js";
import { createBoundRunFixture } from "./active-run-fixture.js";

const policy = {
  maximumRounds: 3,
  maximumElapsedMs: 60_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never" as const
};
const roots: string[] = [];

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function repairControlStatusLines(status: string): string[] {
  return status.split("\n").filter((line) => line.startsWith("repairControl"));
}

describe("repair-control supervisor status", () => {
  it("renders absent repair-control state with stable names", () => {
    const status = renderStatus(createSession({ agentCommand: ["agent"] }));
    expect(repairControlStatusLines(status)).toEqual([
      "repairControlRestorationStatus=absent",
      "repairControlAdmissionState=absent",
      "repairControlLoopId=none",
      "repairControlCommittedSequence=none",
      "repairControlActiveRoundNumber=none",
      "repairControlStateKind=none",
      "repairControlStopReason=none",
      "repairControlCounters=none",
      "repairControlPolicy=none",
      "repairControlReadinessKind=none",
      "repairControlNextControlKind=none",
      "repairControlIntentKind=none",
      "repairControlReadinessReason=none",
      "repairControlReadinessCommittedSequence=none"
    ]);
  });

  it("renders active and terminal repair-control fields without action intents", () => {
    const active = createSession({ agentCommand: ["agent"] });
    const activeStatus = renderStatus({
      ...active,
      repairControlRestorationStatus: "restored",
      repairControlLoopId: "repair_loop_status",
      repairControlCommittedSequence: 4,
      repairControlActiveRoundNumber: 2,
      repairControlStateKind: "waiting_for_result",
      repairControlReadiness: {
        readinessKind: "waiting_external",
        nextControlKind: "wait",
        intentKind: "wait_for_result",
        reason: "repair_result_missing",
        committedSequence: 4
      },
      repairControlCounters: {
        roundsStarted: 2,
        verificationDurationMs: 12,
        repeatedGateDecisionCount: 1,
        consecutiveNoProgressRounds: 0,
        latestGateEquivalenceFingerprint: "a".repeat(64),
        latestSubstantiveProgressFingerprint: "b".repeat(64)
      },
      repairControlPolicy: policy
    });
    expect(repairControlStatusLines(activeStatus)).toEqual([
      "repairControlRestorationStatus=restored",
      "repairControlAdmissionState=absent",
      "repairControlLoopId=repair_loop_status",
      "repairControlCommittedSequence=4",
      "repairControlActiveRoundNumber=2",
      "repairControlStateKind=waiting_for_result",
      "repairControlStopReason=none",
      `repairControlCounters=${JSON.stringify({
        roundsStarted: 2,
        verificationDurationMs: 12,
        repeatedGateDecisionCount: 1,
        consecutiveNoProgressRounds: 0,
        latestGateEquivalenceFingerprint: "a".repeat(64),
        latestSubstantiveProgressFingerprint: "b".repeat(64)
      })}`,
      `repairControlPolicy=${JSON.stringify(policy)}`,
      "repairControlReadinessKind=waiting_external",
      "repairControlNextControlKind=wait",
      "repairControlIntentKind=wait_for_result",
      "repairControlReadinessReason=repair_result_missing",
      "repairControlReadinessCommittedSequence=4"
    ]);
    expect(activeStatus).not.toContain("prepare_repair");
    expect(activeStatus).not.toContain("send_repair");

    const terminalStatus = renderStatus({
      ...active,
      repairControlRestorationStatus: "restored",
      repairControlLoopId: "repair_loop_terminal_status",
      repairControlCommittedSequence: 5,
      repairControlActiveRoundNumber: 2,
      repairControlStateKind: "stopped",
      repairControlStopReason: "operator_stopped",
      repairControlReadiness: {
        readinessKind: "terminal",
        nextControlKind: "none",
        intentKind: null,
        reason: "repair_control_terminal",
        committedSequence: 5
      },
      repairControlCounters: null,
      repairControlPolicy: policy
    });
    expect(repairControlStatusLines(terminalStatus)).toEqual([
      "repairControlRestorationStatus=restored",
      "repairControlAdmissionState=absent",
      "repairControlLoopId=repair_loop_terminal_status",
      "repairControlCommittedSequence=5",
      "repairControlActiveRoundNumber=2",
      "repairControlStateKind=stopped",
      "repairControlStopReason=operator_stopped",
      "repairControlCounters=none",
      `repairControlPolicy=${JSON.stringify(policy)}`,
      "repairControlReadinessKind=terminal",
      "repairControlNextControlKind=none",
      "repairControlIntentKind=none",
      "repairControlReadinessReason=repair_control_terminal",
      "repairControlReadinessCommittedSequence=5"
    ]);
  });

  it.each([
    ["advance_ready", "advance", null, "canonical_event_ready"],
    ["execute_ready", "execute", "prepare_repair", "repair_packet_missing"],
    ["approval_required", "approve", "request_approval", "approval_required"],
    ["failed", "none", null, "repair_packet_binding_invalid"]
  ] as const)("renders %s as bounded process metadata", (
    readinessKind,
    nextControlKind,
    intentKind,
    reason
  ) => {
    const status = renderStatus({
      ...createSession({ agentCommand: ["agent"] }),
      repairControlReadiness: {
        readinessKind,
        nextControlKind,
        intentKind,
        reason,
        committedSequence: 2
      }
    });
    expect(status).toContain(`repairControlReadinessKind=${readinessKind}`);
    expect(status).toContain(`repairControlNextControlKind=${nextControlKind}`);
    expect(status).toContain(`repairControlIntentKind=${intentKind ?? "none"}`);
    expect(status).toContain(`repairControlReadinessReason=${reason}`);
    expect(status).toContain("proofArtifactsWritten=false");
  });

  it("refreshes elapsed readiness from the current clock without durable mutation", async () => {
    const fixture = await createInitializedRepairControlLoop("run_status_elapsed_refresh", {
      ...policy,
      maximumElapsedMs: 1_000
    });
    roots.push(fixture.workspace);
    const loopRoot = join(fixture.runRoot, "repair-control", fixture.definition.loopId);
    const headPath = join(loopRoot, "head.json");
    const beforeHead = await readFile(headPath, "utf8");
    const beforeEntries = await readdir(loopRoot);
    const bound = await createBoundRunFixture(fixture);
    const stale = {
      ...markAttached(createSession({
        sessionId: "session_status_elapsed_refresh",
        runId: fixture.runId,
        agentCommand: ["node", "echo.js"],
        runRoot: fixture.runRoot,
        ...bound
      })),
      repairControlReadiness: {
        readinessKind: "advance_ready" as const,
        nextControlKind: "advance" as const,
        intentKind: null,
        reason: "canonical_event_ready",
        committedSequence: 0
      }
    };
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-12T04:00:02.000Z"));

    const status = await handleControlCommand(stale, { operation: "status", output: "completed" });

    expect(status.session).toMatchObject({
      repairControlLoopId: fixture.definition.loopId,
      repairControlCommittedSequence: 0,
      repairControlStateKind: "initialized",
      repairControlReadiness: {
        readinessKind: "advance_ready",
        nextControlKind: "advance",
        intentKind: null,
        reason: "elapsed_limit_reached",
        committedSequence: 0
      },
      durableStateValid: true,
      mutationsBlocked: false,
      proofArtifactsWritten: false
    });
    expect(status.messages[0]).toContain("repairControlReadinessReason=elapsed_limit_reached");
    expect(await readFile(headPath, "utf8")).toBe(beforeHead);
    expect(await readdir(loopRoot)).toEqual(beforeEntries);
  }, 20_000);

  it("preserves quarantine and projects failed readiness when status refresh fails", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-12T04:01:00.000Z"));
    const fixture = await createInitializedRepairControlLoop("run_status_failed_refresh", {
      ...policy,
      maximumElapsedMs: 604_800_000
    });
    roots.push(fixture.workspace);
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "needs_repair" });
    await createEquivalentGateDecision({
      workspace: fixture.workspace,
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      gateId: "gate_status_failed_refresh"
    });
    expect(await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    })).toMatchObject({ status: "ok" });
    const bound = await createBoundRunFixture(fixture);
    const quarantined = quarantineChildInput(markAttached(createSession({
      sessionId: "session_status_failed_refresh",
      runId: fixture.runId,
      agentCommand: ["node", "echo.js"],
      runRoot: fixture.runRoot,
      ...bound
    })));

    const status = await handleControlCommand(quarantined, { operation: "status", output: "completed" });

    expect(status.session).toMatchObject({
      childInputQuarantined: true,
      durableStateValid: false,
      durableStateInvalidReason: "repair_packet_binding_invalid",
      mutationsBlocked: true,
      repairControlReadiness: {
        readinessKind: "failed",
        nextControlKind: "none",
        reason: "repair_packet_binding_invalid",
        committedSequence: 1
      },
      proofArtifactsWritten: false
    });
    expect(status.messages[0]).toContain("repairControlReadinessKind=failed");
    expect(status.messages[0]).toContain("durableStateInvalidReason=repair_packet_binding_invalid");
    expect(status.messages[0]).toContain("childInputQuarantined=true");
    expect(status.shouldStopInput).toBe(false);
  }, 20_000);

  it("projects failed readiness when status refresh stops before readiness observation", async () => {
    const fixture = await createInitializedRepairControlLoop("run_status_early_failed_refresh", {
      ...policy,
      maximumElapsedMs: 604_800_000
    });
    roots.push(fixture.workspace);
    await mkdir(join(fixture.runRoot, "checkpoints", "invalid_entry"), { recursive: true });
    const bound = await createBoundRunFixture(fixture);
    const quarantined = quarantineChildInput(markAttached(createSession({
      sessionId: "session_status_early_failed_refresh",
      runId: fixture.runId,
      agentCommand: ["node", "echo.js"],
      runRoot: fixture.runRoot,
      ...bound
    })));

    const status = await handleControlCommand(quarantined, { operation: "status", output: "completed" });

    expect(status.session).toMatchObject({
      childInputQuarantined: true,
      durableStateValid: false,
      durableStateInvalidReason: "checkpoint_invalid",
      mutationsBlocked: true,
      repairControlReadiness: {
        readinessKind: "failed",
        nextControlKind: "none",
        intentKind: null,
        reason: "checkpoint_invalid",
        committedSequence: null
      },
      proofArtifactsWritten: false
    });
    expect(status.messages[0]).toContain("repairControlReadinessKind=failed");
    expect(status.messages[0]).toContain("repairControlReadinessReason=checkpoint_invalid");
    expect(status.messages[0]).toContain("repairControlReadinessCommittedSequence=none");
    expect(status.messages[0]).toContain("durableStateInvalidReason=checkpoint_invalid");
    expect(status.messages[0]).toContain("childInputQuarantined=true");
  }, 20_000);
});
