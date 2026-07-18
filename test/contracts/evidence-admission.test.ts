import { describe, expect, it } from "vitest";
import {
  EVIDENCE_ADMISSION_MAX_BYTE_SIZE,
  auditEvidenceAdmissionResult,
  evidenceAdmissionProofBoundary,
  validateEvidenceAdmissionAudit,
  validateEvidenceAdmissionEligibility,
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

describe("evidence admission contracts", () => {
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
      eligibilityId: "eligibility_a",
      decision: "rejected",
      admittedEvidencePointers: [],
      rejectedEvidenceItems: [{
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
    const audit = auditEvidenceAdmissionResult({
      resultId: `evidence_admission_${"b".repeat(64)}`,
      eligibilityId: "eligibility_a",
      decision: "admitted",
      admittedEvidencePointers: [{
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
    const audit = auditEvidenceAdmissionResult({
      resultId: `evidence_admission_${"b".repeat(64)}`,
      eligibilityId: "eligibility_a",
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
});
