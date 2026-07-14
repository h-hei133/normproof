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
      "repairControlPolicy=none"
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
      `repairControlPolicy=${JSON.stringify(policy)}`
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
      `repairControlPolicy=${JSON.stringify(policy)}`
    ]);
  });
});
