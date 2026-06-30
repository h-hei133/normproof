export {
  compileNormProfile,
  evaluateCompiledRun,
  requiredWhenApplies
} from "./proof/norm-engine.js";
export type {
  EvaluatedCompiledRun,
  EvaluateCompiledRunOptions
} from "./proof/norm-engine.js";

export type {
  CompiledObligation,
  CompiledObligationDocument,
  CompiledObligationProfileRef,
  CompiledObligationSeverity,
  CompiledObligationSource,
  CompiledProofGap,
  EvaluatedObligation,
  RequiredWhen,
  VerificationCommandBinding,
  VerificationCommandMatch
} from "./proof/compiled-obligations.js";

export {
  evaluateGate,
  evaluateGates
} from "./gates/gate-engine.js";

export { buildTaskIR } from "./task/task-ir-builder.js";

export { compileArtifactRequirements } from "./artifacts/artifact-requirement-compiler.js";
export type {
  CompilerEvidenceInput,
  CompilerInput,
  CompilerObligationMeta,
  CompilerValidationMeta
} from "./artifacts/artifact-requirement-compiler.js";

export {
  buildArtifactRequirementCompiledEvent,
  buildGateEvaluatedEvent,
  buildNormReviewResult,
  buildProofSummaryAttachedEvent,
  buildReviewResultBuiltEvent,
  buildTaskIRBuiltEvent,
  resetSequence
} from "./artifacts/norm-review-result.js";

export {
  AUDIT_REPLAY_VERSION,
  buildAuditReplaySummary
} from "./audit/audit-replay.js";
export type {
  AuditReplayInput,
  AuditReplaySummary,
  ConsistencyWarning
} from "./audit/audit-replay.js";
