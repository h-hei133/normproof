import type { EvidenceContentReader } from "../../../contracts/base/types.js";
import type { ProofPreviewProjection } from "../../../core/proof-preview/index.js";
import { createRestrictedProofEvidenceReader } from "../proof-evaluation/evidence-reader.js";

export function createProofPreviewEvidenceReader(input: {
  runRoot: string;
  projection: ProofPreviewProjection;
  beforeFileOpen?: (path: string) => Promise<void>;
  beforeOpenedPathStat?: () => Promise<void>;
}): EvidenceContentReader {
  return createRestrictedProofEvidenceReader(input);
}
