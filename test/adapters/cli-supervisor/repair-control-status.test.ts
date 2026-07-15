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
});
