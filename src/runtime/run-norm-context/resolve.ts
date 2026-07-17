import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { compileNormProfile } from "../../engine/proof/norm-engine.js";
import {
  DEFAULT_NORM_PROFILE_ID,
  loadNormProfile,
  parseNormProfile
} from "../../manifest/norm-profile.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import { deriveVerificationCommandMappings } from "../agent-task/index.js";
import { fingerprintRunNormValue, freezeRunNormContext, type RunNormContext } from "./model.js";

export async function resolveRunNormContext(input: {
  rootDir?: string;
  manifest: TaskManifest;
  manifestHash: string;
}): Promise<Readonly<RunNormContext>> {
  const rootDir = input.rootDir ?? process.cwd();
  const profileId = input.manifest.normProfile ?? DEFAULT_NORM_PROFILE_ID;
  const sourcePath = join(rootDir, "norm-packs", profileId, "profile.json");
  const sourceBefore = await readFile(sourcePath, "utf8");
  const profile = await loadNormProfile(profileId, { rootDir });
  const sourceAfter = await readFile(sourcePath, "utf8");
  if (sourceBefore !== sourceAfter) {
    throw new Error("norm profile source changed during resolution");
  }
  if (JSON.stringify(parseNormProfile(sourceAfter, sourcePath)) !== JSON.stringify(profile)) {
    throw new Error("norm profile source does not match the loaded profile");
  }

  const compiledObligations = compileNormProfile(profile, input.manifest);
  const commandMappings = deriveVerificationCommandMappings(
    input.manifest.verification.commands
  );
  const commandIds = commandMappings.map(({ commandId }) => commandId);
  const requiredEvidenceIds = [...new Set(
    compiledObligations.obligations.flatMap(({ requiredEvidence }) => requiredEvidence)
  )].sort();
  const finalVerificationEvidenceIds = input.manifest.verification.required
    ? [...commandIds]
    : [];
  const profileBinding = {
    id: profile.id,
    version: profile.version,
    sourceFingerprint: fingerprintRunNormValue(sourceAfter)
  };
  const compiledObligationsFingerprint = fingerprintRunNormValue(compiledObligations);
  const requiredEvidenceSetFingerprint = fingerprintRunNormValue(requiredEvidenceIds);
  const verificationPlan = {
    required: input.manifest.verification.required,
    commandIds: [...commandIds],
    commandMappings: commandMappings.map((mapping) => ({
      commandId: mapping.commandId,
      argv: [...mapping.argv]
    }))
  };
  const verificationPlanFingerprint = fingerprintRunNormValue(verificationPlan);
  const normContextIdentity = fingerprintRunNormValue({
    runId: input.manifest.taskId,
    profile: profileBinding,
    compiledObligationsFingerprint,
    requiredEvidenceSetFingerprint,
    verificationPlanFingerprint
  });

  return freezeRunNormContext({
    runId: input.manifest.taskId,
    manifestHash: input.manifestHash,
    profile: profileBinding,
    compiledObligations,
    compiledObligationsFingerprint,
    requiredEvidenceIds,
    finalVerificationEvidenceIds,
    requiredEvidenceSetFingerprint,
    verificationPlan,
    verificationPlanFingerprint,
    normContextIdentity,
    proofEvidence: false,
    proofTruth: false
  });
}

export async function confirmRunNormContextSource(input: {
  rootDir?: string;
  context: Readonly<RunNormContext>;
}): Promise<
  | { status: "ok" }
  | { status: "failed"; reason: "norm_profile_source_changed"; message: string }
> {
  const sourcePath = join(
    input.rootDir ?? process.cwd(),
    "norm-packs",
    input.context.profile.id,
    "profile.json"
  );
  try {
    const source = await readFile(sourcePath, "utf8");
    return fingerprintRunNormValue(source) === input.context.profile.sourceFingerprint
      ? { status: "ok" }
      : {
          status: "failed",
          reason: "norm_profile_source_changed",
          message: "norm profile source bytes changed after context resolution"
        };
  } catch {
    return {
      status: "failed",
      reason: "norm_profile_source_changed",
      message: "norm profile source bytes cannot be confirmed"
    };
  }
}
