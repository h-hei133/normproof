import { createHash } from "node:crypto";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
  PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
  type AdmittedEvidencePointer,
  type ProofOwnedEvidenceAdmissionPolicy,
  type RejectedEvidenceAdmissionItem,
  type RejectedEvidenceAdmissionReasonCode
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.js";
import {
  EVIDENCE_ADMISSION_MAX_BYTE_SIZE,
  evidenceAdmissionPolicyIdentity,
  validateEvidenceAdmissionPolicy,
  type EvidenceAdmissionAuthority,
  type EvidenceAdmissionPolicy,
  type EvidenceAdmissionReasonCode
} from "../../../contracts/proof/evidence-admission/index.js";
import type { SelectedEvidenceReaderItemShape } from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import type { EligibleItem } from "./workflow.js";

const CANONICAL_SHA256 = /^[a-f0-9]{64}$/;
const HISTORICAL_SHA256_PREFIX = /^[a-f0-9]{3,63}$/;
const INVALID_HASH_METADATA = "invalid_hash_metadata";
const SHARED_HASH_VALUE_MAX_LENGTH = 128;

export function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function sharedAdmissionPolicy(
  policy: ProofOwnedEvidenceAdmissionPolicy
): EvidenceAdmissionPolicy {
  const allowedAuthorities = policy.allowedAuthorities.map((authority): EvidenceAdmissionAuthority => {
    if (authority !== "A0" && authority !== "A1") {
      throw new Error("ProofOwnedEvidenceAdmissionPolicy allowed authority is unsupported");
    }
    return authority;
  });
  const body = {
    allowedAuthorities,
    maximumDeclaredEvidenceByteSize: EVIDENCE_ADMISSION_MAX_BYTE_SIZE
  };
  return validateEvidenceAdmissionPolicy({
    policyId: evidenceAdmissionPolicyIdentity(body),
    ...body
  });
}

export function sharedHashValue(
  policy: ProofOwnedEvidenceAdmissionPolicy,
  item: SelectedEvidenceReaderItemShape
): string {
  if (CANONICAL_SHA256.test(item.contentHashValue)) return item.contentHashValue;
  const historicalHashSupported = policy.contract
    === PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME
    && policy.version === PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION
    && item.contentHashStrategy === "sha256"
    && HISTORICAL_SHA256_PREFIX.test(item.contentHashValue);
  if (historicalHashSupported) {
    return createHash("sha256").update(JSON.stringify({
      contract: policy.contract,
      version: policy.version,
      strategy: "historical_sha256_prefix",
      value: item.contentHashValue
    })).digest("hex");
  }
  return item.contentHashValue.length <= SHARED_HASH_VALUE_MAX_LENGTH
    ? item.contentHashValue
    : INVALID_HASH_METADATA;
}

export function compatibilityReason(
  reasons: readonly EvidenceAdmissionReasonCode[]
): "authority_not_allowed" | "hash_metadata_missing" | "selected_read_item_not_accepted" {
  if (reasons.includes("authority_not_allowed")) return "authority_not_allowed";
  if (reasons.includes("hash_metadata_missing") || reasons.includes("hash_value_invalid")) {
    return "hash_metadata_missing";
  }
  return "selected_read_item_not_accepted";
}

export function admittedPointer(entry: EligibleItem): AdmittedEvidencePointer {
  return {
    admittedEvidencePointerId: `admitted_${entry.item.itemId}`,
    targetEvidenceId: entry.item.targetEvidenceId,
    sourceSelectedReadItemId: entry.item.itemId,
    sourceEvidenceReturnId: entry.evidenceReturn.evidenceReturnId,
    normalizedPath: entry.item.normalizedPath,
    authority: entry.item.expectedAuthority,
    byteSize: entry.item.declaredSizeBytes,
    hashStrategy: entry.item.contentHashStrategy,
    hashValue: entry.item.contentHashValue,
    admissionReason: "accepted_observed_selected_read",
    runInputsProjection: {
      projectionKind: "metadata_only",
      mayConvertLater: true,
      mutatesRunInputs: false,
      writesVerdict: false,
      writesLedger: false,
      closesObligations: false,
      runsProofReevaluation: false
    }
  };
}

export function rejectedItem(
  item: SelectedEvidenceReaderItemShape,
  sourceEvidenceReturnId: string,
  reasonCode: RejectedEvidenceAdmissionReasonCode
): RejectedEvidenceAdmissionItem {
  return {
    rejectedAdmissionItemId: `rejected_${item.itemId}_${reasonCode}`,
    targetEvidenceId: item.targetEvidenceId,
    sourceSelectedReadItemId: item.itemId,
    sourceEvidenceReturnId,
    reasonCode
  };
}
