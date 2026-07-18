import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EVIDENCE_ADMISSION_MAX_BYTE_SIZE,
  auditEvidenceAdmissionAttempt,
  evidenceAdmissionPolicyIdentity,
  evidenceAdmissionResultIdentity,
  validateEvidenceAdmissionOutputPair
} from "../../src/contracts/proof/evidence-admission/index.js";
import { admitEvidence } from "../../src/runtime/evidence-admission/index.js";

function candidate(overrides: Record<string, unknown> = {}) {
  return {
    candidateId: "candidate_a",
    targetEvidenceId: "test_evidence",
    sourceIdentity: "selected_read/item_a",
    normalizedPath: "test/results.json",
    authority: "A0",
    byteSize: 128,
    hashStrategy: "sha256",
    hashValue: "a".repeat(64),
    sourceKind: "filesystem",
    ...overrides
  };
}

const eligibility = {
  eligibilityId: "eligibility_a",
  eligible: true,
  reasonIds: []
};

function policy(
  allowedAuthorities: Array<"A0" | "A1"> = ["A0", "A1"],
  maximumDeclaredEvidenceByteSize = EVIDENCE_ADMISSION_MAX_BYTE_SIZE
) {
  const body = { allowedAuthorities, maximumDeclaredEvidenceByteSize };
  return {
    policyId: evidenceAdmissionPolicyIdentity(body),
    ...body
  };
}

describe("evidence admission runtime", () => {
  it("binds canonical policy eligibility and candidates into a stable attempt", () => {
    const candidates = [
      candidate({ candidateId: "candidate_z", targetEvidenceId: "z_evidence" }),
      candidate({ candidateId: "candidate_a", targetEvidenceId: "a_evidence" })
    ];
    const first = admitEvidence({ policy: policy(), eligibility, candidates });
    const reordered = admitEvidence({
      policy: policy(["A1", "A0"]),
      eligibility,
      candidates: [...candidates].reverse()
    });
    const changed = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [candidates[0], candidate({
        candidateId: "candidate_a",
        targetEvidenceId: "a_evidence",
        byteSize: 129
      })]
    });
    const changedPolicy = admitEvidence({
      policy: policy(["A0"], 1024),
      eligibility,
      candidates
    });
    const changedEligibility = admitEvidence({
      policy: policy(),
      eligibility: {
        eligibilityId: "eligibility_closed",
        eligible: false,
        reasonIds: ["workflow_not_ready"]
      },
      candidates
    });
    const changedCount = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [candidates[0]]
    });

    expect(first.attempt).toEqual(reordered.attempt);
    expect(first.attempt).toMatchObject({
      policy: policy(),
      eligibility,
      candidateCount: 2
    });
    expect(first.attempt.candidates.map((item) => item.candidateId)).toEqual([
      "candidate_a",
      "candidate_z"
    ]);
    expect(first.attempt.attemptId).toMatch(/^evidence_admission_attempt_[a-f0-9]{64}$/);
    expect(first.attempt.policyFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(first.attempt.eligibilityFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(first.attempt.candidateSetFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(changed.attempt.candidateSetFingerprint).not.toBe(first.attempt.candidateSetFingerprint);
    expect(changed.attempt.attemptId).not.toBe(first.attempt.attemptId);
    expect(changedPolicy.attempt.policyFingerprint).not.toBe(first.attempt.policyFingerprint);
    expect(changedEligibility.attempt.eligibilityFingerprint).not.toBe(
      first.attempt.eligibilityFingerprint
    );
    expect(changedCount.attempt.candidateCount).toBe(1);
    expect(changedCount.attempt.candidateSetFingerprint).not.toBe(
      first.attempt.candidateSetFingerprint
    );
  });

  it("uses canonical ordering for structurally valid identity failures", () => {
    const output = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [
        candidate({ candidateId: "\n", targetEvidenceId: "newline" }),
        candidate({ candidateId: " ", targetEvidenceId: "space" })
      ]
    });

    expect(output.attempt.candidates.map((item) => item.candidateId)).toEqual([" ", "\n"]);
    expect(output.result.rejectedEvidenceItems.every(
      (item) => item.reasonCodes.includes("identity_invalid")
    )).toBe(true);
    expect(output.audit).toMatchObject({ status: "passed", issueIds: [] });
  });

  it("binds the complete attempt into the result and validates the output pair", () => {
    const output = admitEvidence({
      policy: policy(["A0"], 1024),
      eligibility,
      candidates: [candidate()]
    });

    expect(output.result).toMatchObject({
      attemptId: output.attempt.attemptId,
      policyFingerprint: output.attempt.policyFingerprint,
      eligibilityId: eligibility.eligibilityId,
      eligibilityStatus: "eligible",
      eligibilityFingerprint: output.attempt.eligibilityFingerprint,
      candidateSetFingerprint: output.attempt.candidateSetFingerprint,
      candidateCount: 1
    });
    expect(auditEvidenceAdmissionAttempt(output.attempt, output.result)).toEqual(output.audit);
    expect(validateEvidenceAdmissionOutputPair(
      output.attempt,
      output.result,
      output.audit
    )).toEqual(output);
    expect(() => validateEvidenceAdmissionOutputPair(
      output.attempt,
      output.result,
      { ...output.audit, status: "failed" }
    )).toThrow(/supplied audit/i);
  });

  it("fails joint audit for tampered bindings and incomplete dispositions", () => {
    const output = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [
        candidate({ candidateId: "candidate_a", targetEvidenceId: "a_evidence" }),
        candidate({ candidateId: "candidate_b", targetEvidenceId: "b_evidence" })
      ]
    });
    const firstPointer = output.result.admittedEvidencePointers[0]!;

    expect(auditEvidenceAdmissionAttempt({
      ...output.attempt,
      attemptId: `evidence_admission_attempt_${"f".repeat(64)}`
    }, output.result).issueIds).toContain("attempt_identity_mismatch");
    expect(auditEvidenceAdmissionAttempt({
      ...output.attempt,
      policy: {
        ...output.attempt.policy,
        policyId: "policy_tampered"
      }
    }, output.result).issueIds).toContain("policy_identity_mismatch");
    expect(auditEvidenceAdmissionAttempt(output.attempt, {
      ...output.result,
      eligibilityStatus: "ineligible"
    }).issueIds).toContain("eligibility_status_mismatch");
    expect(auditEvidenceAdmissionAttempt(output.attempt, {
      ...output.result,
      eligibilityFingerprint: "f".repeat(64)
    }).issueIds).toContain("eligibility_fingerprint_mismatch");
    expect(auditEvidenceAdmissionAttempt(output.attempt, {
      ...output.result,
      policyFingerprint: "f".repeat(64)
    }).issueIds).toContain("policy_fingerprint_mismatch");
    expect(auditEvidenceAdmissionAttempt(output.attempt, {
      ...output.result,
      attemptId: `evidence_admission_attempt_${"f".repeat(64)}`
    }).issueIds).toContain("result_attempt_mismatch");
    expect(auditEvidenceAdmissionAttempt({
      ...output.attempt,
      candidateSetFingerprint: "f".repeat(64)
    }, output.result).issueIds).toContain("candidate_set_fingerprint_mismatch");
    expect(auditEvidenceAdmissionAttempt(output.attempt, {
      ...output.result,
      candidateCount: 1
    }).issueIds).toContain("candidate_count_mismatch");

    const unknownCandidate = auditEvidenceAdmissionAttempt(output.attempt, {
      ...output.result,
      admittedEvidencePointers: [{
        ...firstPointer,
        sourceCandidateId: "candidate_unknown"
      }]
    });
    expect(unknownCandidate.issueIds).toEqual(expect.arrayContaining([
      "unknown_bucket_candidate",
      "candidate_coverage_incomplete"
    ]));

    const duplicateDisposition = auditEvidenceAdmissionAttempt(output.attempt, {
      ...output.result,
      admittedEvidencePointers: [firstPointer, firstPointer]
    });
    expect(duplicateDisposition.issueIds).toContain("candidate_disposition_duplicate");

    const omittedCandidate = auditEvidenceAdmissionAttempt(output.attempt, {
      ...output.result,
      admittedEvidencePointers: [firstPointer]
    });
    expect(omittedCandidate.issueIds).toContain("candidate_coverage_incomplete");
  });

  it("recomputes candidate disposition and policy semantics from the attempt", () => {
    const policyRejected = admitEvidence({
      policy: policy([], 127),
      eligibility,
      candidates: [candidate()]
    });
    const admittedPointer = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [candidate()]
    }).result.admittedEvidencePointers[0]!;

    const policyMismatch = auditEvidenceAdmissionAttempt(policyRejected.attempt, {
      ...policyRejected.result,
      decision: "admitted",
      admittedEvidencePointers: [admittedPointer],
      rejectedEvidenceItems: [],
      issueIds: []
    });
    expect(policyMismatch.issueIds).toContain("candidate_disposition_mismatch");

    const metadataMismatch = auditEvidenceAdmissionAttempt(policyRejected.attempt, {
      ...policyRejected.result,
      rejectedEvidenceItems: [{
        ...policyRejected.result.rejectedEvidenceItems[0]!,
        reasonCodes: ["hash_metadata_missing"]
      }]
    });
    expect(metadataMismatch.issueIds).toContain("candidate_disposition_mismatch");
  });

  it("derives stable identities and sorted admitted and rejected buckets", () => {
    const input = {
      policy: policy(),
      eligibility,
      candidates: [
        candidate({ candidateId: "candidate_z", targetEvidenceId: "z_evidence" }),
        candidate({ candidateId: "candidate_a", targetEvidenceId: "a_evidence" }),
        candidate({
          candidateId: "candidate_bad",
          targetEvidenceId: "m_evidence",
          authority: "A4"
        })
      ]
    };
    const first = admitEvidence(input);
    const second = admitEvidence({ ...input, candidates: [...input.candidates].reverse() });

    expect(first).toEqual(second);
    expect(first.result.decision).toBe("partial");
    expect(first.result.admittedEvidencePointers.map((item) => item.targetEvidenceId)).toEqual([
      "a_evidence",
      "z_evidence"
    ]);
    expect(first.result.rejectedEvidenceItems.map((item) => item.targetEvidenceId)).toEqual([
      "m_evidence"
    ]);
    expect(first.audit).toMatchObject({ status: "passed", issueIds: [] });
    expect(first.result.resultId).toMatch(/^evidence_admission_[a-f0-9]{64}$/);
    expect(first.audit.auditId).toMatch(/^evidence_admission_audit_[a-f0-9]{64}$/);
  });

  it("rejects an ineligible attempt without treating eligibility as evidence", () => {
    const output = admitEvidence({
      policy: policy(),
      eligibility: {
        eligibilityId: "eligibility_closed",
        eligible: false,
        reasonIds: ["final_observation_missing"]
      },
      candidates: [candidate()]
    });
    expect(output.result).toMatchObject({ decision: "ineligible" });
    expect(output.result.admittedEvidencePointers).toEqual([]);
    expect(output.result.rejectedEvidenceItems[0]).toMatchObject({
      reasonCodes: ["admission_ineligible"]
    });
    expect(JSON.stringify({ result: output.result, audit: output.audit })).not.toContain(
      "final_observation_missing"
    );
  });

  it("distinguishes an eligible empty attempt from an ineligible empty attempt", () => {
    const eligibleEmpty = admitEvidence({ policy: policy(), eligibility, candidates: [] });
    const ineligibleEmpty = admitEvidence({
      policy: policy(),
      eligibility: {
        eligibilityId: "eligibility_closed",
        eligible: false,
        reasonIds: ["workflow_not_ready"]
      },
      candidates: []
    });

    expect(eligibleEmpty.result).toMatchObject({
      decision: "rejected",
      issueIds: ["no_candidates"]
    });
    expect(eligibleEmpty.audit).toMatchObject({
      status: "passed",
      issueIds: ["no_candidates"]
    });
    expect(ineligibleEmpty.result).toMatchObject({ decision: "ineligible", issueIds: [] });
  });

  it("audits both directions of empty-attempt decision tampering from attempt eligibility", () => {
    const eligibleEmpty = admitEvidence({ policy: policy(), eligibility, candidates: [] });
    const eligibleTamperedBody = {
      ...eligibleEmpty.result,
      decision: "ineligible" as const
    };
    const eligibleTampered = {
      ...eligibleTamperedBody,
      resultId: "placeholder"
    };
    const eligibleResultId = evidenceAdmissionResultIdentity(eligibleTamperedBody);

    const ineligibleEmpty = admitEvidence({
      policy: policy(),
      eligibility: {
        eligibilityId: "eligibility_closed",
        eligible: false,
        reasonIds: ["workflow_not_ready"]
      },
      candidates: []
    });
    const ineligibleTamperedBody = {
      ...ineligibleEmpty.result,
      decision: "rejected" as const,
      issueIds: ["no_candidates" as const]
    };
    const ineligibleResultId = evidenceAdmissionResultIdentity(ineligibleTamperedBody);

    expect(auditEvidenceAdmissionAttempt(eligibleEmpty.attempt, {
      ...eligibleTampered,
      resultId: eligibleResultId
    })).toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["decision_bucket_mismatch"])
    });
    expect(auditEvidenceAdmissionAttempt(ineligibleEmpty.attempt, {
      ...ineligibleTamperedBody,
      resultId: ineligibleResultId
    })).toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["decision_bucket_mismatch", "result_issue_mismatch"])
    });
  });

  it("canonicalizes eligibility reason order across the complete output", () => {
    const first = admitEvidence({
      policy: policy(),
      eligibility: { eligibilityId: "eligibility_blocked", eligible: false, reasonIds: ["z_reason", "a_reason"] },
      candidates: []
    });
    const second = admitEvidence({
      policy: policy(),
      eligibility: { eligibilityId: "eligibility_blocked", eligible: false, reasonIds: ["a_reason", "z_reason"] },
      candidates: []
    });

    expect(first).toEqual(second);
    expect(first.attempt.eligibility.reasonIds).toEqual(["a_reason", "z_reason"]);
  });

  it("enforces authority, source kind, hash, size, path, and identity metadata", () => {
    const output = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [
        candidate({ candidateId: "authority_bad", targetEvidenceId: "a", authority: "A3" }),
        candidate({ candidateId: "claim_bad", targetEvidenceId: "b", sourceKind: "claim_metadata", normalizedPath: null }),
        candidate({ candidateId: "hash_bad", targetEvidenceId: "c", hashStrategy: "none", hashValue: "" }),
        candidate({ candidateId: "size_bad", targetEvidenceId: "d", byteSize: -1 }),
        candidate({ candidateId: "size_large", targetEvidenceId: "h", byteSize: 67_108_865 }),
        candidate({ candidateId: "size_fraction", targetEvidenceId: "i", byteSize: 1.5 }),
        candidate({ candidateId: "size_unsafe", targetEvidenceId: "j", byteSize: Number.MAX_VALUE }),
        candidate({ candidateId: "path_bad", targetEvidenceId: "e", normalizedPath: "../secret" }),
        candidate({ candidateId: "", targetEvidenceId: "f" }),
        candidate({ candidateId: "source_bad", targetEvidenceId: "g", sourceIdentity: "selected_read//item" })
      ]
    });
    const reasons = new Map(output.result.rejectedEvidenceItems.map(
      (item) => [item.targetEvidenceId, item.reasonCodes]
    ));
    expect(reasons.get("a")).toContain("authority_not_allowed");
    expect(reasons.get("b")).toContain("source_kind_not_admissible");
    expect(reasons.get("c")).toContain("hash_metadata_missing");
    expect(reasons.get("d")).toContain("byte_size_invalid");
    expect(reasons.get("h")).toContain("byte_size_invalid");
    expect(reasons.get("i")).toContain("byte_size_invalid");
    expect(reasons.get("j")).toContain("byte_size_invalid");
    expect(reasons.get("e")).toContain("path_invalid");
    expect(reasons.get("f")).toContain("identity_invalid");
    expect(reasons.get("g")).toContain("identity_invalid");
    expect(output.result.admittedEvidencePointers).toEqual([]);
  });

  it("does not let claim or process metadata replace stronger authority", () => {
    const output = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [
        candidate({ candidateId: "claim_a0", targetEvidenceId: "claim", sourceKind: "claim_metadata", normalizedPath: null }),
        candidate({ candidateId: "process_a0", targetEvidenceId: "process", sourceKind: "process_metadata", normalizedPath: null }),
        candidate({ candidateId: "task_a1", targetEvidenceId: "task", authority: "A1", sourceKind: "task", normalizedPath: null })
      ]
    });
    expect(output.result.admittedEvidencePointers.map((item) => item.targetEvidenceId)).toEqual([
      "task"
    ]);
    expect(output.result.rejectedEvidenceItems).toHaveLength(2);
  });

  it("preserves A0 and A1 admission for admissible source metadata", () => {
    const output = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [
        candidate({ candidateId: "file_a1", targetEvidenceId: "file", authority: "A1" }),
        candidate({ candidateId: "task_a0", targetEvidenceId: "task", sourceKind: "task", normalizedPath: null })
      ]
    });
    expect(output.result.admittedEvidencePointers.map((item) => item.targetEvidenceId)).toEqual([
      "file",
      "task"
    ]);
  });

  it("enforces the neutral authority and byte-size policy", () => {
    const a0Only = admitEvidence({
      policy: policy(["A0"]),
      eligibility,
      candidates: [
        candidate({ candidateId: "candidate_a0", targetEvidenceId: "a0" }),
        candidate({ candidateId: "candidate_a1", targetEvidenceId: "a1", authority: "A1" })
      ]
    });
    expect(a0Only.result.admittedEvidencePointers.map((item) => item.targetEvidenceId)).toEqual(["a0"]);
    expect(a0Only.result.rejectedEvidenceItems[0]).toMatchObject({
      targetEvidenceId: "a1",
      reasonCodes: ["authority_not_allowed"]
    });

    const a1Only = admitEvidence({
      policy: policy(["A1"]),
      eligibility,
      candidates: [candidate({ authority: "A1" })]
    });
    expect(a1Only.result.decision).toBe("admitted");

    const none = admitEvidence({
      policy: policy([]),
      eligibility,
      candidates: [candidate()]
    });
    expect(none.result.rejectedEvidenceItems[0]!.reasonCodes).toEqual(["authority_not_allowed"]);

    const bounded = admitEvidence({
      policy: policy(["A0"], 127),
      eligibility,
      candidates: [candidate()]
    });
    expect(bounded.result.rejectedEvidenceItems[0]!.reasonCodes).toEqual(["byte_size_invalid"]);
  });

  it("rejects duplicate candidate input and settles every target conflict", () => {
    const exact = candidate();
    expect(() => admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [exact, { ...exact }]
    })).toThrow(/unique candidate identities/);

    expect(() => admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [candidate(), candidate({ hashValue: "b".repeat(64) })]
    })).toThrow(/unique candidate identities/);

    const targetConflict = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [candidate(), candidate({ candidateId: "candidate_b", sourceIdentity: "selected_read/item_b" })]
    });
    expect(targetConflict.result.rejectedEvidenceItems).toHaveLength(2);
    expect(targetConflict.result.rejectedEvidenceItems.every(
      (item) => item.disposition === "rejected"
        && item.reasonCodes.includes("target_evidence_conflict")
    )).toBe(true);
    expect(targetConflict.result.admittedEvidencePointers).toEqual([]);
    expect(targetConflict.audit).toMatchObject({ status: "passed", issueIds: [] });
  });

  it("returns recursively immutable validated results", () => {
    const output = admitEvidence({ policy: policy(), eligibility, candidates: [candidate()] });
    expect(Object.isFrozen(output)).toBe(true);
    expect(Object.isFrozen(output.result)).toBe(true);
    expect(Object.isFrozen(output.result.admittedEvidencePointers)).toBe(true);
    expect(Object.isFrozen(output.result.admittedEvidencePointers[0])).toBe(true);
    expect(() => output.result.admittedEvidencePointers.push(output.result.admittedEvidencePointers[0]!)).toThrow();
  });

  it("audits bucket identity, order, uniqueness, and eligibility independently", () => {
    const admitted = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [
        candidate({ candidateId: "candidate_a", targetEvidenceId: "a_evidence" }),
        candidate({ candidateId: "candidate_z", targetEvidenceId: "z_evidence" })
      ]
    });
    const rejected = admitEvidence({
      policy: policy(),
      eligibility,
      candidates: [
        candidate({ candidateId: "candidate_a", targetEvidenceId: "a_evidence", authority: "A3" }),
        candidate({ candidateId: "candidate_z", targetEvidenceId: "z_evidence", authority: "A3" })
      ]
    });

    const reversedAdmitted = auditEvidenceAdmissionAttempt(admitted.attempt, {
      ...admitted.result,
      admittedEvidencePointers: [...admitted.result.admittedEvidencePointers].reverse()
    });
    expect(reversedAdmitted).toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["admitted_pointer_order_invalid"])
    });

    const reversedRejected = auditEvidenceAdmissionAttempt(rejected.attempt, {
      ...rejected.result,
      rejectedEvidenceItems: [...rejected.result.rejectedEvidenceItems].reverse()
    });
    expect(reversedRejected).toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["rejected_item_order_invalid"])
    });

    const duplicateAdmitted = auditEvidenceAdmissionAttempt(admitted.attempt, {
      ...admitted.result,
      admittedEvidencePointers: [
        admitted.result.admittedEvidencePointers[0],
        admitted.result.admittedEvidencePointers[0]
      ]
    });
    expect(duplicateAdmitted.issueIds).toEqual(expect.arrayContaining([
      "admitted_pointer_identity_duplicate",
      "candidate_identity_duplicate",
      "target_identity_duplicate"
    ]));

    const duplicateRejected = auditEvidenceAdmissionAttempt(rejected.attempt, {
      ...rejected.result,
      rejectedEvidenceItems: [
        rejected.result.rejectedEvidenceItems[0],
        rejected.result.rejectedEvidenceItems[0]
      ]
    });
    expect(duplicateRejected.issueIds).toEqual(expect.arrayContaining([
      "rejection_identity_duplicate",
      "candidate_identity_duplicate",
      "target_identity_duplicate"
    ]));

    const inconsistentEligibility = auditEvidenceAdmissionAttempt(admitted.attempt, {
      ...admitted.result,
      decision: "ineligible"
    });
    expect(inconsistentEligibility.issueIds).toEqual(expect.arrayContaining([
      "decision_bucket_mismatch",
      "eligibility_bucket_mismatch"
    ]));

    const badRejectionIdentity = auditEvidenceAdmissionAttempt(rejected.attempt, {
      ...rejected.result,
      rejectedEvidenceItems: [{
        ...rejected.result.rejectedEvidenceItems[0]!,
        rejectionId: `evidence_rejection_${"f".repeat(64)}`
      }]
    });
    expect(badRejectionIdentity.issueIds).toContain("rejection_identity_mismatch");
  });

  it("derives the canonical result hash from validated result content", () => {
    const output = admitEvidence({ policy: policy(), eligibility, candidates: [candidate()] });
    const expectedHash = createHash("sha256")
      .update(JSON.stringify(output.result))
      .digest("hex");
    const reordered = auditEvidenceAdmissionAttempt(output.attempt, {
      proofBoundary: output.result.proofBoundary,
      issueIds: output.result.issueIds,
      rejectedEvidenceItems: output.result.rejectedEvidenceItems,
      admittedEvidencePointers: output.result.admittedEvidencePointers,
      decision: output.result.decision,
      candidateCount: output.result.candidateCount,
      candidateSetFingerprint: output.result.candidateSetFingerprint,
      eligibilityFingerprint: output.result.eligibilityFingerprint,
      eligibilityStatus: output.result.eligibilityStatus,
      eligibilityId: output.result.eligibilityId,
      policyFingerprint: output.result.policyFingerprint,
      attemptId: output.result.attemptId,
      resultId: output.result.resultId
    });

    expect(output.audit.canonicalResultHash).toBe(expectedHash);
    expect(reordered).toEqual(output.audit);
  });

  it("has no file, command, RunInputs, evaluation, or artifact side effects", async () => {
    const before = { runId: "run_baseline", taskText: "unchanged", taskAllowsMutation: true, evidences: {} };
    const snapshot = JSON.stringify(before);
    admitEvidence({ policy: policy(), eligibility, candidates: [candidate()] });
    expect(JSON.stringify(before)).toBe(snapshot);

    const source = await readFile(resolve("src/runtime/evidence-admission/index.ts"), "utf8");
    expect(source).not.toMatch(/node:fs|node:child_process|RunInputs|evaluateProof|verdict|ledger|writeFile|publish|retry|poll/i);
    expect(source).not.toContain("localeCompare");
  });
});
