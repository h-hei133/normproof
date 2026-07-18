import type { RunNormContext } from "../../../../runtime/run-norm-context/model.js";

export type ActiveRunBinding = Readonly<{
  runId: string;
  manifestHash: string;
  normContextIdentity: string;
  profileSelector: string;
  profileSourceFingerprint: string;
  profileSourceIdentity: string;
  allowedCommandIds: readonly string[];
  requiredFinalCommandIds: readonly string[];
}>;

export function createActiveRunBinding(input: {
  runId: string;
  manifestHash: string;
  normContext: Readonly<RunNormContext>;
}): ActiveRunBinding {
  if (
    input.runId !== input.normContext.runId
    || input.manifestHash !== input.normContext.manifestHash
  ) {
    throw new Error("active run binding does not match the validated norm context");
  }
  return Object.freeze({
    runId: input.runId,
    manifestHash: input.manifestHash,
    normContextIdentity: input.normContext.normContextIdentity,
    profileSelector: input.normContext.profile.sourceSelector,
    profileSourceFingerprint: input.normContext.profile.sourceFingerprint,
    profileSourceIdentity: input.normContext.profile.sourceIdentity,
    allowedCommandIds: Object.freeze([...input.normContext.verificationPlan.commandIds]),
    requiredFinalCommandIds: Object.freeze([
      ...input.normContext.verificationPlan.requiredFinalCommandIds
    ])
  });
}
