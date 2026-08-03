import type { ControlInputClass } from "../input-classifier.js";

export type SupervisorOperation =
  | { kind: "status" }
  | { kind: "preview" }
  | { kind: "publish" }
  | { kind: "recover_publication" }
  | { kind: "checkpoint" }
  | { kind: "verify"; commandId: string }
  | { kind: "gate" }
  | { kind: "repair" }
  | { kind: "prepare_handoff"; handoffKind: "task" | "repair" }
  | { kind: "confirm_handoff"; handoffId: string }
  | { kind: "send"; packetType: "task" | "repair" }
  | { kind: "intake_repair"; deliveryId: string; resultFile: string }
  | {
      kind: "intake_repair";
      dispatch: { kind: "operator_handoff"; handoffId: string; confirmationId: string };
      resultFile: string;
    }
  | { kind: "intake_completion"; claimFile: string }
  | { kind: "reconcile_repair"; resultRecordId: string }
  | { kind: "observe_final" }
  | { kind: "admit" }
  | { kind: "start" }
  | { kind: "next" }
  | { kind: "approve" }
  | { kind: "stop" }
  | { kind: "execute" }
  | { kind: "run" }
  | { kind: "exit" };

export type SupervisorOperationKind = SupervisorOperation["kind"];
export type SupervisorOperationClass = "read_only" | "run_mutating" | "session_exit";

export type SupervisorOperationRejection = {
  status: "rejected";
  kind:
    | "empty"
    | "unknown"
    | "verification_id_missing"
    | "delivery_target_invalid"
    | "handoff_kind_invalid"
    | "handoff_id_missing"
    | "handoff_id_invalid"
    | "repair_dispatch_invalid"
    | "repair_control_invalid"
    | "bounded_advancement_invalid";
  commandLine: string;
  operation?: "start" | "next" | "approve" | "stop" | "execute" | "run";
};

export type SupervisorOperationParseResult =
  | { status: "ok"; operation: SupervisorOperation }
  | SupervisorOperationRejection;

type OperationDefinition = {
  kind: SupervisorOperationKind;
  access: SupervisorOperationClass;
  displays: readonly string[];
};

const OPERATION_DEFINITIONS: readonly OperationDefinition[] = [
  { kind: "status", access: "read_only", displays: ["/np status"] },
  { kind: "preview", access: "read_only", displays: ["/np preview"] },
  { kind: "publish", access: "run_mutating", displays: ["/np publish"] },
  { kind: "recover_publication", access: "run_mutating", displays: ["/np recover publication"] },
  { kind: "checkpoint", access: "run_mutating", displays: ["/np checkpoint"] },
  { kind: "verify", access: "run_mutating", displays: ["/np verify <commandId>"] },
  { kind: "gate", access: "run_mutating", displays: ["/np gate"] },
  { kind: "repair", access: "run_mutating", displays: ["/np repair"] },
  { kind: "prepare_handoff", access: "run_mutating", displays: ["/np handoff task", "/np handoff repair"] },
  { kind: "confirm_handoff", access: "run_mutating", displays: ["/np confirm handoff <handoff-id>"] },
  { kind: "send", access: "run_mutating", displays: ["/np send task", "/np send repair"] },
  {
    kind: "intake_repair",
    access: "run_mutating",
    displays: [
      "/np intake repair <deliveryId> <result-file>",
      "/np intake repair handoff <handoff-id> <confirmation-id> <result-file>"
    ]
  },
  {
    kind: "intake_completion",
    access: "run_mutating",
    displays: ["/np intake completion <claim-file>"]
  },
  {
    kind: "reconcile_repair",
    access: "run_mutating",
    displays: ["/np reconcile repair <result-record-id>"]
  },
  { kind: "observe_final", access: "run_mutating", displays: ["/np observe final"] },
  { kind: "admit", access: "run_mutating", displays: ["/np admit"] },
  { kind: "start", access: "run_mutating", displays: ["/np start"] },
  { kind: "next", access: "run_mutating", displays: ["/np next"] },
  { kind: "approve", access: "run_mutating", displays: ["/np approve"] },
  { kind: "stop", access: "run_mutating", displays: ["/np stop"] },
  { kind: "execute", access: "run_mutating", displays: ["/np execute"] },
  { kind: "run", access: "run_mutating", displays: ["/np run"] },
  { kind: "exit", access: "session_exit", displays: ["/np exit"] }
];

const OPERATION_ACCESS = new Map(
  OPERATION_DEFINITIONS.map((definition) => [definition.kind, definition.access] as const)
);

export const SUPPORTED_COMMANDS = OPERATION_DEFINITIONS
  .flatMap((definition) => definition.displays)
  .join(", ");

const HANDOFF_ID_PATTERN = /^handoff_[a-f0-9]{64}$/u;
const CONFIRMATION_ID_PATTERN = /^confirmation_[a-f0-9]{64}$/u;

export function operationClass(operation: SupervisorOperation): SupervisorOperationClass {
  const access = OPERATION_ACCESS.get(operation.kind);
  if (access === undefined) throw new Error(`unsupported Supervisor operation: ${operation.kind}`);
  return access;
}

function rejected(
  control: ControlInputClass,
  kind: SupervisorOperationRejection["kind"],
  operation?: SupervisorOperationRejection["operation"]
): SupervisorOperationRejection {
  return {
    status: "rejected",
    kind,
    commandLine: [control.command, ...control.args].join(" ").trim(),
    ...(operation === undefined ? {} : { operation })
  };
}

function noArguments(control: ControlInputClass, kind: SupervisorOperationKind): SupervisorOperationParseResult {
  if (control.args.length === 1) return { status: "ok", operation: { kind } as SupervisorOperation };
  if (kind === "start" || kind === "next" || kind === "approve" || kind === "stop" || kind === "execute") {
    return rejected(control, "repair_control_invalid", kind);
  }
  if (kind === "run") return rejected(control, "bounded_advancement_invalid", kind);
  return rejected(control, "unknown");
}

export function parseSupervisorOperation(control: ControlInputClass): SupervisorOperationParseResult {
  if (control.command !== "/np") return rejected(control, "unknown");
  const [command, ...args] = control.args;
  if (command === undefined) return rejected(control, "empty");

  switch (command) {
    case "status":
    case "preview":
    case "publish":
    case "checkpoint":
    case "gate":
    case "repair":
    case "start":
    case "next":
    case "approve":
    case "stop":
    case "execute":
    case "run":
    case "exit":
      return noArguments(control, command);
    case "handoff":
      if (args.length !== 1 || (args[0] !== "task" && args[0] !== "repair")) {
        return rejected(control, "handoff_kind_invalid");
      }
      return { status: "ok", operation: { kind: "prepare_handoff", handoffKind: args[0] } };
    case "confirm":
      if (args.length === 0 || args[0] !== "handoff") return rejected(control, "handoff_id_missing");
      if (args.length !== 2) return rejected(control, "handoff_id_missing");
      if (!HANDOFF_ID_PATTERN.test(args[1]!)) return rejected(control, "handoff_id_invalid");
      return { status: "ok", operation: { kind: "confirm_handoff", handoffId: args[1]! } };
    case "verify":
      if (args.length === 0) return rejected(control, "verification_id_missing");
      return args.length === 1
        ? { status: "ok", operation: { kind: "verify", commandId: args[0]! } }
        : rejected(control, "unknown");
    case "send":
      return args.length === 1 && (args[0] === "task" || args[0] === "repair")
        ? { status: "ok", operation: { kind: "send", packetType: args[0] } }
        : rejected(control, "delivery_target_invalid");
    case "intake":
      if (
        args.length === 5
        && args[0] === "repair"
        && args[1] === "handoff"
      ) {
        if (!HANDOFF_ID_PATTERN.test(args[2]!) || !CONFIRMATION_ID_PATTERN.test(args[3]!)) {
          return rejected(control, "repair_dispatch_invalid");
        }
        return {
          status: "ok",
          operation: {
            kind: "intake_repair",
            dispatch: {
              kind: "operator_handoff",
              handoffId: args[2]!,
              confirmationId: args[3]!
            },
            resultFile: args[4]!
          }
        };
      }
      if (args.length === 3 && args[0] === "repair") {
        return {
          status: "ok",
          operation: { kind: "intake_repair", deliveryId: args[1]!, resultFile: args[2]! }
        };
      }
      if (args.length === 2 && args[0] === "completion") {
        return { status: "ok", operation: { kind: "intake_completion", claimFile: args[1]! } };
      }
      return rejected(control, "unknown");
    case "reconcile":
      return args.length === 2 && args[0] === "repair"
        ? { status: "ok", operation: { kind: "reconcile_repair", resultRecordId: args[1]! } }
        : rejected(control, "unknown");
    case "observe":
      return args.length === 1 && args[0] === "final"
        ? { status: "ok", operation: { kind: "observe_final" } }
        : rejected(control, "unknown");
    case "admit":
      return noArguments(control, "admit");
    case "recover":
      return args.length === 1 && args[0] === "publication"
        ? { status: "ok", operation: { kind: "recover_publication" } }
        : rejected(control, "unknown");
    default:
      return rejected(control, "unknown");
  }
}
