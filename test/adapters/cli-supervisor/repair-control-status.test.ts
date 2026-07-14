import { describe, expect, it } from "vitest";
import { renderStatus } from "../../../src/adapters/cli-supervisor/control-output.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

const policy = {
  maximumRounds: 3,
  maximumElapsedMs: 60_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never" as const
};

describe("repair-control supervisor status", () => {
  it("renders absent repair-control state with stable names", () => {
    const status = renderStatus(createSession({ agentCommand: ["agent"] }));
    expect(status).toContain("repairControlRestorationStatus=absent");
    expect(status).toContain("repairControlAdmissionState=absent");
    expect(status).toContain("repairControlLoopId=none");
    expect(status).toContain("repairControlCommittedSequence=none");
    expect(status).toContain("repairControlActiveRoundNumber=none");
    expect(status).toContain("repairControlStateKind=none");
    expect(status).toContain("repairControlStopReason=none");
    expect(status).toContain("repairControlCounters=none");
    expect(status).toContain("repairControlPolicy=none");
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
    expect(activeStatus).toContain("repairControlCommittedSequence=4");
    expect(activeStatus).toContain("repairControlActiveRoundNumber=2");
    expect(activeStatus).toContain("repairControlStateKind=waiting_for_result");
    expect(activeStatus).toContain("repairControlStopReason=none");
    expect(activeStatus).toContain("repairControlCounters={");
    expect(activeStatus).toContain("repairControlPolicy={");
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
      repairControlCounters: null,
      repairControlPolicy: policy
    });
    expect(terminalStatus).toContain("repairControlStateKind=stopped");
    expect(terminalStatus).toContain("repairControlStopReason=operator_stopped");
  });
});
