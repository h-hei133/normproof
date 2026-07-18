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
import type { CheckpointRecord } from "../../contracts/v2/checkpoint/index.js";
import type { GateStatus } from "../../contracts/v2/agent-protocol/index.js";
import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import {
  deriveCompletionCandidateIdentity,
  type CompletionCandidateBinding
} from "../agent-completion/candidate.js";
import type { LoadedCompletionClaimRecord } from "../agent-completion/index.js";
import type { FinalCandidateObservation } from "../final-candidate-observation/index.js";
import type { StoredVerificationRecord } from "../verification/verification-store.js";
import { fingerprintRunNormValue } from "../run-norm-context/index.js";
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

export type SupervisorAdmissionSource = {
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
  requiredFinalCommandIds: string[];
  finalVerificationRecords: StoredVerificationRecord[];
  durableSourceFingerprint: string;
  sourceStateFingerprint: string;
};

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
}): NonNullable<SupervisorAdmissionSource["finalGate"]> {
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

export type SupervisorAdmissionEligibility = {
  eligibilityId: string;
  runId: string;
  manifestHash: string;
  normContextIdentity: string;
  profileSelector: string;
  profileSourceIdentity: string;
  profileSourceFingerprint: string;
  completionClaimRecordId: string | null;
  completionCandidateIdentity: string | null;
  finalCheckpointId: string | null;
  finalWorkspaceRevision: WorkspaceRevision | null;
  finalGateId: string | null;
  finalGateDecisionId: string | null;
  finalObservationId: string | null;
  finalObservationEligibility: "eligible" | "ineligible" | null;
  requiredVerificationRecordIds: string[];
  sourceStateFingerprint: string;
  eligible: boolean;
  reasonIds: string[];
  proofEvidence: false;
  proofTruth: false;
};

const ADMISSION_POLICY_BODY = {
  allowedAuthorities: ["A0", "A1"] as const,
  maximumDeclaredEvidenceByteSize: EVIDENCE_ADMISSION_MAX_BYTE_SIZE
};

function sorted(values: readonly string[]): string[] {
  return [...values].sort();
}

function sourceContent(source: Omit<SupervisorAdmissionSource, "sourceStateFingerprint">): unknown {
  return {
    runId: source.runId,
    manifestHash: source.manifestHash,
    normContextIdentity: source.normContextIdentity,
    profileSelector: source.profileSelector,
    profileSourceIdentity: source.profileSourceIdentity,
    profileSourceFingerprint: source.profileSourceFingerprint,
    profileSourceConfirmed: source.profileSourceConfirmed,
    activeRunBinding: source.activeRunBinding,
    completionClaim: source.completionClaim === null
      ? null
      : {
          recordId: source.completionClaim.meta.recordId,
          candidateIdentity: source.completionClaim.meta.candidateIdentity,
          loopId: source.completionClaim.meta.loopId,
          committedSequence: source.completionClaim.meta.committedSequence,
          roundStorageId: source.completionClaim.meta.roundStorageId,
          roundNumber: source.completionClaim.meta.roundNumber,
          gateId: source.completionClaim.meta.gateId,
          checkpointId: source.completionClaim.meta.checkpointId
        },
    completionCandidate: source.completionCandidate,
    finalCheckpoint: source.finalCheckpoint === null
      ? null
      : {
          checkpointId: source.finalCheckpoint.checkpointId,
          kind: source.finalCheckpoint.kind,
          workspaceRevision: source.finalCheckpoint.workspaceRevision,
          taskManifestHash: source.finalCheckpoint.taskManifestHash
        },
    finalGate: source.finalGate,
    finalObservation: source.finalObservation === null
      ? null
      : {
          observationId: source.finalObservation.observationId,
          candidateIdentity: source.finalObservation.candidateIdentity,
          eligibility: source.finalObservation.eligibility,
          finalCheckpointId: source.finalObservation.finalCheckpointId,
          finalGateId: source.finalObservation.finalGateId,
          finalVerificationRecordIds: sorted(source.finalObservation.finalVerificationRecordIds)
        },
    requiredFinalCommandIds: sorted(source.requiredFinalCommandIds),
    durableSourceFingerprint: source.durableSourceFingerprint,
    finalVerificationRecords: source.finalVerificationRecords.map((record) => ({
      recordId: record.meta.recordId,
      commandId: record.meta.commandId,
      checkpointId: record.meta.checkpointId,
      exitCode: record.packet.exitCode,
      stdoutPointer: record.meta.stdoutPointer,
      stderrPointer: record.meta.stderrPointer,
      stdoutHash: record.meta.stdoutHash ?? null,
      stderrHash: record.meta.stderrHash ?? null,
      stdoutByteSize: record.meta.stdoutByteSize ?? null,
      stderrByteSize: record.meta.stderrByteSize ?? null,
      stale: record.meta.stale
    }))
  };
}

export function supervisorAdmissionSourceFingerprint(
  source: Omit<SupervisorAdmissionSource, "sourceStateFingerprint">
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

function eligibilityContent(eligibility: Omit<SupervisorAdmissionEligibility, "eligibilityId">): unknown {
  return {
    ...eligibility,
    requiredVerificationRecordIds: sorted(eligibility.requiredVerificationRecordIds),
    reasonIds: sorted(eligibility.reasonIds),
    proofEvidence: false,
    proofTruth: false
  };
}

function buildEligibility(source: SupervisorAdmissionSource): SupervisorAdmissionEligibility {
  const reasons = new Set<string>();
  const claim = source.completionClaim;
  const candidate = source.completionCandidate;
  const checkpoint = source.finalCheckpoint;
  const gate = source.finalGate;
  const observation = source.finalObservation;
  if (source.activeRunBinding.runId !== source.runId
      || source.activeRunBinding.manifestHash !== source.manifestHash
      || source.activeRunBinding.normContextIdentity !== source.normContextIdentity
      || source.activeRunBinding.profileSelector !== source.profileSelector
      || source.activeRunBinding.profileSourceIdentity !== source.profileSourceIdentity
      || source.activeRunBinding.profileSourceFingerprint !== source.profileSourceFingerprint
      || sorted(source.activeRunBinding.requiredFinalCommandIds).join("\n")
        !== sorted(source.requiredFinalCommandIds).join("\n")
      || source.requiredFinalCommandIds.some(
        (commandId) => !source.activeRunBinding.allowedCommandIds.includes(commandId)
      )) {
    reasons.add("active_run_binding_mismatch");
  }
  if (!source.profileSourceConfirmed) reasons.add("profile_source_unconfirmed");
  if (claim === null) reasons.add("completion_claim_missing");
  if (candidate === null) reasons.add("completion_candidate_missing");
  if (claim !== null && candidate !== null && (
    claim.meta.candidateIdentity !== deriveCompletionCandidateIdentity(candidate)
      || claim.meta.runId !== candidate.runId
      || claim.meta.loopId !== candidate.loopId
      || claim.meta.committedSequence !== candidate.committedSequence
      || claim.meta.roundStorageId !== candidate.roundStorageId
      || claim.meta.roundNumber !== candidate.roundNumber
      || claim.meta.gateId !== candidate.gateId
      || claim.meta.gateDecisionId !== candidate.gateDecisionId
      || claim.meta.checkpointId !== candidate.checkpointId
  )) reasons.add("completion_claim_binding_mismatch");
  if (checkpoint === null) reasons.add("final_checkpoint_missing");
  if (checkpoint !== null && (checkpoint.runId !== source.runId
      || checkpoint.taskManifestHash !== source.manifestHash
      || checkpoint.kind !== "final")) reasons.add("final_checkpoint_mismatch");
  if (gate === null) reasons.add("final_gate_missing");
  if (gate !== null && gate.status !== "continue_allowed") reasons.add("final_gate_not_passing");
  if (gate !== null && checkpoint !== null && gate.checkpointId !== checkpoint.checkpointId) {
    reasons.add("final_gate_checkpoint_mismatch");
  }
  if (observation === null) reasons.add("final_observation_missing");
  if (observation !== null && observation.eligibility !== "eligible") reasons.add("final_observation_ineligible");
  if (observation !== null && claim !== null
      && observation.completionClaimRecordId !== claim.meta.recordId) {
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
      || JSON.stringify(observation.finalWorkspaceRevision) !== JSON.stringify(checkpoint.workspaceRevision)
  )) reasons.add("final_observation_checkpoint_mismatch");
  if (gate !== null && observation !== null && (
    observation.finalGateId !== gate.gateId
      || JSON.stringify(observation.finalVerificationRecordIds) !== JSON.stringify(gate.selectedVerificationRecordIds)
  )) reasons.add("final_observation_gate_mismatch");
  const selectedRecordIds = new Set(source.finalGate?.selectedVerificationRecordIds ?? []);
  const requiredRecords = source.finalVerificationRecords.filter((record) =>
    selectedRecordIds.has(record.meta.recordId)
  );
  const recordsByCommand = new Map(requiredRecords.map((record) => [record.meta.commandId, record]));
  for (const commandId of source.requiredFinalCommandIds) {
    const record = recordsByCommand.get(commandId);
    if (record === undefined) {
      reasons.add("required_verification_missing");
      continue;
    }
    if (record.packet.exitCode !== 0 || record.meta.stale || record.meta.checkpointId !== checkpoint?.checkpointId) {
      reasons.add("required_verification_invalid");
    }
    if (checkpoint !== null
        && JSON.stringify(record.meta.postExecutionWorkspaceRevision)
          !== JSON.stringify(checkpoint.workspaceRevision)) {
      reasons.add("required_verification_workspace_mismatch");
    }
  }
  if (requiredRecords.length !== source.requiredFinalCommandIds.length
      || recordsByCommand.size !== requiredRecords.length
      || sorted([...recordsByCommand.keys()]).join("\n") !== sorted(source.requiredFinalCommandIds).join("\n")) {
    reasons.add("required_verification_coverage_mismatch");
  }
  if (source.sourceStateFingerprint !== supervisorAdmissionSourceFingerprint(source)) {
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
    completionClaimRecordId: claim?.meta.recordId ?? null,
    completionCandidateIdentity: candidate === null ? null : deriveCompletionCandidateIdentity(candidate),
    finalCheckpointId: checkpoint?.checkpointId ?? null,
    finalWorkspaceRevision: checkpoint?.workspaceRevision ?? null,
    finalGateId: gate?.gateId ?? null,
    finalGateDecisionId: gate?.decisionId ?? null,
    finalObservationId: observation?.observationId ?? null,
    finalObservationEligibility: observation?.eligibility ?? null,
    requiredVerificationRecordIds: sorted(requiredRecords.map((record) => record.meta.recordId)),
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
  const required = new Set(source.requiredFinalCommandIds);
  const selectedRecordIds = new Set(source.finalGate?.selectedVerificationRecordIds ?? []);
  return source.finalVerificationRecords
    .filter((record) => required.has(record.meta.commandId) && selectedRecordIds.has(record.meta.recordId))
    .map((record) => {
      return {
        candidateId: `verification_${record.meta.recordId}`,
        targetEvidenceId: record.meta.commandId,
        sourceIdentity: record.meta.stdoutPointer,
        normalizedPath: null,
        authority: "A0" as const,
        byteSize: record.meta.stdoutByteSize ?? 0,
        hashStrategy: record.meta.stdoutHash ? "sha256" as const : "none" as const,
        hashValue: record.meta.stdoutHash ?? "",
        sourceKind: "command" as const
      };
    });
}

export function buildSupervisorAdmission(source: SupervisorAdmissionSource): {
  source: SupervisorAdmissionSource;
  eligibility: SupervisorAdmissionEligibility;
  output: EvidenceAdmissionOutput;
} {
  const eligibility = buildEligibility(source);
  const output = admitEvidence({
    policy: supervisorAdmissionPolicy(),
    eligibility: {
      eligibilityId: eligibility.eligibilityId,
      eligible: eligibility.eligible,
      reasonIds: eligibility.reasonIds
    },
    candidates: verificationCandidates(source)
  });
  const validated = validateEvidenceAdmissionOutputPair(
    output.attempt,
    output.result,
    output.audit
  );
  return { source, eligibility, output: validated };
}

export function supervisorAdmissionSourceFromInput(input: Omit<SupervisorAdmissionSource, "sourceStateFingerprint">): SupervisorAdmissionSource {
  return {
    ...input,
    sourceStateFingerprint: supervisorAdmissionSourceFingerprint(input)
  };
}

export type { EvidenceAdmissionOutput };
