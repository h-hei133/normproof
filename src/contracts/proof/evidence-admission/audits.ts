import { createHash } from "node:crypto";
import { evidenceAdmissionProofBoundary } from "./builders.js";
import type { EvidenceAdmissionAudit, EvidenceAdmissionResult } from "./types.js";
import {
  validateEvidenceAdmissionAudit,
  validateEvidenceAdmissionResult
} from "./validators.js";

function sha256(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function auditEvidenceAdmissionResult(value: unknown): EvidenceAdmissionAudit {
  const result: EvidenceAdmissionResult = validateEvidenceAdmissionResult(value);
  const canonicalResultHash = sha256(result);
  const admittedPointerIds = result.admittedEvidencePointers.map(
    ({ admittedEvidencePointerId }) => admittedEvidencePointerId
  );
  const rejectedItemIds = result.rejectedEvidenceItems.map(({ rejectionId }) => rejectionId);
  const issueIds: string[] = [];
  return validateEvidenceAdmissionAudit({
    auditId: `evidence_admission_audit_${sha256({
      resultId: result.resultId,
      canonicalResultHash,
      admittedPointerIds,
      rejectedItemIds,
      issueIds
    })}`,
    resultId: result.resultId,
    status: "passed",
    canonicalResultHash,
    admittedPointerIds,
    rejectedItemIds,
    issueIds,
    proofBoundary: evidenceAdmissionProofBoundary()
  });
}
