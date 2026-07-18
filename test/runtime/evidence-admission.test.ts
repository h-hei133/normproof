import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { auditEvidenceAdmissionResult } from "../../src/contracts/proof/evidence-admission/index.js";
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

describe("evidence admission runtime", () => {
  it("derives stable identities and sorted admitted and rejected buckets", () => {
    const input = {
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
    expect(JSON.stringify(output)).not.toContain("final_observation_missing");
  });

  it("distinguishes an eligible empty attempt from an ineligible empty attempt", () => {
    const eligibleEmpty = admitEvidence({ eligibility, candidates: [] });
    const ineligibleEmpty = admitEvidence({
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

  it("enforces authority, source kind, hash, size, path, and identity metadata", () => {
    const output = admitEvidence({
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

  it("rejects duplicate candidate and target identities deterministically", () => {
    const exact = candidate();
    const exactDuplicate = admitEvidence({ eligibility, candidates: [exact, { ...exact }] });
    expect(exactDuplicate.result.admittedEvidencePointers).toEqual([]);
    expect(exactDuplicate.result.rejectedEvidenceItems).toEqual([
      expect.objectContaining({
        candidateId: "candidate_a",
        reasonCodes: ["duplicate_candidate_conflict"]
      })
    ]);

    const candidateConflict = admitEvidence({
      eligibility,
      candidates: [candidate(), candidate({ hashValue: "b".repeat(64) })]
    });
    expect(candidateConflict.result.rejectedEvidenceItems).toHaveLength(1);
    expect(candidateConflict.result.rejectedEvidenceItems.every(
      (item) => item.reasonCodes.includes("duplicate_candidate_conflict")
    )).toBe(true);

    const targetConflict = admitEvidence({
      eligibility,
      candidates: [candidate(), candidate({ candidateId: "candidate_b", sourceIdentity: "selected_read/item_b" })]
    });
    expect(targetConflict.result.rejectedEvidenceItems).toHaveLength(1);
    expect(targetConflict.result.rejectedEvidenceItems.every(
      (item) => item.reasonCodes.includes("target_evidence_conflict")
    )).toBe(true);
  });

  it("returns recursively immutable validated results", () => {
    const output = admitEvidence({ eligibility, candidates: [candidate()] });
    expect(Object.isFrozen(output)).toBe(true);
    expect(Object.isFrozen(output.result)).toBe(true);
    expect(Object.isFrozen(output.result.admittedEvidencePointers)).toBe(true);
    expect(Object.isFrozen(output.result.admittedEvidencePointers[0])).toBe(true);
    expect(() => output.result.admittedEvidencePointers.push(output.result.admittedEvidencePointers[0]!)).toThrow();
  });

  it("audits bucket identity, order, uniqueness, and eligibility independently", () => {
    const admitted = admitEvidence({
      eligibility,
      candidates: [
        candidate({ candidateId: "candidate_a", targetEvidenceId: "a_evidence" }),
        candidate({ candidateId: "candidate_z", targetEvidenceId: "z_evidence" })
      ]
    }).result;
    const rejected = admitEvidence({
      eligibility,
      candidates: [
        candidate({ candidateId: "candidate_a", targetEvidenceId: "a_evidence", authority: "A3" }),
        candidate({ candidateId: "candidate_z", targetEvidenceId: "z_evidence", authority: "A3" })
      ]
    }).result;

    const reversedAdmitted = auditEvidenceAdmissionResult({
      ...admitted,
      admittedEvidencePointers: [...admitted.admittedEvidencePointers].reverse()
    });
    expect(reversedAdmitted).toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["admitted_pointer_order_invalid"])
    });

    const reversedRejected = auditEvidenceAdmissionResult({
      ...rejected,
      rejectedEvidenceItems: [...rejected.rejectedEvidenceItems].reverse()
    });
    expect(reversedRejected).toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["rejected_item_order_invalid"])
    });

    const duplicateAdmitted = auditEvidenceAdmissionResult({
      ...admitted,
      admittedEvidencePointers: [
        admitted.admittedEvidencePointers[0],
        admitted.admittedEvidencePointers[0]
      ]
    });
    expect(duplicateAdmitted.issueIds).toEqual(expect.arrayContaining([
      "admitted_pointer_identity_duplicate",
      "candidate_identity_duplicate",
      "target_identity_duplicate"
    ]));

    const duplicateRejected = auditEvidenceAdmissionResult({
      ...rejected,
      rejectedEvidenceItems: [
        rejected.rejectedEvidenceItems[0],
        rejected.rejectedEvidenceItems[0]
      ]
    });
    expect(duplicateRejected.issueIds).toEqual(expect.arrayContaining([
      "rejection_identity_duplicate",
      "candidate_identity_duplicate",
      "target_identity_duplicate"
    ]));

    const inconsistentEligibility = auditEvidenceAdmissionResult({
      ...admitted,
      decision: "ineligible"
    });
    expect(inconsistentEligibility.issueIds).toEqual(expect.arrayContaining([
      "decision_bucket_mismatch",
      "eligibility_bucket_mismatch"
    ]));

    const badRejectionIdentity = auditEvidenceAdmissionResult({
      ...rejected,
      rejectedEvidenceItems: [{
        ...rejected.rejectedEvidenceItems[0]!,
        rejectionId: `evidence_rejection_${"f".repeat(64)}`
      }]
    });
    expect(badRejectionIdentity.issueIds).toContain("rejection_identity_mismatch");
  });

  it("derives the canonical result hash from validated result content", () => {
    const output = admitEvidence({ eligibility, candidates: [candidate()] });
    const expectedHash = createHash("sha256")
      .update(JSON.stringify(output.result))
      .digest("hex");
    const reordered = auditEvidenceAdmissionResult({
      proofBoundary: output.result.proofBoundary,
      issueIds: output.result.issueIds,
      rejectedEvidenceItems: output.result.rejectedEvidenceItems,
      admittedEvidencePointers: output.result.admittedEvidencePointers,
      decision: output.result.decision,
      eligibilityId: output.result.eligibilityId,
      resultId: output.result.resultId
    });

    expect(output.audit.canonicalResultHash).toBe(expectedHash);
    expect(reordered).toEqual(output.audit);
  });

  it("has no file, command, RunInputs, evaluation, or artifact side effects", async () => {
    const before = { runId: "run_baseline", taskText: "unchanged", taskAllowsMutation: true, evidences: {} };
    const snapshot = JSON.stringify(before);
    admitEvidence({ eligibility, candidates: [candidate()] });
    expect(JSON.stringify(before)).toBe(snapshot);

    const source = await readFile(resolve("src/runtime/evidence-admission/index.ts"), "utf8");
    expect(source).not.toMatch(/node:fs|node:child_process|RunInputs|evaluateProof|verdict|ledger|writeFile|publish|retry|poll/i);
    expect(source).not.toContain("localeCompare");
  });
});
