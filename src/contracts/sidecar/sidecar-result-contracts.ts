import {
  SIDECAR_ARTIFACT_PATHS,
  SIDECAR_CONTRACT,
  type ContextCostTelemetry,
  type SidecarCheckOutput,
  type SidecarContract,
  type SidecarError
} from "./sidecar-contracts.js";
import type { VerdictStatus } from "../base/types.js";

export const SIDECAR_RESULT_ARTIFACT_PATH = "sidecar-result.json";

export const SIDECAR_RESULT_ARTIFACT_PATHS = {
  ...SIDECAR_ARTIFACT_PATHS,
  sidecarResult: SIDECAR_RESULT_ARTIFACT_PATH
} as const;

/** Successful runs declare core paths and requested audit paths; failed invocations declare only
 * their result file, or no paths if even that write could not be confirmed. */
export type SidecarResultArtifactPaths = Partial<typeof SIDECAR_RESULT_ARTIFACT_PATHS>;

export type SidecarResultFile = {
  contract: SidecarContract;
  verdictStatus: VerdictStatus | null;
  artifactPaths: SidecarResultArtifactPaths;
  contextCostTelemetry: ContextCostTelemetry | null;
  hostClaim: SidecarCheckOutput["hostClaim"] | null;
  errors: SidecarError[];
};

export function buildSidecarResultFile(
  output: SidecarCheckOutput | null,
  errors: SidecarError[] = [],
  options: { includeAuditArtifacts?: boolean } = {}
): SidecarResultFile {
  const { contextBundle, normReviewResult, feedbackToNormProposal, ...corePaths } = SIDECAR_RESULT_ARTIFACT_PATHS;
  return {
    contract: output?.contract ?? SIDECAR_CONTRACT,
    verdictStatus: output?.verdict.status ?? null,
    artifactPaths: output === null ? { sidecarResult: SIDECAR_RESULT_ARTIFACT_PATH }
      : options.includeAuditArtifacts === true
      ? { ...corePaths, contextBundle, normReviewResult, feedbackToNormProposal }
      : corePaths,
    contextCostTelemetry: output?.contextCostTelemetry ?? null,
    hostClaim: output?.hostClaim ?? null,
    errors
  };
}
