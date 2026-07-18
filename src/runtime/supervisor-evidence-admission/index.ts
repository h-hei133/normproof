import { Buffer } from "node:buffer";
import { admitEvidence } from "../evidence-admission/index.js";
import {
  EVIDENCE_ADMISSION_MAX_BYTE_SIZE,
  evidenceAdmissionPolicyIdentity,
  validateEvidenceAdmissionOutputPair,
  validateEvidenceAdmissionPolicy,
  type EvidenceAdmissionOutput,
  type EvidenceAdmissionPolicy,
  type EvidenceCandidate
} from "../../contracts/proof/evidence-admission/index.js";
import type { EvidenceAuthority } from "../../contracts/base/types.js";
import type { CheckpointRecord } from "../../contracts/v2/checkpoint/index.js";
import type { GateStatus } from "../../contracts/v2/agent-protocol/index.js";
import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import {
  supervisorAdmissionRecordId,
  type SupervisorAdmissionBinding,
  type SupervisorAdmissionEligibility,
  type SupervisorAdmissionEvidenceTargetPlan,
  type SupervisorAdmissionRecord,
  type SupervisorAdmissionSource
} from "../../contracts/v2/supervisor-admission/index.js";
import {
  deriveCompletionCandidateIdentity,
  type CompletionCandidateBinding
} from "../agent-completion/candidate.js";
import type { LoadedCompletionClaimRecord } from "../agent-completion/index.js";
import type { FinalCandidateObservation } from "../final-candidate-observation/index.js";
import type { StoredVerificationRecord } from "../verification/verification-store.js";
import {
  fingerprintRunNormValue,
  type RunNormContext
} from "../run-norm-context/index.js";
import { deriveGateDecisionIdentityFromCanonical } from "../repair-control/identity.js";

export type SupervisorActiveRunBinding = {
  runId: string;
  manifestHash: string;
  normContextIdentity: string;
  profileSelector: string;
  profileSourceFingerprint: string;
  profileSourceIdentity: string;
  allowedCommandIds: readonly string[];
  requiredFinalCommandIds: readonly string[];
};

export type SupervisorAdmissionSourceInput = {
  runId: string;
  manifestHash: string;
  normContextIdentity: string;
  profileSelector: string;
  profileSourceIdentity: string;
  profileSourceFingerprint: string;
  profileSourceConfirmed: boolean;
  activeRunBinding: SupervisorActiveRunBinding;
  completionClaim: LoadedCompletionClaimRecord | null;
  completionCandidate: CompletionCandidateBinding | null;
  finalCheckpoint: CheckpointRecord | null;
  finalGate: {
    gateId: string;
    decisionId: string;
    checkpointId: string;
    status: GateStatus;
    selectedVerificationRecordIds: string[];
  } | null;
  finalObservation: FinalCandidateObservation | null;
  evidenceTargetPlan: SupervisorAdmissionEvidenceTargetPlan;
  finalVerificationRecords: StoredVerificationRecord[];
  confirmedWorkspaceRevision: WorkspaceRevision;
  durableSourceFingerprint: string;
};

const ADMISSION_POLICY_BODY = {
  allowedAuthorities: ["A0", "A1"] as const,
  maximumDeclaredEvidenceByteSize: EVIDENCE_ADMISSION_MAX_BYTE_SIZE
};

const SUPPORTED_VERIFICATION_TARGETS = new Set([
  "verification_command",
  "verification_exit_code",
  "verification_output"
]);

function sorted(values: readonly string[]): string[] {
  return [...values].sort();
}

function same(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function authorityRank(authority: EvidenceAuthority): number {
  return Number(authority.slice(1));
}

export function buildSupervisorEvidenceTargetPlan(
  context: Readonly<RunNormContext>
): SupervisorAdmissionEvidenceTargetPlan {
  const requirements = context.compiledObligations.obligations
    .map((obligation) => ({
      obligationId: obligation.id,
      requiredEvidenceIds: sorted(obligation.requiredEvidence),
      requiredAuthority: obligation.requiredAuthority
    }))
    .sort((left, right) => left.obligationId.localeCompare(right.obligationId));
  const authorityByEvidence = new Map<string, EvidenceAuthority>();
  for (const requirement of requirements) {
    for (const evidenceId of requirement.requiredEvidenceIds) {
      const prior = authorityByEvidence.get(evidenceId);
      if (prior === undefined || authorityRank(requirement.requiredAuthority) < authorityRank(prior)) {
        authorityByEvidence.set(evidenceId, requirement.requiredAuthority);
      }
    }
  }
  const body = {
    requiredEvidenceTargets: context.requiredEvidenceIds.map((evidenceId) => ({
      evidenceId,
      requiredAuthority: authorityByEvidence.get(evidenceId)!
    })),
    obligationRequirements: requirements,
    requiredFinalCommandIds: sorted(context.verificationPlan.requiredFinalCommandIds),
    commandMappings: context.verificationPlan.commandMappings.map((mapping) => ({
      commandId: mapping.commandId,
      argv: [...mapping.argv]
    })).sort((left, right) => left.commandId.localeCompare(right.commandId))
  };
  return { ...body, fingerprint: fingerprintRunNormValue(body) };
}

export function supervisorFinalGateFromCanonical(input: {
  runId: string;
  gateId: string;
  status: GateStatus;
  checkpointId: string;
  checkpointWorkspaceRevision: WorkspaceRevision;
  selectedVerificationRecords: StoredVerificationRecord[];
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  openObligationIds: string[];
}): NonNullable<SupervisorAdmissionSourceInput["finalGate"]> {
  const selectedVerificationRecordIds = input.selectedVerificationRecords.map((record) => record.meta.recordId);
  return {
    gateId: input.gateId,
    decisionId: deriveGateDecisionIdentityFromCanonical({
      runId: input.runId,
      gateId: input.gateId,
      status: input.status,
      checkpointId: input.checkpointId,
      checkpointWorkspaceRevision: input.checkpointWorkspaceRevision,
      selectedVerificationRecordIds,
      selectedVerificationCommandIds: input.selectedVerificationRecords.map((record) => record.meta.commandId),
      verificationOutcomes: input.selectedVerificationRecords.map((record) => ({
        recordId: record.meta.recordId,
        commandId: record.meta.commandId,
        exitCode: record.packet.exitCode,
        checkpointId: record.meta.checkpointId,
        checkpointWorkspaceRevision: record.meta.checkpointWorkspaceRevision,
        postExecutionWorkspaceRevision: record.meta.postExecutionWorkspaceRevision,
        stale: record.meta.stale
      })),
      missingEvidenceIds: input.missingEvidenceIds,
      failedEvidenceIds: input.failedEvidenceIds,
      openObligationIds: input.openObligationIds
    }),
    checkpointId: input.checkpointId,
    status: input.status,
    selectedVerificationRecordIds
  };
}

function sourceContent(source: Omit<SupervisorAdmissionSource, "sourceId" | "sourceStateFingerprint">): unknown {
  const { sourceId: _sourceId, sourceStateFingerprint: _sourceStateFingerprint, ...content } =
    source as SupervisorAdmissionSource;
  return content;
}

export function supervisorAdmissionSourceFingerprint(
  source: Omit<SupervisorAdmissionSource, "sourceId" | "sourceStateFingerprint">
): string {
  return fingerprintRunNormValue(sourceContent(source));
}

export function supervisorAdmissionDurableSourceFingerprint(input: {
  directories: readonly { path: string; device: string; inode: string; mtimeNs: string; ctimeNs: string }[];
  files: readonly { path: string; device: string; inode: string; size: number; hash: string; mtimeNs: string; ctimeNs: string }[];
}): string {
  const isAdmissionPath = (path: string) =>
    path === "supervisor-evidence-admissions" || path.startsWith("supervisor-evidence-admissions/");
  const files = input.files.filter(({ path }) => !isAdmissionPath(path));
  return fingerprintRunNormValue({
    directories: input.directories.filter(({ path }) => !isAdmissionPath(path)),
    files,
    totalBytes: files.reduce((total, file) => total + file.size, 0)
  });
}

export function supervisorAdmissionSourceFromInput(input: SupervisorAdmissionSourceInput): SupervisorAdmissionSource {
  const planBody = {
    requiredEvidenceTargets: [...input.evidenceTargetPlan.requiredEvidenceTargets]
      .sort((left, right) => left.evidenceId.localeCompare(right.evidenceId)),
    obligationRequirements: input.evidenceTargetPlan.obligationRequirements.map((requirement) => ({
      ...requirement,
      requiredEvidenceIds: sorted(requirement.requiredEvidenceIds)
    })).sort((left, right) => left.obligationId.localeCompare(right.obligationId)),
    requiredFinalCommandIds: sorted(input.evidenceTargetPlan.requiredFinalCommandIds),
    commandMappings: input.evidenceTargetPlan.commandMappings.map((mapping) => ({
      commandId: mapping.commandId,
      argv: [...mapping.argv]
    })).sort((left, right) => left.commandId.localeCompare(right.commandId))
  };
  const compact: Omit<SupervisorAdmissionSource, "sourceId" | "sourceStateFingerprint"> = {
    runId: input.runId,
    manifestHash: input.manifestHash,
    normContextIdentity: input.normContextIdentity,
    profileSelector: input.profileSelector,
    profileSourceIdentity: input.profileSourceIdentity,
    profileSourceFingerprint: input.profileSourceFingerprint,
    profileSourceConfirmed: input.profileSourceConfirmed,
    activeRunBinding: {
      ...input.activeRunBinding,
      allowedCommandIds: sorted(input.activeRunBinding.allowedCommandIds),
      requiredFinalCommandIds: sorted(input.activeRunBinding.requiredFinalCommandIds)
    },
    completionClaim: input.completionClaim === null ? null : {
      recordId: input.completionClaim.meta.recordId,
      candidateIdentity: input.completionClaim.meta.candidateIdentity,
      runId: input.completionClaim.meta.runId,
      loopId: input.completionClaim.meta.loopId,
      committedSequence: input.completionClaim.meta.committedSequence,
      roundStorageId: input.completionClaim.meta.roundStorageId,
      roundNumber: input.completionClaim.meta.roundNumber,
      gateId: input.completionClaim.meta.gateId,
      gateDecisionId: input.completionClaim.meta.gateDecisionId,
      checkpointId: input.completionClaim.meta.checkpointId
    },
    completionCandidate: input.completionCandidate,
    finalCheckpoint: input.finalCheckpoint === null ? null : {
      runId: input.finalCheckpoint.runId,
      checkpointId: input.finalCheckpoint.checkpointId,
      kind: input.finalCheckpoint.kind,
      workspaceRevision: input.finalCheckpoint.workspaceRevision,
      taskManifestHash: input.finalCheckpoint.taskManifestHash
    },
    finalGate: input.finalGate === null ? null : {
      ...input.finalGate,
      selectedVerificationRecordIds: sorted(input.finalGate.selectedVerificationRecordIds)
    },
    finalObservation: input.finalObservation === null ? null : {
      observationId: input.finalObservation.observationId,
      runId: input.finalObservation.runId,
      manifestHash: input.finalObservation.manifestHash,
      normContextIdentity: input.finalObservation.normContextIdentity,
      completionClaimRecordId: input.finalObservation.completionClaimRecordId,
      candidateIdentity: input.finalObservation.candidateIdentity,
      finalCheckpointId: input.finalObservation.finalCheckpointId,
      finalWorkspaceRevision: input.finalObservation.finalWorkspaceRevision,
      finalGateId: input.finalObservation.finalGateId,
      finalVerificationRecordIds: sorted(input.finalObservation.finalVerificationRecordIds),
      eligibility: input.finalObservation.eligibility
    },
    evidenceTargetPlan: {
      ...planBody,
      fingerprint: fingerprintRunNormValue(planBody)
    },
    finalVerificationRecords: input.finalVerificationRecords.map((record) => ({
      recordId: record.meta.recordId,
      commandId: record.meta.commandId,
      checkpointId: record.meta.checkpointId,
      checkpointWorkspaceRevision: record.meta.checkpointWorkspaceRevision,
      postExecutionWorkspaceRevision: record.meta.postExecutionWorkspaceRevision,
      exitCode: record.packet.exitCode,
      stdoutPointer: record.meta.stdoutPointer,
      stderrPointer: record.meta.stderrPointer,
      ...(record.meta.commandPointer !== undefined
        ? { commandPointer: record.meta.commandPointer }
        : {}),
      ...(record.meta.exitCodePointer !== undefined
        ? { exitCodePointer: record.meta.exitCodePointer }
        : {}),
      stdoutHash: record.meta.stdoutHash ?? null,
      stderrHash: record.meta.stderrHash ?? null,
      ...(record.meta.commandHash !== undefined
        ? { commandHash: record.meta.commandHash }
        : {}),
      ...(record.meta.exitCodeHash !== undefined
        ? { exitCodeHash: record.meta.exitCodeHash }
        : {}),
      stdoutByteSize: record.meta.stdoutByteSize ?? null,
      stderrByteSize: record.meta.stderrByteSize ?? null,
      ...(record.meta.commandByteSize !== undefined
        ? { commandByteSize: record.meta.commandByteSize }
        : {}),
      ...(record.meta.exitCodeByteSize !== undefined
        ? { exitCodeByteSize: record.meta.exitCodeByteSize }
        : {}),
      stale: record.meta.stale
    })).sort((left, right) => left.recordId.localeCompare(right.recordId)),
    confirmedWorkspaceRevision: input.confirmedWorkspaceRevision,
    durableSourceFingerprint: input.durableSourceFingerprint
  };
  const sourceStateFingerprint = supervisorAdmissionSourceFingerprint(compact);
  return {
    sourceId: `supervisor_admission_source_${sourceStateFingerprint}`,
    ...compact,
    sourceStateFingerprint
  };
}

function eligibilityContent(eligibility: Omit<SupervisorAdmissionEligibility, "eligibilityId">): unknown {
  return {
    ...eligibility,
    requiredVerificationRecordIds: sorted(eligibility.requiredVerificationRecordIds),
    reasonIds: sorted(eligibility.reasonIds)
  };
}

function buildEligibility(source: SupervisorAdmissionSource): SupervisorAdmissionEligibility {
  const reasons = new Set<string>();
  const claim = source.completionClaim;
  const candidate = source.completionCandidate;
  const checkpoint = source.finalCheckpoint;
  const gate = source.finalGate;
  const observation = source.finalObservation;
  const requiredFinalCommandIds = source.evidenceTargetPlan.requiredFinalCommandIds;
  if (source.activeRunBinding.runId !== source.runId
      || source.activeRunBinding.manifestHash !== source.manifestHash
      || source.activeRunBinding.normContextIdentity !== source.normContextIdentity
      || source.activeRunBinding.profileSelector !== source.profileSelector
      || source.activeRunBinding.profileSourceIdentity !== source.profileSourceIdentity
      || source.activeRunBinding.profileSourceFingerprint !== source.profileSourceFingerprint
      || !same(sorted(source.activeRunBinding.requiredFinalCommandIds), sorted(requiredFinalCommandIds))
      || requiredFinalCommandIds.some((commandId) => !source.activeRunBinding.allowedCommandIds.includes(commandId))) {
    reasons.add("active_run_binding_mismatch");
  }
  const planBody = {
    requiredEvidenceTargets: source.evidenceTargetPlan.requiredEvidenceTargets,
    obligationRequirements: source.evidenceTargetPlan.obligationRequirements,
    requiredFinalCommandIds: source.evidenceTargetPlan.requiredFinalCommandIds,
    commandMappings: source.evidenceTargetPlan.commandMappings
  };
  if (source.evidenceTargetPlan.fingerprint !== fingerprintRunNormValue(planBody)) {
    reasons.add("evidence_target_plan_fingerprint_mismatch");
  }
  if (!source.profileSourceConfirmed) reasons.add("profile_source_unconfirmed");
  if (claim === null) reasons.add("completion_claim_missing");
  if (candidate === null) reasons.add("completion_candidate_missing");
  if (claim !== null && candidate !== null && (
    claim.candidateIdentity !== deriveCompletionCandidateIdentity(candidate)
      || claim.runId !== candidate.runId
      || claim.loopId !== candidate.loopId
      || claim.committedSequence !== candidate.committedSequence
      || claim.roundStorageId !== candidate.roundStorageId
      || claim.roundNumber !== candidate.roundNumber
      || claim.gateId !== candidate.gateId
      || claim.gateDecisionId !== candidate.gateDecisionId
      || claim.checkpointId !== candidate.checkpointId
  )) reasons.add("completion_claim_binding_mismatch");
  if (checkpoint === null) reasons.add("final_checkpoint_missing");
  if (checkpoint !== null && (checkpoint.runId !== source.runId
      || checkpoint.taskManifestHash !== source.manifestHash
      || checkpoint.kind !== "final")) reasons.add("final_checkpoint_mismatch");
  if (checkpoint !== null && !same(checkpoint.workspaceRevision, source.confirmedWorkspaceRevision)) {
    reasons.add("current_workspace_mismatch");
  }
  if (gate === null) reasons.add("final_gate_missing");
  if (gate !== null && gate.status !== "continue_allowed") reasons.add("final_gate_not_passing");
  if (gate !== null && checkpoint !== null && gate.checkpointId !== checkpoint.checkpointId) {
    reasons.add("final_gate_checkpoint_mismatch");
  }
  if (observation === null) reasons.add("final_observation_missing");
  if (observation !== null && observation.eligibility !== "eligible") reasons.add("final_observation_ineligible");
  if (observation !== null && !same(observation.finalWorkspaceRevision, source.confirmedWorkspaceRevision)) {
    reasons.add("current_workspace_mismatch");
  }
  if (observation !== null && claim !== null && observation.completionClaimRecordId !== claim.recordId) {
    reasons.add("final_observation_claim_mismatch");
  }
  if (observation !== null && candidate !== null
      && observation.candidateIdentity !== deriveCompletionCandidateIdentity(candidate)) {
    reasons.add("final_observation_candidate_mismatch");
  }
  if (observation !== null && checkpoint !== null && (
    observation.runId !== source.runId
      || observation.manifestHash !== source.manifestHash
      || observation.normContextIdentity !== source.normContextIdentity
      || observation.finalCheckpointId !== checkpoint.checkpointId
      || !same(observation.finalWorkspaceRevision, checkpoint.workspaceRevision)
  )) reasons.add("final_observation_checkpoint_mismatch");
  if (gate !== null && observation !== null && (
    observation.finalGateId !== gate.gateId
      || !same(observation.finalVerificationRecordIds, gate.selectedVerificationRecordIds)
  )) reasons.add("final_observation_gate_mismatch");
  const selectedRecordIds = new Set(gate?.selectedVerificationRecordIds ?? []);
  const requiredRecords = source.finalVerificationRecords.filter((record) => selectedRecordIds.has(record.recordId));
  const recordsByCommand = new Map(requiredRecords.map((record) => [record.commandId, record]));
  for (const commandId of requiredFinalCommandIds) {
    const record = recordsByCommand.get(commandId);
    if (record === undefined) {
      reasons.add("required_verification_missing");
      continue;
    }
    if (record.exitCode !== 0 || record.stale || record.checkpointId !== checkpoint?.checkpointId) {
      reasons.add("required_verification_invalid");
    }
    if (checkpoint !== null && !same(record.postExecutionWorkspaceRevision, checkpoint.workspaceRevision)) {
      reasons.add("required_verification_workspace_mismatch");
    }
  }
  if (requiredRecords.length !== requiredFinalCommandIds.length
      || recordsByCommand.size !== requiredRecords.length
      || !same(sorted([...recordsByCommand.keys()]), sorted(requiredFinalCommandIds))) {
    reasons.add("required_verification_coverage_mismatch");
  }
  const expectedFingerprint = supervisorAdmissionSourceFingerprint(source);
  if (source.sourceStateFingerprint !== expectedFingerprint
      || source.sourceId !== `supervisor_admission_source_${expectedFingerprint}`) {
    reasons.add("source_state_fingerprint_mismatch");
  }
  const reasonIds = sorted([...reasons]);
  const content: Omit<SupervisorAdmissionEligibility, "eligibilityId"> = {
    runId: source.runId,
    manifestHash: source.manifestHash,
    normContextIdentity: source.normContextIdentity,
    profileSelector: source.profileSelector,
    profileSourceIdentity: source.profileSourceIdentity,
    profileSourceFingerprint: source.profileSourceFingerprint,
    completionClaimRecordId: claim?.recordId ?? null,
    completionCandidateIdentity: candidate === null ? null : deriveCompletionCandidateIdentity(candidate),
    finalCheckpointId: checkpoint?.checkpointId ?? null,
    finalWorkspaceRevision: checkpoint?.workspaceRevision ?? null,
    finalGateId: gate?.gateId ?? null,
    finalGateDecisionId: gate?.decisionId ?? null,
    finalObservationId: observation?.observationId ?? null,
    finalObservationEligibility: observation?.eligibility ?? null,
    requiredVerificationRecordIds: sorted(requiredRecords.map((record) => record.recordId)),
    sourceId: source.sourceId,
    evidenceTargetPlanFingerprint: source.evidenceTargetPlan.fingerprint,
    confirmedWorkspaceRevision: source.confirmedWorkspaceRevision,
    sourceStateFingerprint: source.sourceStateFingerprint,
    eligible: reasonIds.length === 0,
    reasonIds,
    proofEvidence: false,
    proofTruth: false
  };
  return {
    eligibilityId: `supervisor_eligibility_${fingerprintRunNormValue(eligibilityContent(content))}`,
    ...content
  };
}

export function supervisorAdmissionPolicy(): EvidenceAdmissionPolicy {
  const body = { ...ADMISSION_POLICY_BODY };
  return validateEvidenceAdmissionPolicy({
    policyId: evidenceAdmissionPolicyIdentity(body),
    ...body
  });
}

function verificationCandidates(source: SupervisorAdmissionSource): EvidenceCandidate[] {
  const requiredCommands = new Set(source.evidenceTargetPlan.requiredFinalCommandIds);
  const selectedRecordIds = new Set(source.finalGate?.selectedVerificationRecordIds ?? []);
  const records = source.finalVerificationRecords
    .filter((record) => requiredCommands.has(record.commandId) && selectedRecordIds.has(record.recordId))
    .sort((left, right) => left.recordId.localeCompare(right.recordId));
  if (records.length === 0) return [];
  const commandMappingById = new Map(source.evidenceTargetPlan.commandMappings.map((mapping) => [mapping.commandId, mapping]));
  return source.evidenceTargetPlan.requiredEvidenceTargets
    .filter((target) => SUPPORTED_VERIFICATION_TARGETS.has(target.evidenceId))
    .filter((target) => target.requiredAuthority === "A0" || target.requiredAuthority === "A1")
    .map((target) => {
      const aggregate = {
        targetEvidenceId: target.evidenceId,
        recordIdentities: records.map((record) => record.recordId),
        commandBindings: records.map((record) => commandMappingById.get(record.commandId)),
        records
      };
      const serialized = JSON.stringify(aggregate);
      const hash = fingerprintRunNormValue(aggregate);
      const record = records[0]!;
      const hasProofLeafSet = records.length === 1
        && records.every((item) =>
          item.commandPointer !== undefined
          && item.commandHash !== undefined
          && item.commandByteSize !== undefined
          && item.exitCodePointer !== undefined
          && item.exitCodeHash !== undefined
          && item.exitCodeByteSize !== undefined
        );
      const proofLeaf = hasProofLeafSet && target.evidenceId === "verification_command"
        && record.commandPointer !== undefined
        && record.commandHash !== undefined
        && record.commandByteSize !== undefined
        ? {
            normalizedPath: record.commandPointer,
            byteSize: record.commandByteSize,
            hashValue: record.commandHash
          }
        : hasProofLeafSet && target.evidenceId === "verification_exit_code"
          && record.exitCodePointer !== undefined
          && record.exitCodeHash !== undefined
          && record.exitCodeByteSize !== undefined
          ? {
              normalizedPath: record.exitCodePointer,
              byteSize: record.exitCodeByteSize,
              hashValue: record.exitCodeHash
            }
          : hasProofLeafSet && target.evidenceId === "verification_output"
            && record.stdoutHash !== null
            && record.stdoutByteSize !== null
            ? {
                normalizedPath: record.stdoutPointer,
                byteSize: record.stdoutByteSize,
                hashValue: record.stdoutHash
              }
            : null;
      return {
        candidateId: `supervisor_candidate_${hash}`,
        targetEvidenceId: target.evidenceId,
        sourceIdentity: `verification_aggregate_${hash}`,
        normalizedPath: proofLeaf?.normalizedPath ?? null,
        authority: target.requiredAuthority,
        byteSize: proofLeaf?.byteSize ?? Buffer.byteLength(serialized, "utf8"),
        hashStrategy: "sha256" as const,
        hashValue: proofLeaf?.hashValue ?? hash,
        sourceKind: proofLeaf === null ? "command" as const : "filesystem" as const
      };
    })
    .sort((left, right) => left.targetEvidenceId.localeCompare(right.targetEvidenceId));
}

function bindingFromReplay(
  source: SupervisorAdmissionSource,
  eligibility: SupervisorAdmissionEligibility,
  output: EvidenceAdmissionOutput
): SupervisorAdmissionBinding {
  return {
    runId: source.runId,
    manifestHash: source.manifestHash,
    normContextIdentity: source.normContextIdentity,
    profileSourceFingerprint: source.profileSourceFingerprint,
    completionClaimRecordId: source.completionClaim?.recordId ?? null,
    completionCandidateIdentity: source.completionCandidate === null
      ? null
      : deriveCompletionCandidateIdentity(source.completionCandidate),
    finalCheckpointId: source.finalCheckpoint?.checkpointId ?? null,
    finalGateId: source.finalGate?.gateId ?? null,
    finalGateDecisionId: source.finalGate?.decisionId ?? null,
    finalObservationId: source.finalObservation?.observationId ?? null,
    requiredVerificationRecordIds: eligibility.requiredVerificationRecordIds,
    sourceId: source.sourceId,
    evidenceTargetPlanFingerprint: source.evidenceTargetPlan.fingerprint,
    confirmedWorkspaceRevision: source.confirmedWorkspaceRevision,
    sourceStateFingerprint: source.sourceStateFingerprint,
    attemptId: output.attempt.attemptId,
    resultId: output.result.resultId,
    auditId: output.audit.auditId,
    proofEvidence: false,
    proofTruth: false
  };
}

export function buildSupervisorAdmission(source: SupervisorAdmissionSource): {
  source: SupervisorAdmissionSource;
  eligibility: SupervisorAdmissionEligibility;
  output: EvidenceAdmissionOutput;
} {
  const eligibility = buildEligibility(source);
  const produced = admitEvidence({
    policy: supervisorAdmissionPolicy(),
    eligibility: {
      eligibilityId: eligibility.eligibilityId,
      eligible: eligibility.eligible,
      reasonIds: eligibility.reasonIds
    },
    candidates: verificationCandidates(source)
  });
  const output = validateEvidenceAdmissionOutputPair(produced.attempt, produced.result, produced.audit);
  return { source, eligibility, output };
}

export function replaySupervisorAdmission(source: SupervisorAdmissionSource): SupervisorAdmissionRecord {
  const built = buildSupervisorAdmission(source);
  const binding = bindingFromReplay(source, built.eligibility, built.output);
  return {
    recordId: supervisorAdmissionRecordId(source.sourceId, built.output.attempt.attemptId),
    source,
    eligibility: built.eligibility,
    attempt: built.output.attempt,
    result: built.output.result,
    audit: built.output.audit,
    binding,
    proofEvidence: false,
    proofTruth: false,
    canMutateRunInputs: false,
    canEvaluateProof: false,
    canCloseObligations: false,
    canWriteVerdict: false,
    canWriteLedger: false,
    canPublishArtifacts: false,
    canEnforcePolicy: false
  };
}

export type { EvidenceAdmissionOutput, SupervisorAdmissionSource };
