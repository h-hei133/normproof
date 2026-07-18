import { compileNormProfile } from "../../engine/proof/norm-engine.js";
import {
  confirmNormProfileSource,
  DEFAULT_NORM_PROFILE_ID,
  loadNormProfileSource
} from "../../manifest/norm-profile.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import { deriveVerificationCommandMappings } from "../agent-task/index.js";
import { fingerprintRunNormValue, freezeRunNormContext, type RunNormContext } from "./model.js";

export async function resolveRunNormContext(input: {
  rootDir?: string;
  manifest: TaskManifest;
  manifestHash: string;
}): Promise<Readonly<RunNormContext>> {
  const profileId = input.manifest.normProfile ?? DEFAULT_NORM_PROFILE_ID;
  const loadedProfile = await loadNormProfileSource(profileId, {
    ...(input.rootDir !== undefined ? { rootDir: input.rootDir } : {})
  });
  const profile = loadedProfile.profile;

  const compiledObligations = compileNormProfile(profile, input.manifest);
  const commandMappings = deriveVerificationCommandMappings(
    input.manifest.verification.commands
  );
  const commandIds = commandMappings.map(({ commandId }) => commandId);
  const requiredFinalCommandIds = input.manifest.verification.required
    ? [...commandIds]
    : [];
  if (input.manifest.verification.required && requiredFinalCommandIds.length === 0) {
    throw new Error("required verification needs at least one required final command");
  }
  const requiredEvidenceIds = [...new Set(
    compiledObligations.obligations.flatMap(({ requiredEvidence }) => requiredEvidence)
  )].sort();
  const profileBinding = {
    id: profile.id,
    version: profile.version,
    sourceSelector: loadedProfile.sourceSelector,
    sourceFingerprint: loadedProfile.sourceFingerprint,
    sourceIdentity: loadedProfile.sourceIdentity
  };
  const compiledObligationsFingerprint = fingerprintRunNormValue(compiledObligations);
  const requiredEvidenceSetFingerprint = fingerprintRunNormValue(requiredEvidenceIds);
  const verificationPlan = {
    required: input.manifest.verification.required,
    commandIds: [...commandIds],
    requiredFinalCommandIds,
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
  return await confirmNormProfileSource({
    rootDir: input.rootDir,
    sourceSelector: input.context.profile.sourceSelector,
    profileId: input.context.profile.id,
    sourceFingerprint: input.context.profile.sourceFingerprint,
    sourceIdentity: input.context.profile.sourceIdentity
  })
    ? { status: "ok" }
    : {
        status: "failed",
        reason: "norm_profile_source_changed",
        message: "norm profile source identity or bytes changed after context resolution"
      };
}
