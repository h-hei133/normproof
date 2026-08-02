import type { PathPolicy } from "../../runtime/checkpoint/index.js";
import type { DeliveryOwnershipState } from "../../runtime/agent-delivery/index.js";
import type { RepairControlPolicy } from "../../runtime/repair-control/index.js";
import type { RunNormContext } from "../../runtime/run-norm-context/index.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import { handleControlCommand, handleControlRejection } from "./command-handler.js";
import {
  executeControlAction,
  type ControlActionOptions,
  type ControlActionResult,
  type VerificationConfig
} from "./control-actions.js";
import { classifyInputLine, type ControlInputClass } from "./input-classifier.js";
import { operationClass, parseSupervisorOperation, type SupervisorOperation } from "./command/command-model.js";
import {
  confirmChildBoundOwnership,
  confirmSessionOwnership
} from "./session-lifecycle/live-ownership.js";
import { isProcessDefinitelyAbsent } from "./session-lifecycle/lease.js";
import type { AgentSession } from "./session-lifecycle/agent-session/session.js";
import type { AgentSessionSettlementHooks } from "./proof-publication/execution.js";
import {
  recordControlMessage,
  markDurableStateInvalid,
  type SupervisorSession
} from "./session.js";
import { renderControlError, renderDurableMutationsBlocked } from "./control-output.js";

export type ControlExecutionOptions = Omit<
  ControlActionOptions,
  "childStdin" | "childSettlementSignal" | "childInputAvailable" | "agentSessionSettlement"
> & {
  agentSessionSettlement?: AgentSessionSettlementHooks;
  allowMissingOwnershipForTests?: boolean;
};

export type ControlExecutionRuntime = {
  session: SupervisorSession;
  agentSession: AgentSession | null;
  isInputClosed: () => boolean;
  isSettled: () => boolean;
  childInputFailed: () => boolean;
  childSettlementSignal: AbortSignal;
  runMutation: <T>(work: () => Promise<T>) => Promise<T>;
  options: ControlExecutionOptions;
};

export type ControlExecutionRequest =
  | { kind: "line"; line: string }
  | { kind: "command"; command: string; args: string[] };

type ControlExecutionControlResult = {
  kind: "control";
  session: SupervisorSession;
  messages: string[];
  status:
    | "completed"
    | "rejected"
    | "blocked"
    | "ownership_unconfirmed"
    | "handoff_required"
    | "execution_failed"
    | "execution_uncertain";
  mutation: "not_started" | "completed" | "may_have_occurred" | "uncertain";
  operation: SupervisorOperation["kind"] | null;
  shouldStopInput: boolean;
  actionResult?: ControlActionResult;
};

export type ControlExecutionResult =
  | { kind: "agent"; session: SupervisorSession; text: string; messages: string[]; forward: boolean }
  | ControlExecutionControlResult;

function controlResult(input: {
  session: SupervisorSession;
  messages: string[];
  status: ControlExecutionControlResult["status"];
  mutation: ControlExecutionControlResult["mutation"];
  operation?: SupervisorOperation["kind"] | null;
  shouldStopInput?: boolean;
  actionResult?: ControlActionResult;
}): ControlExecutionControlResult {
  return {
    kind: "control",
    session: input.session,
    messages: input.messages,
    status: input.status,
    mutation: input.mutation,
    operation: input.operation ?? null,
    shouldStopInput: input.shouldStopInput ?? false,
    ...(input.actionResult === undefined ? {} : { actionResult: input.actionResult })
  };
}

function classifyRequest(request: ControlExecutionRequest):
  | { kind: "agent"; text: string }
  | ControlInputClass {
  if (request.kind === "command") {
    return {
      kind: "control",
      command: request.command,
      args: [...request.args],
      raw: [request.command, ...request.args].join(" ")
    };
  }
  return classifyInputLine(request.line);
}

function actionHasStatus(action: ControlActionResult, status: string): boolean {
  if (!("result" in action) || action.result === undefined || typeof action.result !== "object" || action.result === null) {
    return false;
  }
  return "status" in action.result && action.result.status === status;
}

function actionIsUncertain(action: ControlActionResult): boolean {
  if (action.operation !== "send" || !("result" in action) || action.result === undefined) return false;
  if (action.result.status === "ok") return false;
  return action.result.reason === "write_outcome_unknown"
    || action.result.delivery?.deliveryStatus === "unknown";
}

function publicationResult(
  action: ControlActionResult
): Extract<ControlActionResult, { operation: "publish" | "recover_publication" }>['result'] | null {
  if (action.operation !== "publish" && action.operation !== "recover_publication") return null;
  return action.result;
}

function actionMutation(
  action: ControlActionResult,
  access: "read_only" | "run_mutating" | "session_exit"
): ControlExecutionControlResult["mutation"] {
  if (access !== "run_mutating") return "not_started";
  if (actionIsUncertain(action)) return "may_have_occurred";
  const publication = publicationResult(action);
  if (publication !== null) {
    if (publication.operationOutcome === "restricted") {
      return publication.durableMutationPerformed ? "may_have_occurred" : "not_started";
    }
    return publication.durableMutationPerformed ? "completed" : "not_started";
  }
  return "completed";
}

function actionStatus(action: ControlActionResult): ControlExecutionControlResult["status"] {
  if (actionIsUncertain(action)) return "execution_uncertain";
  const publication = publicationResult(action);
  if (publication !== null) {
    if (publication.operationOutcome === "blocked") return "blocked";
    if (publication.operationOutcome === "failed") return "execution_failed";
    if (publication.operationOutcome === "restricted") return "execution_uncertain";
    return "completed";
  }
  if (actionHasStatus(action, "blocked")) return "blocked";
  if (actionHasStatus(action, "failed")) return "execution_failed";
  return "completed";
}

function actionOptions(
  runtime: ControlExecutionRuntime,
  agentSession: AgentSession | null
): ControlActionOptions {
  const options = runtime.options;
  return {
    ...options,
    childStdin: agentSession?.input ?? null,
    childSettlementSignal: runtime.childSettlementSignal,
    childInputAvailable: Boolean(
      agentSession
      && !runtime.isInputClosed()
      && !runtime.isSettled()
      && !runtime.childInputFailed()
      && !runtime.session.childInputQuarantined
      && agentSession.inputAvailable()
    ),
    agentSessionSettlement: options.agentSessionSettlement
  };
}

async function executeControl(
  input: { control: ControlInputClass; runtime: ControlExecutionRuntime }
): Promise<ControlExecutionControlResult> {
  const { control, runtime } = input;
  const session = runtime.session;
  const parsed = parseSupervisorOperation(control);
  if (parsed.status === "rejected") {
    const rejection = handleControlRejection(session, parsed);
    return controlResult({
      session: rejection.session,
      messages: rejection.messages,
      status: "rejected",
      mutation: "not_started"
    });
  }

  const access = operationClass(parsed.operation);
  const isStatus = access === "read_only";
  const isExit = access === "session_exit";
  const isRecoverPublication = parsed.operation.kind === "recover_publication";
  const operation = parsed.operation.kind;
  const restricted = (message: string): ControlExecutionControlResult => {
    const next = recordControlMessage(session, message);
    return controlResult({
      session: next,
      messages: [message],
      status: "blocked",
      mutation: "not_started",
      operation
    });
  };

  if (runtime.isInputClosed() || runtime.isSettled()) {
    return restricted("error: Supervisor session is no longer accepting control requests; not proof truth");
  }
  if (session.publicationState === "valid" && !isStatus && !isExit && !isRecoverPublication) {
    return restricted("error: run is proof-published; only /np status, /np recover publication, and /np exit remain; not proof mutation authority");
  }
  if (session.publicationRecoveryRequired && !isStatus && !isExit && !isRecoverPublication) {
    return restricted("error: publication recovery required; only /np status, /np recover publication, and /np exit remain; not proof truth");
  }
  if (session.mutationsBlocked && !isStatus && !isExit && !isRecoverPublication) {
    return restricted(renderDurableMutationsBlocked(session));
  }
  if (session.childInputQuarantined && !isStatus && !isExit) {
    return restricted(renderControlError("child_input_quarantined"));
  }
  if (
    parsed.operation.kind === "send"
    && runtime.agentSession?.transport.inputOwnership === "terminal_bytes"
  ) {
    const message = "normproof operator handoff required: terminal child-input delivery is unavailable; not proof truth";
    const next = recordControlMessage(session, message);
    return controlResult({
      session: next,
      messages: [message],
      status: "handoff_required",
      mutation: "not_started",
      operation
    });
  }

  const execute = async (): Promise<ControlExecutionControlResult> => {
    if (access === "run_mutating") {
      const childId = runtime.options.deliveryOwnership?.childProcessId;
      const childLive = childId !== undefined && !isProcessDefinitelyAbsent(childId);
      const useSessionOwnership = isRecoverPublication || (parsed.operation.kind === "publish" && !childLive);
      const ownership = useSessionOwnership
        ? await confirmSessionOwnership({
            runRoot: session.runRoot ?? runtime.options.runRoot ?? null,
            ownership: runtime.options.deliveryOwnership ?? undefined,
            allowMissingOwnershipForTests: runtime.options.allowMissingOwnershipForTests
          })
        : await confirmChildBoundOwnership({
            runRoot: session.runRoot ?? runtime.options.runRoot ?? null,
            ownership: runtime.options.deliveryOwnership ?? undefined,
            allowMissingOwnershipForTests: runtime.options.allowMissingOwnershipForTests
          });
      if (ownership.status === "failed") {
        const message = [
          "normproof control failed",
          `reason=${ownership.failure.reason}`,
          `message=${ownership.failure.message}`,
          "note=ownership failure occurs before process-record mutation; not proof truth"
        ].join("\n");
        const next = recordControlMessage(session, message);
        return controlResult({
          session: next,
          messages: [message],
          status: "ownership_unconfirmed",
          mutation: "not_started",
          operation
        });
      }
    }

    try {
      const actionResult = await executeControlAction(
        session,
        parsed.operation,
        actionOptions(runtime, runtime.agentSession)
      );
      const handled = await handleControlCommand(session, actionResult);
      return controlResult({
        session: handled.session,
        messages: handled.messages,
        status: actionStatus(actionResult),
        mutation: actionMutation(actionResult, access),
        operation,
        shouldStopInput: handled.shouldStopInput,
        actionResult
      });
    } catch {
      return controlResult({
        session: markDurableStateInvalid(session, "local control execution failed"),
        messages: ["normproof control execution failed; not proof truth"],
        status: "execution_failed",
        mutation: access === "run_mutating" ? "uncertain" : "not_started",
        operation
      });
    }
  };

  return access === "run_mutating" ? runtime.runMutation(execute) : execute();
}

export async function executeSupervisorControl(input: {
  request: ControlExecutionRequest;
  runtime: ControlExecutionRuntime;
}): Promise<ControlExecutionResult> {
  const classified = classifyRequest(input.request);
  if (classified.kind === "agent") {
    if (input.runtime.session.mutationsBlocked) {
      const message = renderDurableMutationsBlocked(input.runtime.session);
      return {
        kind: "agent",
        session: recordControlMessage(input.runtime.session, message),
        text: classified.text,
        messages: [message],
        forward: false
      };
    }
    return {
      kind: "agent",
      session: input.runtime.session,
      text: classified.text,
      messages: [],
      forward: true
    };
  }
  return executeControl({ control: classified, runtime: input.runtime });
}
