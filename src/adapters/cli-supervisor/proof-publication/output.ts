import type { SupervisorPublicationCommandResult } from "./execution.js";

export function renderSupervisorPublicationResult(
  result: SupervisorPublicationCommandResult
): string {
  return [
    `normproof supervisor ${result.operation === "publish" ? "publish" : "recover publication"}`,
    `operationOutcome=${result.operationOutcome}`,
    `storeStatus=${result.storeStatus}`,
    `storeReason=${result.storeReason ?? "none"}`,
    `inspectionStatus=${result.inspectionStatus}`,
    `mutationRestriction=${result.mutationRestriction}`,
    `recoveryRequired=${result.recoveryRequired}`,
    `durableMutationPerformed=${result.durableMutationPerformed}`,
    `message=${result.message}`,
    `publicationState=${result.session.publicationState}`,
    `publicationCandidateIdentity=${result.session.publicationCandidateIdentity ?? "none"}`,
    `publicationVerdictStatus=${result.session.publicationVerdictStatus ?? "none"}`,
    "note=process success is not proof publication success; current-proof-publication.json remains proof truth"
  ].join("\n");
}
