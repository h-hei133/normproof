import type { SupervisorPublicationCommandResult } from "./execution.js";
import { resolvePublicationOperatorGuidance } from "./operator-guidance.js";

export function renderSupervisorPublicationResult(
  result: SupervisorPublicationCommandResult
): string {
  const guidance = resolvePublicationOperatorGuidance(result);
  return [
    `normproof supervisor ${result.operation === "publish" ? "publish" : "recover publication"}`,
    `operationOutcome=${result.operationOutcome}`,
    `storeStatus=${result.storeStatus}`,
    `storeReason=${result.storeReason ?? "none"}`,
    `inspectionStatus=${result.inspectionStatus}`,
    `mutationRestriction=${result.mutationRestriction}`,
    `recoveryRequired=${result.recoveryRequired}`,
    `durableMutationPerformed=${result.durableMutationPerformed}`,
    `operatorCondition=${guidance.condition}`,
    `proofAuthorityExists=${guidance.proofAuthorityExists}`,
    `mutationsBlocked=${guidance.mutationsBlocked}`,
    `durableMutationMayHaveOccurred=${guidance.durableMutationMayHaveOccurred}`,
    `allowedPublicationCommand=${guidance.allowedPublicationCommand}`,
    `operatorAction=${guidance.operatorAction}`,
    `retrySafety=${guidance.retrySafety}`,
    `manualIntervention=${guidance.manualIntervention}`,
    `message=${result.message}`,
    `publicationState=${result.session.publicationState}`,
    `publicationCandidateIdentity=${result.session.publicationCandidateIdentity ?? "none"}`,
    `publicationVerdictStatus=${result.session.publicationVerdictStatus ?? "none"}`,
    "note=process success, command success, durable mutation, and proof publication authority are independent; current-proof-publication.json remains proof truth"
  ].join("\n");
}
