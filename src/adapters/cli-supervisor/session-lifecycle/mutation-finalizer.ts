import {
  clearDurableStateInvalid,
  markDurableStateInvalid,
  preserveLiveSafetyState,
  recordControlMessage,
  type SupervisorSession
} from "../session.js";
import { refreshDurableProjection } from "./durable-refresh.js";

export type OperationOutcome = "succeeded" | "failed" | "blocked" | "unknown";

export type MutationFinalization = {
  session: SupervisorSession;
  messages: string[];
  forwardToAgent: false;
  shouldStopInput: false;
};

function result(session: SupervisorSession, message: string): MutationFinalization {
  return {
    session: recordControlMessage(session, message),
    messages: [message],
    forwardToAgent: false,
    shouldStopInput: false
  };
}

export async function finalizeRunMutation(input: {
  session: SupervisorSession;
  applyLocal: ((session: SupervisorSession) => SupervisorSession) | null;
  operationMessage: string;
  operationOutcome: OperationOutcome;
  durableFailureMessage?: string;
  projectFailureReadiness?: boolean;
  unknownOutcomeInvalidatesDurableState?: boolean;
}): Promise<MutationFinalization> {
  const local = input.applyLocal ? input.applyLocal(input.session) : input.session;
  if (local.runRoot === null) return result(local, input.operationMessage);
  const refreshed = await refreshDurableProjection(local, {
    projectFailureReadiness: input.projectFailureReadiness
  });
  if (refreshed.status === "ok") {
    if (input.operationOutcome === "unknown" && input.unknownOutcomeInvalidatesDurableState) {
      const invalid = markDurableStateInvalid(
        preserveLiveSafetyState(input.session, refreshed.session),
        "supervisor_admission_write_unknown"
      );
      return result(
        invalid,
        [
          input.operationMessage,
          "operationOutcome=unknown",
          "normproof durable state invalid",
          "durableStateInvalidReason=supervisor_admission_write_unknown",
          "mutationsBlocked=true",
          "durableStateValid=false",
          "proofArtifactsWritten=false"
        ].join("\n")
      );
    }
    return result(clearDurableStateInvalid(refreshed.session), input.operationMessage);
  }

  const preserved = preserveLiveSafetyState(input.session, local);
  const session = markDurableStateInvalid(
    {
      ...preserved,
      repairControlReadiness: refreshed.repairControlReadiness
    },
    refreshed.reason
  );
  return result(
    session,
    [
      input.operationMessage,
      `operationOutcome=${input.operationOutcome}`,
      "normproof durable state invalid",
      `durableStateInvalidReason=${refreshed.reason}`,
      `durableStateInvalidMessage=${input.durableFailureMessage ?? refreshed.message}`,
      "mutationsBlocked=true",
      "durableStateValid=false",
      "proofArtifactsWritten=false",
      "note=durable record validation failed; the current child is restricted to status and exit; no control or ordinary input is forwarded; not child-input quarantine; not proof truth"
    ].join("\n")
  );
}
