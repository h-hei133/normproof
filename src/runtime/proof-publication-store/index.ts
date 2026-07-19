/**
 * Production proof-publication facade.
 * Does not export raw writers, injectable store entry, unanchored inspection bypass,
 * or unsealed caller-built proof inputs.
 */
export {
  inspectPublicationLifecycleState,
  type CurrentProofPublication,
  type PublicationLifecycleState
} from "./inspection.js";
export {
  publishSealedProofPublication,
  sealCapturedPublicationInputs,
  type CapturedPublicationInputs,
  type FinalPublicationAuthorization
} from "./production.js";
export {
  CURRENT_PROOF_PUBLICATION_PATH,
  PROOF_PUBLICATION_ROOT,
  PROOF_PUBLICATION_PENDING,
  PROOF_PUBLICATION_COMMITTED,
  PROOF_PUBLICATION_MUTATION,
  proofPublicationPaths
} from "./paths.js";
export {
  detectProofPublicationPlatformCapability,
  type ProofPublicationPlatformCapability
} from "./platform.js";

import {
  inspectProofPublication as inspectProofPublicationAnchored
} from "./inspection.js";
import type { CurrentProofPublication } from "./inspection.js";
import type { ProofPublicationInspection } from "../../contracts/proof-publication-store/index.js";

/** Public inspector always anchors the run root; unanchored bypass is not exposed. */
export async function inspectProofPublication(input: {
  runRoot: string;
  runId: string;
}): Promise<ProofPublicationInspection<CurrentProofPublication>> {
  return inspectProofPublicationAnchored(input);
}
