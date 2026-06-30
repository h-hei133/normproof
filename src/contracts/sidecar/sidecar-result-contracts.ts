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

export type SidecarResultArtifactPaths = typeof SIDECAR_RESULT_ARTIFACT_PATHS;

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
  errors: SidecarError[] = []
): SidecarResultFile {
  return {
    contract: output?.contract ?? SIDECAR_CONTRACT,
    verdictStatus: output?.verdict.status ?? null,
    artifactPaths: SIDECAR_RESULT_ARTIFACT_PATHS,
    contextCostTelemetry: output?.contextCostTelemetry ?? null,
    hostClaim: output?.hostClaim ?? null,
    errors
  };
}
