import { createHash } from "node:crypto";
import { appendFile, cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EVIDENCE_ADMISSION_MAX_BYTE_SIZE,
  evidenceAdmissionPolicyIdentity,
  validateEvidenceAdmissionPolicy
} from "../../src/contracts/proof/evidence-admission/index.js";
import { admitEvidence } from "../../src/runtime/evidence-admission/index.js";
import {
  buildSupervisorAdmission,
  supervisorAdmissionDurableSourceFingerprint,
  supervisorAdmissionSourceFromInput,
  type SupervisorAdmissionSource
} from "../../src/runtime/supervisor-evidence-admission/index.js";
import {
  loadSupervisorAdmissionRecords,
  storeSupervisorAdmissionRecord
} from "../../src/runtime/supervisor-evidence-admission/store.js";

function binding() {
  return {
    runId: "run_admission",
    manifestHash: "a".repeat(64),
    normContextIdentity: "b".repeat(64),
    profileSelector: "profile",
    profileSourceFingerprint: "c".repeat(64),
    profileSourceIdentity: "profile_source",
    allowedCommandIds: ["required_check"],
    requiredFinalCommandIds: ["required_check"]
  };
}

function source(overrides: Partial<Omit<SupervisorAdmissionSource, "sourceStateFingerprint">> = {}) {
  return supervisorAdmissionSourceFromInput({
    runId: "run_admission",
    manifestHash: "a".repeat(64),
    normContextIdentity: "b".repeat(64),
    profileSelector: "profile",
    profileSourceIdentity: "profile_source",
    profileSourceFingerprint: "c".repeat(64),
    profileSourceConfirmed: true,
    activeRunBinding: binding(),
    completionClaim: null,
    completionCandidate: null,
    finalCheckpoint: null,
    finalGate: null,
    finalObservation: null,
    requiredFinalCommandIds: ["required_check"],
    finalVerificationRecords: [],
    durableSourceFingerprint: "e".repeat(64),
    ...overrides
  });
}

describe("Supervisor evidence admission", () => {
  it("stores an audited ineligible attempt without turning eligibility into a candidate", () => {
    const result = buildSupervisorAdmission(source());

    expect(result.eligibility.eligible).toBe(false);
    expect(result.eligibility.reasonIds).toEqual([
      "completion_candidate_missing",
      "completion_claim_missing",
      "final_checkpoint_missing",
      "final_gate_missing",
      "final_observation_missing",
      "required_verification_coverage_mismatch",
      "required_verification_missing"
    ]);
    expect(result.output.attempt.candidates).toEqual([]);
    expect(result.output.result.decision).toBe("ineligible");
    expect(result.output.result.issueIds).toEqual([]);
    expect(result.output.audit.status).toBe("passed");
  });

  it("assembles only required verification pointer metadata and excludes raw content", () => {
    const hash = createHash("sha256").update("stdout").digest("hex");
    const record = {
      packet: {
        type: "normproof.verification_result",
        version: "2.1",
        runId: "run_admission",
        checkpointId: "checkpoint_final",
        commandId: "required_check",
        commandText: "npm test",
        exitCode: 0,
        stdoutPointer: "verification/required_check/record_a/stdout.txt",
        stderrPointer: "verification/required_check/record_a/stderr.txt",
        truncated: false,
        durationMs: 1
      },
      meta: {
        recordId: "record_a",
        createdAt: "2026-07-18T00:00:00.000Z",
        runId: "run_admission",
        checkpointId: "checkpoint_final",
        commandId: "required_check",
        checkpointWorkspaceRevision: { headSha: "abcdef1", dirtyDiffHash: "1234567890abcdef" },
        postExecutionWorkspaceRevision: { headSha: "abcdef1", dirtyDiffHash: "1234567890abcdef" },
        stale: false,
        resultPath: "verification/required_check/record_a/result.json",
        stdoutPointer: "verification/required_check/record_a/stdout.txt",
        stderrPointer: "verification/required_check/record_a/stderr.txt",
        stdoutHash: hash,
        stderrHash: hash,
        stdoutByteSize: 6,
        stderrByteSize: 6,
        proofEvidence: false,
        proofTruth: false
      },
      resultPath: "verification/required_check/record_a/result.json",
      metaPath: "verification/required_check/record_a/meta.json"
    } as const;
    const optionalRecord = {
      ...record,
      packet: {
        ...record.packet,
        commandId: "optional_check",
        stdoutPointer: "verification/optional_check/record_optional/stdout.txt",
        stderrPointer: "verification/optional_check/record_optional/stderr.txt"
      },
      meta: {
        ...record.meta,
        recordId: "record_optional",
        commandId: "optional_check",
        stdoutPointer: "verification/optional_check/record_optional/stdout.txt",
        stderrPointer: "verification/optional_check/record_optional/stderr.txt"
      }
    } as const;
    const output = buildSupervisorAdmission(source({
      completionCandidate: {
        runId: "run_admission",
        loopId: "loop_a",
        committedSequence: 2,
        roundStorageId: "round_a",
        roundNumber: 1,
        gateId: "gate_a",
        gateDecisionId: "decision_a",
        checkpointId: "checkpoint_final"
      },
      finalGate: {
        gateId: "gate_a",
        decisionId: "decision_a",
        checkpointId: "checkpoint_final",
        status: "continue_allowed",
        selectedVerificationRecordIds: ["record_a", "record_optional"]
      },
      finalVerificationRecords: [record as never, optionalRecord as never]
    }));

    expect(output.output.attempt.candidates).toHaveLength(1);
    expect(output.output.attempt.candidates.map((candidate) => candidate.targetEvidenceId)).toEqual([
      "required_check"
    ]);
    expect(output.output.attempt.candidates[0]).toMatchObject({
      targetEvidenceId: "required_check",
      authority: "A0",
      sourceKind: "command",
      sourceIdentity: record.meta.stdoutPointer
    });
    expect(JSON.stringify(output.output)).not.toContain("npm test");
  });

  it("reuses identical durable bytes and rejects a partial store", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-"));
    try {
      const built = buildSupervisorAdmission(source());
      const bindingRecord = {
        runId: built.source.runId,
        manifestHash: built.source.manifestHash,
        normContextIdentity: built.source.normContextIdentity,
        profileSourceFingerprint: built.source.profileSourceFingerprint,
        completionClaimRecordId: null,
        completionCandidateIdentity: null,
        finalCheckpointId: null,
        finalGateId: null,
        finalGateDecisionId: null,
        finalObservationId: null,
        requiredVerificationRecordIds: built.eligibility.requiredVerificationRecordIds,
        sourceStateFingerprint: built.source.sourceStateFingerprint,
        attemptId: built.output.attempt.attemptId,
        resultId: built.output.result.resultId,
        auditId: built.output.audit.auditId,
        proofEvidence: false as const,
        proofTruth: false as const
      };
      const first = await storeSupervisorAdmissionRecord({
        runRoot,
        eligibility: built.eligibility,
        attempt: built.output.attempt,
        result: built.output.result,
        audit: built.output.audit,
        binding: bindingRecord
      });
      const second = await storeSupervisorAdmissionRecord({
        runRoot,
        eligibility: built.eligibility,
        attempt: built.output.attempt,
        result: built.output.result,
        audit: built.output.audit,
        binding: bindingRecord
      });
      expect(first).toMatchObject({ status: "ok", reused: false });
      expect(second).toMatchObject({ status: "ok", reused: true });
      expect(await loadSupervisorAdmissionRecords(runRoot, "run_admission")).toMatchObject({
        status: "ok",
        records: [{ attempt: { attemptId: built.output.attempt.attemptId } }]
      });
      await rm(join(runRoot, "supervisor-evidence-admissions", built.output.attempt.attemptId, "audit.json"));
      expect(await loadSupervisorAdmissionRecords(runRoot, "run_admission")).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_partial"
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("rejects an admission record copied under a different attempt directory", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-duplicate-"));
    try {
      const built = buildSupervisorAdmission(source());
      const bindingRecord = {
        runId: built.source.runId,
        manifestHash: built.source.manifestHash,
        normContextIdentity: built.source.normContextIdentity,
        profileSourceFingerprint: built.source.profileSourceFingerprint,
        completionClaimRecordId: null,
        completionCandidateIdentity: null,
        finalCheckpointId: null,
        finalGateId: null,
        finalGateDecisionId: null,
        finalObservationId: null,
        requiredVerificationRecordIds: built.eligibility.requiredVerificationRecordIds,
        sourceStateFingerprint: built.source.sourceStateFingerprint,
        attemptId: built.output.attempt.attemptId,
        resultId: built.output.result.resultId,
        auditId: built.output.audit.auditId,
        proofEvidence: false as const,
        proofTruth: false as const
      };
      await storeSupervisorAdmissionRecord({
        runRoot,
        eligibility: built.eligibility,
        attempt: built.output.attempt,
        result: built.output.result,
        audit: built.output.audit,
        binding: bindingRecord
      });
      const original = join(runRoot, "supervisor-evidence-admissions", built.output.attempt.attemptId);
      const duplicate = join(
        runRoot,
        "supervisor-evidence-admissions",
        `evidence_admission_attempt_${"f".repeat(64)}`
      );
      await cp(original, duplicate, { recursive: true });
      expect(await loadSupervisorAdmissionRecords(runRoot, "run_admission")).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_ambiguous"
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("rejects an oversized durable component before loading it", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-size-"));
    try {
      const built = buildSupervisorAdmission(source());
      const bindingRecord = {
        runId: built.source.runId,
        manifestHash: built.source.manifestHash,
        normContextIdentity: built.source.normContextIdentity,
        profileSourceFingerprint: built.source.profileSourceFingerprint,
        completionClaimRecordId: null,
        completionCandidateIdentity: null,
        finalCheckpointId: null,
        finalGateId: null,
        finalGateDecisionId: null,
        finalObservationId: null,
        requiredVerificationRecordIds: built.eligibility.requiredVerificationRecordIds,
        sourceStateFingerprint: built.source.sourceStateFingerprint,
        attemptId: built.output.attempt.attemptId,
        resultId: built.output.result.resultId,
        auditId: built.output.audit.auditId,
        proofEvidence: false as const,
        proofTruth: false as const
      };
      await storeSupervisorAdmissionRecord({
        runRoot,
        eligibility: built.eligibility,
        attempt: built.output.attempt,
        result: built.output.result,
        audit: built.output.audit,
        binding: bindingRecord
      });
      await appendFile(
        join(runRoot, "supervisor-evidence-admissions", built.output.attempt.attemptId, "audit.json"),
        " ".repeat(1_048_576)
      );
      expect(await loadSupervisorAdmissionRecords(runRoot, "run_admission")).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_invalid"
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("binds an available completion candidate even when its claim is absent", () => {
    const candidate = {
      runId: "run_admission",
      loopId: "loop_a",
      committedSequence: 2,
      roundStorageId: "round_a",
      roundNumber: 1,
      gateId: "gate_a",
      gateDecisionId: "decision_a",
      checkpointId: "checkpoint_final"
    } as const;
    const built = buildSupervisorAdmission(source({ completionCandidate: candidate }));
    expect(built.eligibility.completionCandidateIdentity).toBeTruthy();
    expect(built.eligibility.completionCandidateIdentity).not.toBeNull();
  });

  it("rejects a durably self-consistent record built with a different Supervisor policy", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-policy-"));
    try {
      const built = buildSupervisorAdmission(source());
      const policyBody = {
        allowedAuthorities: ["A0"] as const,
        maximumDeclaredEvidenceByteSize: EVIDENCE_ADMISSION_MAX_BYTE_SIZE
      };
      const alternatePolicy = validateEvidenceAdmissionPolicy({
        policyId: evidenceAdmissionPolicyIdentity(policyBody),
        ...policyBody
      });
      const alternateOutput = admitEvidence({
        policy: alternatePolicy,
        eligibility: {
          eligibilityId: built.eligibility.eligibilityId,
          eligible: built.eligibility.eligible,
          reasonIds: built.eligibility.reasonIds
        },
        candidates: []
      });
      const bindingRecord = {
        runId: built.source.runId,
        manifestHash: built.source.manifestHash,
        normContextIdentity: built.source.normContextIdentity,
        profileSourceFingerprint: built.source.profileSourceFingerprint,
        completionClaimRecordId: null,
        completionCandidateIdentity: null,
        finalCheckpointId: null,
        finalGateId: null,
        finalGateDecisionId: null,
        finalObservationId: null,
        requiredVerificationRecordIds: built.eligibility.requiredVerificationRecordIds,
        sourceStateFingerprint: built.source.sourceStateFingerprint,
        attemptId: alternateOutput.attempt.attemptId,
        resultId: alternateOutput.result.resultId,
        auditId: alternateOutput.audit.auditId,
        proofEvidence: false as const,
        proofTruth: false as const
      };

      expect(await storeSupervisorAdmissionRecord({
        runRoot,
        eligibility: built.eligibility,
        attempt: alternateOutput.attempt,
        result: alternateOutput.result,
        audit: alternateOutput.audit,
        binding: bindingRecord
      })).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_policy_mismatch"
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("fails closed when canonical bindings do not match the admission source", () => {
    const requiredMismatch = buildSupervisorAdmission(source({
      activeRunBinding: {
        ...binding(),
        requiredFinalCommandIds: ["different_required_check"]
      }
    }));
    expect(requiredMismatch.eligibility.reasonIds).toContain("active_run_binding_mismatch");

    const sourceWithObservation = source({
      completionClaim: {
        meta: {
          recordId: "claim_record",
          candidateIdentity: "a".repeat(64),
          loopId: "loop_a",
          committedSequence: 2,
          roundStorageId: "round_a",
          roundNumber: 1,
          gateId: "gate_a",
          gateDecisionId: "decision_a",
          checkpointId: "checkpoint_final",
          runId: "run_admission"
        }
      } as never,
      completionCandidate: {
        runId: "run_admission",
        loopId: "loop_a",
        committedSequence: 2,
        roundStorageId: "round_a",
        roundNumber: 1,
        gateId: "gate_a",
        gateDecisionId: "decision_a",
        checkpointId: "checkpoint_final"
      },
      finalObservation: {
        observationId: "observation_a",
        runId: "run_admission",
        manifestHash: "a".repeat(64),
        normContextIdentity: "b".repeat(64),
        completionClaimRecordId: "different_claim_record",
        candidateIdentity: "b".repeat(64),
        finalCheckpointId: "checkpoint_final",
        finalWorkspaceRevision: { headSha: "abcdef1", dirtyDiffHash: "1234567890abcdef" },
        finalGateId: "gate_a",
        finalVerificationRecordIds: [],
        eligibility: "eligible"
      } as never
    });
    const observationMismatch = buildSupervisorAdmission(sourceWithObservation);
    expect(observationMismatch.eligibility.reasonIds).toEqual(expect.arrayContaining([
      "final_observation_claim_mismatch",
      "final_observation_candidate_mismatch"
    ]));
  });

  it("rejects a source whose durable fingerprint no longer matches its content", () => {
    const mutated = buildSupervisorAdmission({
      ...source(),
      sourceStateFingerprint: "d".repeat(64)
    });
    expect(mutated.eligibility.reasonIds).toContain("source_state_fingerprint_mismatch");
  });

  it("excludes only the admission store from the bounded source fingerprint", () => {
    const fingerprint = {
      directories: [
        { path: "task", device: "1", inode: "2", mtimeNs: "3", ctimeNs: "4" },
        { path: "supervisor-evidence-admissions", device: "5", inode: "6", mtimeNs: "7", ctimeNs: "8" },
        { path: "supervisor-evidence-admissions/record", device: "9", inode: "10", mtimeNs: "11", ctimeNs: "12" }
      ],
      files: [
        { path: "task/task.json", device: "1", inode: "13", size: 4, hash: "a".repeat(64), mtimeNs: "14", ctimeNs: "15" },
        { path: "supervisor-evidence-admissions/record/audit.json", device: "5", inode: "16", size: 8, hash: "b".repeat(64), mtimeNs: "17", ctimeNs: "18" }
      ]
    };
    const changedAdmission = {
      ...fingerprint,
      files: fingerprint.files.map((file) => file.path.startsWith("supervisor")
        ? { ...file, hash: "c".repeat(64), size: 12 }
        : file)
    };
    const changedTask = {
      ...fingerprint,
      files: fingerprint.files.map((file) => file.path === "task/task.json"
        ? { ...file, hash: "d".repeat(64) }
        : file)
    };
    expect(supervisorAdmissionDurableSourceFingerprint(fingerprint)).toBe(
      supervisorAdmissionDurableSourceFingerprint(changedAdmission)
    );
    expect(supervisorAdmissionDurableSourceFingerprint(fingerprint)).not.toBe(
      supervisorAdmissionDurableSourceFingerprint(changedTask)
    );
  });
});
