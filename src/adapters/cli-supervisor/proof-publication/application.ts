/**
 * Controlled application publication path.
 * Only this module seals captured inputs and invokes durable publication.
 */
import type { ProofPublicationStoreResult } from "../../../contracts/proof-publication-store/index.js";
import {
  publishSealedProofPublication,
  sealCapturedPublicationInputs,
  type FinalPublicationAuthorization
} from "../../../runtime/proof-publication-store/production.js";
import type { CapturedPublicationFields } from "./sealed-inputs.js";

export async function runApplicationProofPublication(input: {
  runRoot: string;
  fields: CapturedPublicationFields;
  confirmBeforeCommit: FinalPublicationAuthorization;
}): Promise<ProofPublicationStoreResult> {
  const captured = sealCapturedPublicationInputs({
    ...input.fields,
    confirmBeforeCommit: input.confirmBeforeCommit
  });
  return publishSealedProofPublication({
    runRoot: input.runRoot,
    captured
  });
}
