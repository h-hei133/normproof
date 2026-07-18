import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  observeFinalCandidate,
  type ObserveFinalCandidateResult
} from "../../../runtime/final-candidate-observation/index.js";
import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import { assertPhysicalPathContained } from "../../../runtime/run-records/record-paths.js";
import type { PathPolicy } from "../../../runtime/checkpoint/index.js";
import type { VerificationAllowlist } from "../../../runtime/verification/index.js";

function failed(reason: string): ObserveFinalCandidateResult {
  return {
    operation: "final_candidate_observation",
    status: "failed",
    reason,
    message: "final candidate observation prerequisites are not available",
    mutationPerformed: false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

export async function executeFinalCandidateObservation(input: {
  runId: string;
  workspaceRoot?: string;
  runRoot?: string;
  manifestPath?: string;
  manifestHash?: string;
  normContext?: Readonly<RunNormContext>;
  profileResourceRoot?: string;
  allowlist?: VerificationAllowlist;
  pathPolicy?: PathPolicy;
}): Promise<ObserveFinalCandidateResult> {
  if (!input.workspaceRoot || !input.runRoot) return failed("workspace_root_missing");
  if (!input.manifestPath || !input.manifestHash) return failed("manifest_binding_missing");
  if (!input.normContext) return failed("run_norm_context_missing");
  if (!input.profileResourceRoot) return failed("profile_resource_root_missing");
  if (!input.allowlist) return failed("verification_not_configured");
  const workspaceRoot = resolve(input.workspaceRoot);
  const manifestPath = resolve(input.manifestPath);
  const confirmCurrentManifest = async (): Promise<boolean> => {
    try {
      await assertPhysicalPathContained(workspaceRoot, manifestPath);
      const text = await readFile(manifestPath, "utf8");
      return createHash("sha256").update(text).digest("hex") === input.manifestHash;
    } catch {
      return false;
    }
  };
  return observeFinalCandidate({
    runId: input.runId,
    workspaceRoot,
    runRoot: input.runRoot,
    manifestHash: input.manifestHash,
    expectedNormContext: input.normContext,
    profileResourceRoot: input.profileResourceRoot,
    allowlist: input.allowlist,
    pathPolicy: input.pathPolicy ?? { allowedPathPatterns: [], forbiddenPathPatterns: [] },
    confirmCurrentManifest
  });
}
