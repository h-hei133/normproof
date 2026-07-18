import { createHash } from "node:crypto";
import { appendFile, cp, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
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
  replaySupervisorAdmission,
  supervisorAdmissionDurableSourceFingerprint,
  supervisorAdmissionSourceFromInput,
  type SupervisorAdmissionSource
} from "../../src/runtime/supervisor-evidence-admission/index.js";
import {
  loadSupervisorAdmissionRecords,
  selectCurrentSupervisorAdmission,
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
    confirmedWorkspaceRevision: { headSha: "abcdef1", dirtyDiffHash: "1234567890abcdef" },
    evidenceTargetPlan: {
      requiredEvidenceTargets: [
        { evidenceId: "unsupported_target", requiredAuthority: "A0" },
        { evidenceId: "verification_command", requiredAuthority: "A0" },
        { evidenceId: "verification_exit_code", requiredAuthority: "A0" },
        { evidenceId: "verification_output", requiredAuthority: "A0" }
      ],
      obligationRequirements: [
        {
          obligationId: "verification_required",
          requiredEvidenceIds: ["verification_command", "verification_exit_code", "verification_output"],
          requiredAuthority: "A0"
        }
      ],
      requiredFinalCommandIds: ["required_check"],
      commandMappings: [{ commandId: "required_check", argv: ["npm", "test"] }],
      fingerprint: "f".repeat(64)
    },
    durableSourceFingerprint: "e".repeat(64),
    ...overrides
  } as never);
}

function storeInput(runRoot: string, built: ReturnType<typeof buildSupervisorAdmission>) {
  const replayed = replaySupervisorAdmission(built.source);
  return {
    runRoot,
    source: built.source,
    eligibility: replayed.eligibility,
    attempt: replayed.attempt,
    result: replayed.result,
    audit: replayed.audit,
    binding: replayed.binding
  };
}

function loadRecords(runRoot: string, expectedSource: SupervisorAdmissionSource = source()) {
  return loadSupervisorAdmissionRecords(runRoot, expectedSource.runId, expectedSource);
}

function validRecordDirectory(seed: string): string {
  return `supervisor_admission_${createHash("sha256").update(seed).digest("hex")}`;
}

function aggregateRecord() {
  const hash = createHash("sha256").update("aggregate").digest("hex");
  const revision = { headSha: "abcdef1", dirtyDiffHash: "1234567890abcdef" };
  return {
    packet: {
      type: "normproof.verification_result",
      version: "2.1",
      runId: "run_admission",
      checkpointId: "checkpoint_final",
      commandId: "required_check",
      commandText: "hidden command",
      exitCode: 0,
      stdoutPointer: "verification/required_check/record_aggregate/stdout.txt",
      stderrPointer: "verification/required_check/record_aggregate/stderr.txt",
      truncated: false,
      durationMs: 1
    },
    meta: {
      recordId: "record_aggregate",
      createdAt: "2026-07-18T00:00:00.000Z",
      runId: "run_admission",
      checkpointId: "checkpoint_final",
      commandId: "required_check",
      checkpointWorkspaceRevision: revision,
      postExecutionWorkspaceRevision: revision,
      stale: false,
      resultPath: "verification/required_check/record_aggregate/result.json",
      stdoutPointer: "verification/required_check/record_aggregate/stdout.txt",
      stderrPointer: "verification/required_check/record_aggregate/stderr.txt",
      stdoutHash: hash,
      stderrHash: hash,
      stdoutByteSize: 9,
      stderrByteSize: 9,
      proofEvidence: false,
      proofTruth: false
    },
    resultPath: "verification/required_check/record_aggregate/result.json",
    metaPath: "verification/required_check/record_aggregate/meta.json"
  } as const;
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
    const reordered = buildSupervisorAdmission(source({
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
      finalVerificationRecords: [optionalRecord as never, record as never]
    }));

    expect(output.output.attempt.candidates).toHaveLength(3);
    expect(output.output.attempt.candidates.map((candidate) => candidate.targetEvidenceId)).toEqual([
      "verification_exit_code",
      "verification_command",
      "verification_output"
    ]);
    expect(output.output.attempt.candidates).toEqual(expect.arrayContaining([expect.objectContaining({
      authority: "A0",
      sourceKind: "command",
      hashStrategy: "sha256"
    })]));
    expect(output.output.attempt.candidates.map(({ targetEvidenceId }) => targetEvidenceId)).not.toContain(
      "required_check"
    );
    expect(output.output.attempt.candidates.map(({ targetEvidenceId }) => targetEvidenceId)).not.toContain(
      "unsupported_target"
    );
    expect(JSON.stringify(output.output)).not.toContain("npm test");
    expect(JSON.stringify(output.source)).not.toContain("npm test");
    expect(reordered.source).toEqual(output.source);
    expect(reordered.output).toEqual(output.output);
  });

  it("keeps multi-command candidates non-file-backed without one canonical aggregate leaf", () => {
    const base = source();
    const firstBase = aggregateRecord();
    const leafHash = createHash("sha256").update("proof leaf").digest("hex");
    const first = {
      ...firstBase,
      meta: {
        ...firstBase.meta,
        commandPointer: "verification/required_check/record_aggregate/command.txt",
        exitCodePointer: "verification/required_check/record_aggregate/exit-code.txt",
        commandHash: leafHash,
        exitCodeHash: leafHash,
        commandByteSize: 8,
        exitCodeByteSize: 1
      }
    } as const;
    const second = {
      ...first,
      packet: {
        ...first.packet,
        commandId: "second_check",
        stdoutPointer: "verification/second_check/record_second/stdout.txt",
        stderrPointer: "verification/second_check/record_second/stderr.txt"
      },
      meta: {
        ...first.meta,
        recordId: "record_second",
        commandId: "second_check",
        resultPath: "verification/second_check/record_second/result.json",
        stdoutPointer: "verification/second_check/record_second/stdout.txt",
        stderrPointer: "verification/second_check/record_second/stderr.txt",
        commandPointer: "verification/second_check/record_second/command.txt",
        exitCodePointer: "verification/second_check/record_second/exit-code.txt"
      },
      resultPath: "verification/second_check/record_second/result.json",
      metaPath: "verification/second_check/record_second/meta.json"
    } as const;
    const output = buildSupervisorAdmission(source({
      activeRunBinding: {
        ...base.activeRunBinding,
        allowedCommandIds: ["required_check", "second_check"],
        requiredFinalCommandIds: ["required_check", "second_check"]
      },
      evidenceTargetPlan: {
        ...base.evidenceTargetPlan,
        requiredFinalCommandIds: ["required_check", "second_check"],
        commandMappings: [
          { commandId: "required_check", argv: ["npm", "test"] },
          { commandId: "second_check", argv: ["npm", "run", "typecheck"] }
        ]
      },
      finalGate: {
        gateId: "gate_a",
        decisionId: "decision_a",
        checkpointId: "checkpoint_final",
        status: "continue_allowed",
        selectedVerificationRecordIds: ["record_aggregate", "record_second"]
      },
      finalVerificationRecords: [first as never, second as never]
    }));

    expect(output.output.attempt.candidates).toHaveLength(3);
    expect(output.output.attempt.candidates).toEqual(
      output.output.attempt.candidates.map((candidate) => ({
        ...candidate,
        normalizedPath: null,
        sourceKind: "command"
      }))
    );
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
        source: built.source,
        eligibility: built.eligibility,
        attempt: built.output.attempt,
        result: built.output.result,
        audit: built.output.audit,
        binding: replaySupervisorAdmission(built.source).binding
      });
      const second = await storeSupervisorAdmissionRecord({
        runRoot,
        source: built.source,
        eligibility: built.eligibility,
        attempt: built.output.attempt,
        result: built.output.result,
        audit: built.output.audit,
        binding: replaySupervisorAdmission(built.source).binding
      });
      expect(first).toMatchObject({ status: "ok", reused: false });
      expect(second).toMatchObject({ status: "ok", reused: true });
      expect(await loadRecords(runRoot, built.source)).toMatchObject({
        status: "ok",
        records: [{ attempt: { attemptId: built.output.attempt.attemptId } }]
      });
      await rm(join(runRoot, "supervisor-evidence-admissions", replaySupervisorAdmission(built.source).recordId, "audit.json"));
      expect(await loadRecords(runRoot, built.source)).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_partial"
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("rejects an over-capacity visible directory set before reading a record", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-capacity-load-"));
    try {
      const storeRoot = join(runRoot, "supervisor-evidence-admissions");
      await mkdir(storeRoot, { recursive: true });
      await Promise.all(Array.from({ length: 129 }, (_, index) =>
        mkdir(join(storeRoot, validRecordDirectory(`over-capacity-${index}`)))
      ));
      expect(await loadRecords(runRoot)).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_ambiguous"
      });
      expect((await loadRecords(runRoot) as { message: string }).message)
        .not.toContain("partial");
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("rejects a new record at capacity before creating staging", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-capacity-write-"));
    try {
      const storeRoot = join(runRoot, "supervisor-evidence-admissions");
      await mkdir(storeRoot, { recursive: true });
      await Promise.all(Array.from({ length: 128 }, (_, index) =>
        mkdir(join(storeRoot, validRecordDirectory(`full-${index}`)))
      ));
      const built = buildSupervisorAdmission(source());
      const recordId = replaySupervisorAdmission(built.source).recordId;
      const result = await storeSupervisorAdmissionRecord(storeInput(runRoot, built));
      expect(result).toMatchObject({ status: "failed", reason: "supervisor_admission_ambiguous" });
      expect(await readdir(storeRoot)).not.toContain(`.${recordId}.pending`);
      expect(await readdir(storeRoot)).not.toContain(recordId);
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("reuses an identical record at capacity without creating staging", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-capacity-reuse-"));
    try {
      const built = buildSupervisorAdmission(source());
      const recordId = replaySupervisorAdmission(built.source).recordId;
      const first = await storeSupervisorAdmissionRecord(storeInput(runRoot, built));
      expect(first).toMatchObject({ status: "ok", reused: false });
      const storeRoot = join(runRoot, "supervisor-evidence-admissions");
      await Promise.all(Array.from({ length: 127 }, (_, index) =>
        mkdir(join(storeRoot, validRecordDirectory(`fill-${index}`)))
      ));
      const reused = await storeSupervisorAdmissionRecord(storeInput(runRoot, built));
      expect(reused).toMatchObject({ status: "ok", reused: true });
      expect(await readdir(storeRoot)).not.toContain(`.${recordId}.pending`);
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("fails closed when capacity changes before publication", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-capacity-race-"));
    try {
      const storeRoot = join(runRoot, "supervisor-evidence-admissions");
      await mkdir(storeRoot, { recursive: true });
      await Promise.all(Array.from({ length: 127 }, (_, index) =>
        mkdir(join(storeRoot, validRecordDirectory(`race-${index}`)))
      ));
      const built = buildSupervisorAdmission(source());
      const recordId = replaySupervisorAdmission(built.source).recordId;
      const result = await storeSupervisorAdmissionRecord({
        ...storeInput(runRoot, built),
        beforePublish: async () => {
          await mkdir(join(storeRoot, validRecordDirectory("concurrent-record")));
          return { status: "ok" as const };
        }
      });
      expect(result).toMatchObject({ status: "failed", reason: "supervisor_admission_ambiguous" });
      expect(await readdir(storeRoot)).not.toContain(recordId);
      expect(await readdir(storeRoot)).not.toContain(`.${recordId}.pending`);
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
        source: built.source,
        eligibility: built.eligibility,
        attempt: built.output.attempt,
        result: built.output.result,
        audit: built.output.audit,
        binding: replaySupervisorAdmission(built.source).binding
      });
      const original = join(runRoot, "supervisor-evidence-admissions", replaySupervisorAdmission(built.source).recordId);
      const duplicate = join(
        runRoot,
        "supervisor-evidence-admissions",
        `supervisor_admission_${"f".repeat(64)}`
      );
      await cp(original, duplicate, { recursive: true });
      expect(await loadRecords(runRoot, built.source)).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_invalid"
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
        source: built.source,
        eligibility: built.eligibility,
        attempt: built.output.attempt,
        result: built.output.result,
        audit: built.output.audit,
        binding: replaySupervisorAdmission(built.source).binding
      });
      await appendFile(
        join(runRoot, "supervisor-evidence-admissions", replaySupervisorAdmission(built.source).recordId, "audit.json"),
        " ".repeat(1_048_576)
      );
      expect(await loadRecords(runRoot, built.source)).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_invalid"
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("rejects an abandoned staging directory during ordinary loading", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-staging-"));
    try {
      await mkdir(join(
        runRoot,
        "supervisor-evidence-admissions",
        `.supervisor_admission_${"a".repeat(64)}.pending`
      ), { recursive: true });
      expect(await loadRecords(runRoot)).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_ambiguous"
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
        source: built.source,
        eligibility: built.eligibility,
        attempt: alternateOutput.attempt,
        result: alternateOutput.result,
        audit: alternateOutput.audit,
        binding: bindingRecord as never
      })).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_policy_mismatch"
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("rejects a replayable-looking output that does not match its canonical source", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-replay-"));
    try {
      const canonical = buildSupervisorAdmission(source());
      const forged = buildSupervisorAdmission(source({ profileSourceConfirmed: false }));
      expect(await storeSupervisorAdmissionRecord({
        runRoot,
        source: canonical.source,
        eligibility: forged.eligibility,
        attempt: forged.output.attempt,
        result: forged.output.result,
        audit: forged.output.audit,
        binding: {
          runId: forged.source.runId,
          manifestHash: forged.source.manifestHash,
          normContextIdentity: forged.source.normContextIdentity,
          profileSourceFingerprint: forged.source.profileSourceFingerprint,
          completionClaimRecordId: null,
          completionCandidateIdentity: null,
          finalCheckpointId: null,
          finalGateId: null,
          finalGateDecisionId: null,
          finalObservationId: null,
          requiredVerificationRecordIds: forged.eligibility.requiredVerificationRecordIds,
          sourceStateFingerprint: forged.source.sourceStateFingerprint,
          attemptId: forged.output.attempt.attemptId,
          resultId: forged.output.result.resultId,
          auditId: forged.output.audit.auditId,
          proofEvidence: false,
          proofTruth: false
        }
      } as never)).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_source_mismatch"
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("selects only the exact current source while preserving replayable history", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-history-"));
    try {
      const oldBuilt = buildSupervisorAdmission(source({
        profileSourceConfirmed: false,
        confirmedWorkspaceRevision: {
          headSha: "7654321",
          dirtyDiffHash: "fedcba0987654321"
        }
      }));
      const currentBuilt = buildSupervisorAdmission(source());
      expect(await storeSupervisorAdmissionRecord(storeInput(runRoot, oldBuilt))).toMatchObject({ status: "ok" });
      expect(await loadRecords(runRoot, currentBuilt.source)).toMatchObject({
        status: "ok",
        records: [{ source: { sourceId: oldBuilt.source.sourceId } }]
      });
      const historical = await loadRecords(runRoot, currentBuilt.source);
      if (historical.status !== "ok") throw new Error(historical.message);
      expect(selectCurrentSupervisorAdmission(historical.records, currentBuilt.source)).toEqual({
        status: "ok",
        record: null,
        historicalRecordCount: 1
      });
      expect(await storeSupervisorAdmissionRecord(storeInput(runRoot, currentBuilt))).toMatchObject({ status: "ok" });
      const loaded = await loadRecords(runRoot, currentBuilt.source);
      if (loaded.status !== "ok") throw new Error(loaded.message);
      expect(selectCurrentSupervisorAdmission([...loaded.records].reverse(), currentBuilt.source)).toMatchObject({
        status: "ok",
        record: { source: { sourceId: currentBuilt.source.sourceId } },
        historicalRecordCount: 1
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it.each([
    ["manifest", (current: SupervisorAdmissionSource) => source({ manifestHash: "1".repeat(64) })],
    ["norm context", (current: SupervisorAdmissionSource) => source({ normContextIdentity: "2".repeat(64) })],
    ["profile selector", (current: SupervisorAdmissionSource) => source({ profileSelector: "other_profile" })],
    ["profile source identity", (current: SupervisorAdmissionSource) => source({ profileSourceIdentity: "other_source" })],
    ["profile source fingerprint", (current: SupervisorAdmissionSource) => source({ profileSourceFingerprint: "3".repeat(64) })],
    ["allowed commands", (current: SupervisorAdmissionSource) => source({
      activeRunBinding: { ...current.activeRunBinding, allowedCommandIds: ["other_check"] }
    })],
    ["required final commands", (current: SupervisorAdmissionSource) => source({
      activeRunBinding: { ...current.activeRunBinding, requiredFinalCommandIds: ["other_check"] }
    })],
    ["evidence target plan", (current: SupervisorAdmissionSource) => source({
      evidenceTargetPlan: {
        ...current.evidenceTargetPlan,
        requiredEvidenceTargets: [
          ...current.evidenceTargetPlan.requiredEvidenceTargets,
          { evidenceId: "other_evidence", requiredAuthority: "A0" }
        ]
      }
    })]
  ])("rejects historical admission with different %s", async (_name, historicalSource) => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-immutable-"));
    try {
      const current = source();
      const historical = buildSupervisorAdmission(historicalSource(current));
      expect(await storeSupervisorAdmissionRecord(storeInput(runRoot, historical))).toMatchObject({ status: "ok" });
      expect(await loadSupervisorAdmissionRecords(runRoot, current.runId, current)).toMatchObject({
        status: "failed",
        reason: "supervisor_admission_run_mismatch"
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("keeps staged records invisible when the workspace or durable source changes before publication", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-freshness-"));
    try {
      const built = buildSupervisorAdmission(source());
      expect(await storeSupervisorAdmissionRecord({
        ...storeInput(runRoot, built),
        beforePublish: async () => ({
          status: "failed" as const,
          reason: "supervisor_admission_source_changed",
          message: "changed"
        })
      })).toMatchObject({ status: "failed", reason: "supervisor_admission_source_changed" });
      expect(await loadRecords(runRoot, built.source)).toEqual({
        status: "ok",
        records: []
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("keeps an uncertain published record and returns unknown write after publication confirmation fails", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-post-publish-"));
    try {
      const built = buildSupervisorAdmission(source());
      expect(await storeSupervisorAdmissionRecord({
        ...storeInput(runRoot, built),
        afterPublish: async () => ({
          status: "failed" as const,
          reason: "supervisor_admission_current_record_mismatch",
          message: "changed after publication"
        })
      })).toMatchObject({ status: "failed", reason: "supervisor_admission_write_unknown" });
      const loaded = await loadRecords(runRoot, built.source);
      expect(loaded).toMatchObject({
        status: "ok",
        records: [{ recordId: replaySupervisorAdmission(built.source).recordId }]
      });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("returns unknown write when a published record is missing during final confirmation", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "supervisor-admission-missing-published-"));
    try {
      const built = buildSupervisorAdmission(source());
      const recordId = replaySupervisorAdmission(built.source).recordId;
      expect(await storeSupervisorAdmissionRecord({
        ...storeInput(runRoot, built),
        afterPublish: async () => {
          await rm(join(runRoot, "supervisor-evidence-admissions", recordId), {
            recursive: true,
            force: true
          });
          return { status: "ok" as const };
        }
      })).toMatchObject({ status: "failed", reason: "supervisor_admission_write_unknown" });
    } finally {
      await rm(runRoot, { recursive: true, force: true });
    }
  });

  it("changes verification aggregate identity for every bound metadata class", () => {
    const record = aggregateRecord();
    const candidates = (value: typeof record) => buildSupervisorAdmission(source({
      finalGate: {
        gateId: "gate_a",
        decisionId: "decision_a",
        checkpointId: value.meta.checkpointId,
        status: "continue_allowed",
        selectedVerificationRecordIds: [value.meta.recordId]
      },
      finalVerificationRecords: [value as never]
    })).output.attempt.candidates.map(({ candidateId }) => candidateId);
    const baseline = candidates(record);
    const changedRevision = { headSha: "fedcba9", dirtyDiffHash: "abcdef1234567890" };
    const variants = [
      { ...record, packet: { ...record.packet, commandId: "different_check" }, meta: { ...record.meta, commandId: "different_check" } },
      { ...record, packet: { ...record.packet, exitCode: 1 } },
      { ...record, meta: { ...record.meta, stdoutPointer: "verification/required_check/record_aggregate/other.txt" } },
      { ...record, meta: { ...record.meta, stdoutHash: "f".repeat(64) } },
      { ...record, meta: { ...record.meta, stdoutByteSize: 10 } },
      { ...record, packet: { ...record.packet, checkpointId: "checkpoint_other" }, meta: { ...record.meta, checkpointId: "checkpoint_other" } },
      { ...record, meta: { ...record.meta, postExecutionWorkspaceRevision: changedRevision } }
    ];
    for (const variant of variants) expect(candidates(variant as typeof record)).not.toEqual(baseline);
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
