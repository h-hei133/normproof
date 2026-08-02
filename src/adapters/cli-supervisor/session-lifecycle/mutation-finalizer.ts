import {
  clearDurableStateInvalid,
  markDurableStateInvalid,
  preserveLiveSafetyState,
  recordControlMessage,
  type SupervisorSession
} from "../session.js";
import { refreshDurableProjection } from "./durable-refresh.js";

export type OperationOutcome = "succeeded" | "failed" | "blocked" | "unknown";

export type DurableMutationOutcome =
  | "not_started"
  | "completed"
  | "may_have_occurred"
  | "uncertain";

export type MutationFinalization = {
  session: SupervisorSession;
  messages: string[];
  forwardToAgent: false;
  shouldStopInput: false;
  operationOutcome: OperationOutcome;
  durableMutationOutcome: DurableMutationOutcome;
  sessionProjectionChanged: boolean;
};

function result(input: {
  session: SupervisorSession;
  message: string;
  operationOutcome: OperationOutcome;
  durableMutationOutcome: DurableMutationOutcome;
  sessionProjectionChanged: boolean;
}): MutationFinalization {
  return {
    session: recordControlMessage(input.session, input.message),
    messages: [input.message],
    forwardToAgent: false,
    shouldStopInput: false,
    operationOutcome: input.operationOutcome,
    durableMutationOutcome: input.durableMutationOutcome,
    sessionProjectionChanged: input.sessionProjectionChanged
  };
}

export async function finalizeRunMutation(input: {
  session: SupervisorSession;
  applyLocal: ((session: SupervisorSession) => SupervisorSession) | null;
  operationMessage: string;
  operationOutcome: OperationOutcome;
  durableMutationOutcome?: DurableMutationOutcome;
  durableFailureMessage?: string;
  projectFailureReadiness?: boolean;
  unknownOutcomeInvalidatesDurableState?: boolean;
}): Promise<MutationFinalization> {
  const local = input.applyLocal ? input.applyLocal(input.session) : input.session;
  const durableMutationOutcome = input.durableMutationOutcome ?? "not_started";
  const sessionProjectionChanged = input.applyLocal !== null;
  if (local.runRoot === null) {
    return result({
      session: local,
      message: input.operationMessage,
      operationOutcome: input.operationOutcome,
      durableMutationOutcome,
      sessionProjectionChanged
    });
  }
  const refreshed = await refreshDurableProjection(local, {
    projectFailureReadiness: input.projectFailureReadiness
  });
  if (refreshed.status === "ok") {
    if (input.operationOutcome === "unknown" && input.unknownOutcomeInvalidatesDurableState) {
      const invalid = markDurableStateInvalid(
        preserveLiveSafetyState(input.session, refreshed.session),
        "supervisor_admission_write_unknown"
      );
      return result({
        session: invalid,
        message: [
          input.operationMessage,
          "operationOutcome=unknown",
          "normproof durable state invalid",
          "durableStateInvalidReason=supervisor_admission_write_unknown",
          "mutationsBlocked=true",
          "durableStateValid=false",
          "proofArtifactsWritten=false"
        ].join("\n"),
        operationOutcome: "unknown",
        durableMutationOutcome,
        sessionProjectionChanged
      });
    }
    return result({
      session: clearDurableStateInvalid(refreshed.session),
      message: input.operationMessage,
      operationOutcome: input.operationOutcome,
      durableMutationOutcome,
      sessionProjectionChanged
    });
  }

  const preserved = preserveLiveSafetyState(input.session, local);
  const session = markDurableStateInvalid(
    {
      ...preserved,
      repairControlReadiness: refreshed.repairControlReadiness
    },
    refreshed.reason
  );
  return result({
    session,
    message: [
      input.operationMessage,
      `operationOutcome=${input.operationOutcome}`,
      "normproof durable state invalid",
      `durableStateInvalidReason=${refreshed.reason}`,
      `durableStateInvalidMessage=${input.durableFailureMessage ?? refreshed.message}`,
      "mutationsBlocked=true",
      "durableStateValid=false",
      "proofArtifactsWritten=false",
      "note=durable record validation failed; the current child is restricted to status and exit; no control or ordinary input is forwarded; not child-input quarantine; not proof truth"
    ].join("\n"),
    operationOutcome: input.operationOutcome === "succeeded" ? "failed" : input.operationOutcome,
    durableMutationOutcome,
    sessionProjectionChanged
  });
}
