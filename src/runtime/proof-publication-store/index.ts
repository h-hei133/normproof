/**
 * Production proof-publication facade.
 * Does not export writers, injectable store entry, unanchored inspection, seal builders,
 * or any function that creates current-proof-publication.json.
 * Application publication is owned by the Supervisor proof-publication adapter.
 */
export {
  inspectPublicationLifecycleState,
  type CurrentProofPublication,
  type PublicationLifecycleState
} from "./inspection.js";
export {
  CURRENT_PROOF_PUBLICATION_PATH,
  PROOF_PUBLICATION_ROOT,
  PROOF_PUBLICATION_PENDING,
  PROOF_PUBLICATION_COMMITTED,
  PROOF_PUBLICATION_MUTATION,
  COMMIT_DURABILITY_UNCERTAINTY,
  COMMIT_DURABILITY_SETTLEMENT,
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
