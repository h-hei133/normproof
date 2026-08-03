import { describe, expect, it } from "vitest";
import {
  SUPPORTED_COMMANDS,
  operationClass,
  parseSupervisorOperation
} from "../../../src/adapters/cli-supervisor/command/command-model.js";
import type { ControlInputClass } from "../../../src/adapters/cli-supervisor/input-classifier.js";

function control(...args: string[]): ControlInputClass {
  return {
    kind: "control",
    command: "/np",
    args,
    raw: ["/np", ...args].join(" ")
  };
}

describe("supervisor command model", () => {
  it("parses every supported command into one typed operation", () => {
    const cases = [
      [control("status"), { kind: "status" }],
      [control("preview"), { kind: "preview" }],
      [control("checkpoint"), { kind: "checkpoint" }],
      [control("verify", "typecheck"), { kind: "verify", commandId: "typecheck" }],
      [control("gate"), { kind: "gate" }],
      [control("repair"), { kind: "repair" }],
      [control("handoff", "task"), { kind: "prepare_handoff", handoffKind: "task" }],
      [control("handoff", "repair"), { kind: "prepare_handoff", handoffKind: "repair" }],
      [control("confirm", "handoff", `handoff_${"a".repeat(64)}`), {
        kind: "confirm_handoff",
        handoffId: `handoff_${"a".repeat(64)}`
      }],
      [control("send", "task"), { kind: "send", packetType: "task" }],
      [control("send", "repair"), { kind: "send", packetType: "repair" }],
      [
        control("intake", "repair", "delivery_1", "repair-result.json"),
        { kind: "intake_repair", deliveryId: "delivery_1", resultFile: "repair-result.json" }
      ],
      [
        control("intake", "repair", "handoff", `handoff_${"a".repeat(64)}`, `confirmation_${"b".repeat(64)}`, "repair-result.json"),
        {
          kind: "intake_repair",
          dispatch: {
            kind: "operator_handoff",
            handoffId: `handoff_${"a".repeat(64)}`,
            confirmationId: `confirmation_${"b".repeat(64)}`
          },
          resultFile: "repair-result.json"
        }
      ],
      [
        control("intake", "completion", "completion-claim.json"),
        { kind: "intake_completion", claimFile: "completion-claim.json" }
      ],
      [
        control("reconcile", "repair", "result_1"),
        { kind: "reconcile_repair", resultRecordId: "result_1" }
      ],
      [control("observe", "final"), { kind: "observe_final" }],
      [control("admit"), { kind: "admit" }],
      [control("start"), { kind: "start" }],
      [control("next"), { kind: "next" }],
      [control("approve"), { kind: "approve" }],
      [control("stop"), { kind: "stop" }],
      [control("execute"), { kind: "execute" }],
      [control("run"), { kind: "run" }],
      [control("exit"), { kind: "exit" }]
    ] as const;

    for (const [input, operation] of cases) {
      expect(parseSupervisorOperation(input)).toEqual({ status: "ok", operation });
    }
  });

  it("derives access classification from operation identity", () => {
    const status = parseSupervisorOperation(control("status"));
    const preview = parseSupervisorOperation(control("preview"));
    const exit = parseSupervisorOperation(control("exit"));
    expect(status.status).toBe("ok");
    expect(preview.status).toBe("ok");
    expect(exit.status).toBe("ok");
    if (status.status !== "ok" || preview.status !== "ok" || exit.status !== "ok") return;
    expect(operationClass(status.operation)).toBe("read_only");
    expect(operationClass(preview.operation)).toBe("read_only");
    expect(operationClass(exit.operation)).toBe("session_exit");

    for (const args of [
      ["checkpoint"],
      ["verify", "typecheck"],
      ["gate"],
      ["repair"],
      ["handoff", "task"],
      ["handoff", "repair"],
      ["send", "task"],
      ["send", "repair"],
      ["intake", "repair", "delivery_1", "repair-result.json"],
      ["intake", "repair", "handoff", `handoff_${"a".repeat(64)}`, `confirmation_${"b".repeat(64)}`, "repair-result.json"],
      ["intake", "completion", "completion-claim.json"],
      ["reconcile", "repair", "result_1"],
      ["observe", "final"],
      ["admit"],
      ["start"],
      ["next"],
      ["approve"],
      ["stop"],
      ["execute"],
      ["run"]
    ]) {
      const parsed = parseSupervisorOperation(control(...args));
      expect(parsed.status).toBe("ok");
      if (parsed.status === "ok") expect(operationClass(parsed.operation)).toBe("run_mutating");
    }
    const confirmation = parseSupervisorOperation(
      control("confirm", "handoff", `handoff_${"a".repeat(64)}`)
    );
    expect(confirmation.status).toBe("ok");
    if (confirmation.status === "ok") expect(operationClass(confirmation.operation)).toBe("run_mutating");
  });

  it("derives the supported command text from the command model", () => {
    expect(SUPPORTED_COMMANDS).toBe(
      "/np status, /np preview, /np publish, /np recover publication, /np checkpoint, /np verify <commandId>, /np gate, /np repair, /np handoff task, /np handoff repair, /np confirm handoff <handoff-id>, /np send task, /np send repair, /np intake repair <deliveryId> <result-file>, /np intake repair handoff <handoff-id> <confirmation-id> <result-file>, /np intake completion <claim-file>, /np reconcile repair <result-record-id>, /np observe final, /np admit, /np start, /np next, /np approve, /np stop, /np execute, /np run, /np exit"
    );
  });

  it("rejects malformed and unknown commands during parsing", () => {
    for (const input of [
      control(),
      control("status", "extra"),
      control("preview", "extra"),
      control("checkpoint", "extra"),
      control("verify"),
      control("verify", "typecheck", "extra"),
      control("gate", "extra"),
      control("repair", "extra"),
      control("handoff"),
      control("handoff", "task", "extra"),
      control("handoff", "unknown"),
      control("confirm"),
      control("confirm", "handoff"),
      control("confirm", "handoff", "not-a-handoff"),
      control("confirm", "handoff", `handoff_${"a".repeat(64)}`, "extra"),
      control("send"),
      control("send", "unknown"),
      control("send", "task", "extra"),
      control("intake", "repair", "delivery_1"),
      control("intake", "repair", "handoff", "not-a-handoff", "not-a-confirmation", "repair-result.json"),
      control("intake", "completion"),
      control("reconcile", "repair"),
      control("observe"),
      control("observe", "candidate"),
      control("observe", "final", "extra"),
      control("admit", "extra"),
      control("start", "extra"),
      control("next", "extra"),
      control("approve", "extra"),
      control("stop", "extra"),
      control("execute", "extra"),
      control("run", "extra"),
      control("exit", "extra"),
      control("unknown")
    ]) {
      expect(parseSupervisorOperation(input).status).toBe("rejected");
    }
  });
});
