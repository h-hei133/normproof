import { describe, expect, it } from "vitest";
import {
  EVIDENCE_ADMISSION_MAX_BYTE_SIZE,
  auditEvidenceAdmissionAttempt,
  evidenceAdmissionAttemptIdentity,
  evidenceAdmissionCandidateSetFingerprint,
  evidenceAdmissionEligibilityFingerprint,
  evidenceAdmissionPolicyFingerprint,
  evidenceAdmissionPolicyIdentity,
  evidenceAdmissionProofBoundary,
  evidenceAdmissionResultIdentity,
  validateEvidenceAdmissionAttempt,
  validateEvidenceAdmissionAudit,
  validateEvidenceAdmissionEligibility,
  validateEvidenceAdmissionPolicy,
  validateEvidenceAdmissionResult,
  validateEvidenceCandidate
} from "../../src/contracts/proof/evidence-admission/index.js";
import {
  validateEvidenceAdmissionEligibility as validateCentralEligibility
} from "../../src/contracts/index.js";

const candidate = {
  candidateId: "candidate_a",
  targetEvidenceId: "test_evidence",
  sourceIdentity: "selected_read/item_a",
  normalizedPath: "test/results.json",
  authority: "A0",
  byteSize: 128,
  hashStrategy: "sha256",
  hashValue: "a".repeat(64),
  sourceKind: "filesystem"
} as const;

const eligibility = {
  eligibilityId: "eligibility_a",
  eligible: true,
  reasonIds: []
};

const policyBody = {
  allowedAuthorities: ["A0", "A1"] as Array<"A0" | "A1">,
  maximumDeclaredEvidenceByteSize: EVIDENCE_ADMISSION_MAX_BYTE_SIZE
};
const policy = {
  policyId: evidenceAdmissionPolicyIdentity(policyBody),
  ...policyBody
};
const attemptBody = {
  policy,
  eligibility,
  candidates: [candidate],
  policyFingerprint: evidenceAdmissionPolicyFingerprint(policy),
  eligibilityFingerprint: evidenceAdmissionEligibilityFingerprint(eligibility),
  candidateSetFingerprint: evidenceAdmissionCandidateSetFingerprint([candidate]),
  candidateCount: 1
};
const attempt = {
  attemptId: evidenceAdmissionAttemptIdentity(attemptBody),
  ...attemptBody
};

describe("evidence admission contracts", () => {
  it("validates a deterministic neutral policy with a bounded authority set", () => {
    const policyBody = {
      allowedAuthorities: ["A1", "A0"],
      maximumDeclaredEvidenceByteSize: 1024
    } as const;
    const policy = validateEvidenceAdmissionPolicy({
      policyId: evidenceAdmissionPolicyIdentity(policyBody),
      ...policyBody
    });

    expect(policy).toEqual({
      policyId: evidenceAdmissionPolicyIdentity({
        allowedAuthorities: ["A0", "A1"],
        maximumDeclaredEvidenceByteSize: 1024
      }),
      allowedAuthorities: ["A0", "A1"],
      maximumDeclaredEvidenceByteSize: 1024
    });
    expect(evidenceAdmissionPolicyFingerprint(policy)).toMatch(/^[a-f0-9]{64}$/);
    expect(validateEvidenceAdmissionPolicy({
      policyId: evidenceAdmissionPolicyIdentity({
        allowedAuthorities: [],
        maximumDeclaredEvidenceByteSize: 1
      }),
      allowedAuthorities: [],
      maximumDeclaredEvidenceByteSize: 1
    }).allowedAuthorities).toEqual([]);
    expect(() => validateEvidenceAdmissionPolicy({
      policyId: "policy_invalid",
      allowedAuthorities: ["A2"],
      maximumDeclaredEvidenceByteSize: 1
    })).toThrow(/allowedAuthorities/);
    expect(() => validateEvidenceAdmissionPolicy({
      policyId: "policy_invalid",
      allowedAuthorities: ["A0", "A0"],
      maximumDeclaredEvidenceByteSize: 1
    })).toThrow(/unique/);
    expect(() => validateEvidenceAdmissionPolicy({
      policyId: "policy_invalid",
      allowedAuthorities: ["A0"],
      maximumDeclaredEvidenceByteSize: EVIDENCE_ADMISSION_MAX_BYTE_SIZE + 1
    })).toThrow(/maximumDeclaredEvidenceByteSize/);
  });

  it("validates eligible and ineligible attempts through both contract barrels", () => {
    const eligible = {
      eligibilityId: "eligibility_a",
      eligible: true,
      reasonIds: []
    };
    expect(validateEvidenceAdmissionEligibility(eligible)).toEqual(eligible);
    expect(validateCentralEligibility(eligible)).toEqual(eligible);
    expect(validateEvidenceAdmissionEligibility({
      eligibilityId: "eligibility_b",
      eligible: false,
      reasonIds: ["final_observation_missing"]
    })).toMatchObject({ eligible: false });
    expect(() => validateEvidenceAdmissionEligibility({
      eligibilityId: "",
      eligible: true,
      reasonIds: []
    })).toThrow(/eligibilityId/);
    expect(() => validateEvidenceAdmissionEligibility({
      eligibilityId: "eligibility_c",
      eligible: false,
      reasonIds: [""]
    })).toThrow(/reasonIds/);
  });

  it("uses canonical eligibility reasons for attempt identity and validation", () => {
    const firstEligibility = {
      eligibilityId: "eligibility_blocked",
      eligible: false,
      reasonIds: ["z_reason", "a_reason"]
    };
    const secondEligibility = {
      ...firstEligibility,
      reasonIds: ["a_reason", "z_reason"]
    };
    const firstBody = {
      ...attemptBody,
      eligibility: firstEligibility,
      eligibilityFingerprint: evidenceAdmissionEligibilityFingerprint(firstEligibility)
    };
    const secondBody = {
      ...attemptBody,
      eligibility: secondEligibility,
      eligibilityFingerprint: evidenceAdmissionEligibilityFingerprint(secondEligibility)
    };

    expect(evidenceAdmissionAttemptIdentity(firstBody)).toBe(
      evidenceAdmissionAttemptIdentity(secondBody)
    );
    expect(validateEvidenceAdmissionAttempt({
      attemptId: evidenceAdmissionAttemptIdentity(firstBody),
      ...firstBody
    }).eligibility.reasonIds).toEqual(["a_reason", "z_reason"]);
  });

  it("accepts bounded candidate metadata and rejects raw content or callbacks", () => {
    expect(EVIDENCE_ADMISSION_MAX_BYTE_SIZE).toBe(67_108_864);
    expect(validateEvidenceCandidate(candidate)).toEqual(candidate);
    expect(() => validateEvidenceCandidate({ ...candidate, rawContent: "secret" })).toThrow(
      /forbidden field/i
    );
    expect(() => validateEvidenceCandidate({ ...candidate, execute: () => undefined })).toThrow(
      /forbidden field/i
    );
  });

  it("keeps every proof-boundary capability false", () => {
    expect(Object.values(evidenceAdmissionProofBoundary())).not.toContain(true);
  });

  it("validates deterministic result and audit shapes", () => {
    const proofBoundary = evidenceAdmissionProofBoundary();
    const result = {
      resultId: `evidence_admission_${"b".repeat(64)}`,
      attemptId: `evidence_admission_attempt_${"a".repeat(64)}`,
      policyFingerprint: "1".repeat(64),
      eligibilityId: "eligibility_a",
      eligibilityStatus: "eligible",
      eligibilityFingerprint: "2".repeat(64),
      candidateSetFingerprint: "3".repeat(64),
      candidateCount: 1,
      decision: "rejected",
      admittedEvidencePointers: [],
      rejectedEvidenceItems: [{
        disposition: "rejected",
        rejectionId: `evidence_rejection_${"c".repeat(64)}`,
        candidateId: "candidate_a",
        targetEvidenceId: "test_evidence",
        sourceIdentity: "selected_read/item_a",
        reasonCodes: ["authority_not_allowed"]
      }],
      issueIds: [],
      proofBoundary
    };
    expect(validateEvidenceAdmissionResult(result)).toEqual(result);
    expect(validateEvidenceAdmissionAudit({
      auditId: `evidence_admission_audit_${"d".repeat(64)}`,
      attemptId: result.attemptId,
      resultId: result.resultId,
      status: "passed",
      canonicalResultHash: "e".repeat(64),
      admittedPointerIds: [],
      rejectedItemIds: [result.rejectedEvidenceItems[0]!.rejectionId],
      issueIds: [],
      proofBoundary
    })).toMatchObject({ status: "passed" });
  });

  it("fails audit for independently detected semantic inconsistencies", () => {
    const audit = auditEvidenceAdmissionAttempt(attempt, {
      resultId: `evidence_admission_${"b".repeat(64)}`,
      attemptId: `evidence_admission_attempt_${"a".repeat(64)}`,
      policyFingerprint: "1".repeat(64),
      eligibilityId: "eligibility_a",
      eligibilityStatus: "eligible",
      eligibilityFingerprint: "2".repeat(64),
      candidateSetFingerprint: "3".repeat(64),
      candidateCount: 1,
      decision: "admitted",
      admittedEvidencePointers: [{
        disposition: "admitted",
        admittedEvidencePointerId: `evidence_pointer_${"c".repeat(64)}`,
        sourceCandidateId: "candidate_a",
        targetEvidenceId: "test_evidence",
        sourceIdentity: "selected_read/item_a",
        normalizedPath: "../outside",
        authority: "A3",
        byteSize: 67_108_865,
        hashStrategy: "sha256",
        hashValue: "ABC",
        sourceKind: "claim_metadata"
      }],
      rejectedEvidenceItems: [],
      issueIds: [],
      proofBoundary: evidenceAdmissionProofBoundary()
    });

    expect(audit.status).toBe("failed");
    expect(audit.issueIds).toEqual(expect.arrayContaining([
      "result_identity_mismatch",
      "admitted_pointer_identity_mismatch",
      "admitted_authority_invalid",
      "admitted_source_kind_invalid",
      "admitted_hash_invalid",
      "admitted_byte_size_invalid",
      "admitted_path_invalid"
    ]));
  });

  it("reports unsafe proof-boundary flags instead of trusting them", () => {
    const audit = auditEvidenceAdmissionAttempt(attempt, {
      resultId: `evidence_admission_${"b".repeat(64)}`,
      attemptId: `evidence_admission_attempt_${"a".repeat(64)}`,
      policyFingerprint: "1".repeat(64),
      eligibilityId: "eligibility_a",
      eligibilityStatus: "eligible",
      eligibilityFingerprint: "2".repeat(64),
      candidateSetFingerprint: "3".repeat(64),
      candidateCount: 0,
      decision: "rejected",
      admittedEvidencePointers: [],
      rejectedEvidenceItems: [],
      issueIds: ["no_candidates"],
      proofBoundary: {
        ...evidenceAdmissionProofBoundary(),
        canWriteLedger: true
      }
    });

    expect(audit).toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["proof_boundary_invalid"])
    });
  });

  it("binds empty-candidate decision and issue ids to attempt eligibility", () => {
    const ineligibleEligibility = {
      eligibilityId: "eligibility_ineligible",
      eligible: false,
      reasonIds: ["source_not_ready"]
    };
    const ineligibleAttemptBody = {
      policy,
      eligibility: ineligibleEligibility,
      candidates: [],
      policyFingerprint: evidenceAdmissionPolicyFingerprint(policy),
      eligibilityFingerprint: evidenceAdmissionEligibilityFingerprint(ineligibleEligibility),
      candidateSetFingerprint: evidenceAdmissionCandidateSetFingerprint([]),
      candidateCount: 0
    };
    const ineligibleAttempt = {
      attemptId: evidenceAdmissionAttemptIdentity(ineligibleAttemptBody),
      ...ineligibleAttemptBody
    };
    const resultBody = {
      attemptId: ineligibleAttempt.attemptId,
      policyFingerprint: ineligibleAttempt.policyFingerprint,
      eligibilityId: ineligibleEligibility.eligibilityId,
      eligibilityStatus: "ineligible" as const,
      eligibilityFingerprint: ineligibleAttempt.eligibilityFingerprint,
      candidateSetFingerprint: ineligibleAttempt.candidateSetFingerprint,
      candidateCount: 0,
      decision: "ineligible" as const,
      admittedEvidencePointers: [],
      rejectedEvidenceItems: [],
      issueIds: [],
      proofBoundary: evidenceAdmissionProofBoundary()
    };
    const validResult = {
      resultId: evidenceAdmissionResultIdentity(resultBody),
      ...resultBody
    };
    expect(auditEvidenceAdmissionAttempt(ineligibleAttempt, validResult)).toMatchObject({ status: "passed" });

    const resultTamperedBody = {
      ...resultBody,
      decision: "rejected" as const,
      issueIds: ["no_candidates"] as ["no_candidates"]
    };
    const resultTampered = {
      resultId: evidenceAdmissionResultIdentity(resultTamperedBody),
      ...resultTamperedBody
    };
    expect(auditEvidenceAdmissionAttempt(ineligibleAttempt, resultTampered)).toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["decision_bucket_mismatch", "eligibility_bucket_mismatch", "result_issue_mismatch"])
    });

    const eligibleEligibility = { eligibilityId: "eligibility_a", eligible: true, reasonIds: [] };
    const eligibleAttemptBody = {
      ...ineligibleAttemptBody,
      eligibility: eligibleEligibility,
      eligibilityFingerprint: evidenceAdmissionEligibilityFingerprint(eligibleEligibility)
    };
    const eligibleAttempt = {
      attemptId: evidenceAdmissionAttemptIdentity(eligibleAttemptBody),
      ...eligibleAttemptBody
    };
    const attemptTamperedResultBody = {
      ...resultBody,
      attemptId: eligibleAttempt.attemptId,
      eligibilityId: eligibleEligibility.eligibilityId,
      eligibilityStatus: "eligible" as const,
      eligibilityFingerprint: eligibleAttempt.eligibilityFingerprint,
      decision: "rejected" as const,
      issueIds: ["no_candidates"] as ["no_candidates"]
    };
    const attemptTamperedResult = {
      resultId: evidenceAdmissionResultIdentity(attemptTamperedResultBody),
      ...attemptTamperedResultBody
    };
    expect(auditEvidenceAdmissionAttempt(eligibleAttempt, attemptTamperedResult)).toMatchObject({ status: "passed" });
    const attemptTampered = {
      ...eligibleAttempt,
      eligibility: ineligibleEligibility,
      eligibilityFingerprint: ineligibleAttempt.eligibilityFingerprint
    };
    expect(auditEvidenceAdmissionAttempt(attemptTampered, attemptTamperedResult)).toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["attempt_identity_mismatch", "eligibility_status_mismatch"])
    });
  });
});
