import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
  type ProofOwnedEvidenceBindingCandidateAuthority,
  type ProofOwnedEvidenceBindingCandidateBlockedReason,
  type ProofOwnedEvidenceBindingCandidateDescriptor,
  type ProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateStatus
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
  PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME,
  auditProofOwnedBindingDryRun,
  buildProofOwnedBindingDryRunResult,
  parseProofOwnedBindingDryRunAuditResultText,
  parseProofOwnedBindingDryRunItemText,
  parseProofOwnedBindingDryRunPolicyText,
  parseProofOwnedBindingDryRunResultText,
  validateProofOwnedBindingDryRunAuditResult,
  validateProofOwnedBindingDryRunFeedbackLoopResultShape,
  validateProofOwnedBindingDryRunItem,
  validateProofOwnedBindingDryRunPolicy,
  validateProofOwnedBindingDryRunResult,
  type ProofOwnedBindingDryRunAuditResult,
  type ProofOwnedBindingDryRunFeedbackLoopResultShape,
  type ProofOwnedBindingDryRunItem,
  type ProofOwnedBindingDryRunPolicy,
  type ProofOwnedBindingDryRunResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.js";

type HasExport<T> = T;
type _PolicyExport = HasExport<ProofOwnedBindingDryRunPolicy>;
type _ItemExport = HasExport<ProofOwnedBindingDryRunItem>;
type _ResultExport = HasExport<ProofOwnedBindingDryRunResult>;
type _AuditExport = HasExport<ProofOwnedBindingDryRunAuditResult>;
type _FeedbackShapeExport = HasExport<ProofOwnedBindingDryRunFeedbackLoopResultShape>;

const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const README_PATH = "README.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const LEGACY_INDEX_PATH = "docs/architecture/normproof_direction_docs_v049/00_docs_index.md";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";
const THIS_TEST_PATH = "test/contracts/project-development-feedback-proof-owned-binding-dry-run-contracts.test.ts";
const SOURCE_PATH = "src/contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.ts";
const CREATED_AT = "2026-07-06T00:00:00.000Z";

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

const FORBIDDEN_TEXT = [
  [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
  [114, 111, 117, 116, 101],
  [104, 101, 97, 118, 121, 32, 100, 101, 112, 101, 110, 100, 101, 110, 99, 121],
  [114, 101, 97, 108, 32, 104, 111, 115, 116, 32, 114, 101, 115, 117, 109, 101, 32, 112, 114, 111, 116, 111, 99, 111, 108],
  [114, 117, 110, 116, 105, 109, 101, 32, 118, 101, 114, 105, 102, 105, 101, 114, 32, 102, 111, 114, 32, 99, 111, 110, 116, 114, 111, 108, 108, 101, 100, 32, 115, 99, 97, 102, 102, 111, 108, 100]
].map((codes) => textFromCodes(...codes));

const RAW_CARRIER_KEYS = [
  [114, 97, 119, 67, 111, 110, 116, 101, 110, 116],
  [114, 97, 119, 84, 101, 120, 116],
  [114, 97, 119, 66, 111, 100, 121],
  [99, 111, 109, 109, 97, 110, 100, 79, 117, 116, 112, 117, 116],
  [100, 105, 102, 102, 67, 111, 110, 116, 101, 110, 116],
  [102, 105, 108, 101, 66, 111, 100, 121],
  [102, 105, 110, 97, 108, 65, 110, 115, 119, 101, 114],
  [101, 118, 105, 100, 101, 110, 99, 101, 67, 111, 110, 116, 101, 110, 116]
].map((codes) => textFromCodes(...codes));

function policy(overrides: Partial<ProofOwnedBindingDryRunPolicy> = {}): ProofOwnedBindingDryRunPolicy {
  return {
    contract: PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
    policyId: "binding_dry_policy_v087",
    allowedAuthorities: ["A0", "A1"],
    requireReadyCandidate: true,
    requireFeedbackContinueAllowed: true,
    requireHashMetadata: true,
    requireCleanSourceTargetLinks: true,
    dryRunOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function candidate(overrides: Partial<ProofOwnedEvidenceBindingCandidateDescriptor> = {}): ProofOwnedEvidenceBindingCandidateDescriptor {
  return {
    candidateId: "candidate_a",
    sourceHandoffItemId: "handoff_item_a",
    sourceInventoryItemId: "inventory_item_a",
    selectedReadItemId: "selected_item_a",
    selectedEvidenceRequestId: "selected_request_a",
    targetEvidenceId: "git_status_after",
    expectedAuthority: "A0",
    evidenceKind: "verification_status_file",
    pointerKind: "artifact_pointer",
    selectedReadHashStrategy: "sha256",
    selectedReadHashValue: "sha256_hash_a",
    candidateStatus: "ready_for_binding_review",
    blockedReason: "none",
    canBindNow: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    ...overrides
  };
}

function candidateWithState(
  candidateStatus: ProofOwnedEvidenceBindingCandidateStatus,
  blockedReason: ProofOwnedEvidenceBindingCandidateBlockedReason,
  overrides: Partial<ProofOwnedEvidenceBindingCandidateDescriptor> = {}
): ProofOwnedEvidenceBindingCandidateDescriptor {
  return candidate({
    candidateId: `${candidateStatus}_candidate`,
    selectedReadItemId: `${candidateStatus}_selected_item`,
    selectedEvidenceRequestId: `${candidateStatus}_selected_request`,
    targetEvidenceId: `${candidateStatus}_target`,
    candidateStatus,
    blockedReason,
    selectedReadHashStrategy: candidateStatus === "ready_for_binding_review" ? "sha256" : "none",
    selectedReadHashValue: candidateStatus === "ready_for_binding_review" ? "sha256_hash_a" : "",
    ...overrides
  });
}

function resultStatus(candidates: ProofOwnedEvidenceBindingCandidateDescriptor[]): ProofOwnedEvidenceBindingCandidateResult["status"] {
  if (candidates.some((entry) => entry.candidateStatus === "failed_metadata_check")) return "failed";
  if (candidates.some((entry) => entry.candidateStatus === "blocked_by_policy")) return "blocked";
  if (candidates.some((entry) => entry.candidateStatus === "waiting_for_evidence")) return "partial";
  return "ready";
}

function candidateResult(candidates: ProofOwnedEvidenceBindingCandidateDescriptor[] = [candidate()]): ProofOwnedEvidenceBindingCandidateResult {
  return {
    contract: PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    resultId: "candidate_result_v085",
    policyId: "binding_candidate_policy_v085",
    handoffResultId: "handoff_result_v085",
    diffReadinessResultId: "diff_readiness_v080",
    commandReadinessResultId: "command_readiness_v081",
    ciReadinessResultId: "ci_readiness_v082",
    inventoryResultId: "inventory_result_v083",
    selectedReadResultId: "selected_result_v084",
    status: resultStatus(candidates),
    candidates,
    readyCandidateIds: candidates.filter((entry) => entry.candidateStatus === "ready_for_binding_review").map((entry) => entry.candidateId),
    waitingCandidateIds: candidates.filter((entry) => entry.candidateStatus === "waiting_for_evidence").map((entry) => entry.candidateId),
    blockedCandidateIds: candidates.filter((entry) => entry.candidateStatus === "blocked_by_policy").map((entry) => entry.candidateId),
    failedCandidateIds: candidates.filter((entry) => entry.candidateStatus === "failed_metadata_check").map((entry) => entry.candidateId),
    targetEvidenceIds: candidates.map((entry) => entry.targetEvidenceId),
    selectedReadItemIds: candidates.map((entry) => entry.selectedReadItemId),
    canBindNow: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function feedback(overrides: Partial<ProofOwnedBindingDryRunFeedbackLoopResultShape> = {}): ProofOwnedBindingDryRunFeedbackLoopResultShape {
  return {
    contract: "ProjectDevelopmentMinimalActiveHostFeedbackLoop",
    version: "0.86",
    loopResultId: "loop_result_v086",
    loopRunId: "loop_run_v086",
    hostStepId: "host_step_v086",
    hostStepKind: "repair_step",
    status: "continue_allowed",
    nextAction: "continue",
    inventoryResultId: "inventory_result_v083",
    selectedReadResultId: "selected_result_v084",
    candidateResultId: "candidate_result_v085",
    candidateAuditStatus: "passed",
    repairItems: [],
    continueAllowed: true,
    finalizationAllowed: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const escaped = capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(new RegExp(`\\|\\s*${escaped}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`));
}

describe("v0.87 - proof-owned binding dry run contracts", () => {
  it("exports the v0.87 contract surface from the module and central contracts", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION).toBe("0.87");
    expect(PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME).toBe("ProjectDevelopmentProofOwnedBindingDryRun");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION).toBe("0.87");
    expect(centralContracts.PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME).toBe("ProjectDevelopmentProofOwnedBindingDryRun");

    for (const exportName of [
      "validateProofOwnedBindingDryRunPolicy",
      "validateProofOwnedBindingDryRunItem",
      "validateProofOwnedBindingDryRunResult",
      "validateProofOwnedBindingDryRunAuditResult",
      "validateProofOwnedBindingDryRunFeedbackLoopResultShape",
      "parseProofOwnedBindingDryRunPolicyText",
      "parseProofOwnedBindingDryRunItemText",
      "parseProofOwnedBindingDryRunResultText",
      "parseProofOwnedBindingDryRunAuditResultText",
      "buildProofOwnedBindingDryRunResult",
      "auditProofOwnedBindingDryRun"
    ] as const) {
      expect(centralContracts[exportName]).toBeDefined();
    }
  });

  it("accepts only ready candidates with continue feedback, hash metadata, clean links, and A0 or A1 authority", () => {
    const built = buildProofOwnedBindingDryRunResult(policy(), candidateResult(), feedback(), CREATED_AT);

    expect(built).toMatchObject({
      contract: PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME,
      version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
      resultId: "candidate_result_v085_binding_dry_run",
      policyId: "binding_dry_policy_v087",
      candidateResultId: "candidate_result_v085",
      feedbackLoopResultId: "loop_result_v086",
      status: "accepted",
      acceptedItemIds: ["candidate_a_dry_run"],
      rejectedItemIds: [],
      dryRunOnly: true,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      finalProofBinding: false,
      rawContentAllowed: false,
      currentBehaviorUnchanged: true,
      proofSurfaceBehaviorUnchanged: true,
      noRuntimeProofBehavior: true
    });
    expect(built.items).toHaveLength(1);
    expect(built.items[0]).toMatchObject({
      dryRunItemId: "candidate_a_dry_run",
      candidateId: "candidate_a",
      dryRunStatus: "accepted_for_dry_run",
      explanationCodes: [
        "candidate_ready",
        "feedback_continue_allowed",
        "hash_metadata_present",
        "authority_allowed",
        "source_target_links_clean",
        "raw_content_absent"
      ],
      authorityAllowed: true,
      hashMetadataPresent: true,
      sourceTargetLinksClean: true,
      feedbackAllowsDryRun: true,
      dryRunOnly: true,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      finalProofBinding: false,
      rawContentAllowed: false
    });
    expect(validateProofOwnedBindingDryRunResult(built)).toEqual(built);
  });

  it("rejects waiting, blocked, failed, and non-continue feedback states", () => {
    const cases = [
      {
        name: "waiting",
        candidates: [candidateWithState("waiting_for_evidence", "selected_read_missing")],
        feedbackResult: feedback(),
        expectedStatus: "rejected_by_missing_evidence"
      },
      {
        name: "blocked",
        candidates: [candidateWithState("blocked_by_policy", "policy_blocked")],
        feedbackResult: feedback(),
        expectedStatus: "rejected_by_policy"
      },
      {
        name: "failed",
        candidates: [candidateWithState("failed_metadata_check", "unsafe_metadata")],
        feedbackResult: feedback(),
        expectedStatus: "rejected_by_unsafe_metadata"
      },
      {
        name: "repair feedback",
        candidates: [candidate()],
        feedbackResult: feedback({ status: "repair_required", nextAction: "repair", continueAllowed: false }),
        expectedStatus: "rejected_by_missing_evidence"
      },
      {
        name: "blocked feedback",
        candidates: [candidate()],
        feedbackResult: feedback({ status: "blocked", nextAction: "stop", continueAllowed: false }),
        expectedStatus: "rejected_by_policy"
      },
      {
        name: "failed feedback",
        candidates: [candidate()],
        feedbackResult: feedback({ status: "failed", nextAction: "stop", continueAllowed: false }),
        expectedStatus: "rejected_by_unsafe_metadata"
      }
    ] as const;

    for (const testCase of cases) {
      const built = buildProofOwnedBindingDryRunResult(policy(), candidateResult([...testCase.candidates]), testCase.feedbackResult, CREATED_AT);
      expect(built.status, testCase.name).toBe("rejected");
      expect(built.acceptedItemIds, testCase.name).toEqual([]);
      expect(built.items[0].dryRunStatus, testCase.name).toBe(testCase.expectedStatus);
      expect(built.items[0].explanationCodes.length, testCase.name).toBeGreaterThan(0);
    }
  });

  it("rejects A2 through A4 authority before dry-run acceptance", () => {
    for (const authority of ["A2", "A3", "A4"] satisfies ProofOwnedEvidenceBindingCandidateAuthority[]) {
      const built = buildProofOwnedBindingDryRunResult(
        policy(),
        candidateResult([
          candidateWithState("blocked_by_policy", "authority_not_allowed", {
            candidateId: `candidate_${authority.toLowerCase()}`,
            expectedAuthority: authority
          })
        ]),
        feedback(),
        CREATED_AT
      );
      expect(built.items[0]).toMatchObject({
        expectedAuthority: authority,
        dryRunStatus: "rejected_by_authority",
        authorityAllowed: false,
        canBindToProof: false,
        canWriteLedger: false,
        canCloseObligations: false,
        finalProofBinding: false,
        rawContentAllowed: false
      });
    }
  });

  it("rejects missing hash metadata and source or target link issues", () => {
    const built = buildProofOwnedBindingDryRunResult(
      policy(),
      candidateResult([
        candidateWithState("blocked_by_policy", "hash_metadata_missing", { candidateId: "candidate_hash" }),
        candidateWithState("blocked_by_policy", "source_link_mismatch", { candidateId: "candidate_source" }),
        candidateWithState("blocked_by_policy", "target_evidence_id_mismatch", { candidateId: "candidate_target" })
      ]),
      feedback(),
      CREATED_AT
    );

    expect(built.status).toBe("rejected");
    expect(built.items.map((entry) => entry.dryRunStatus)).toEqual([
      "rejected_by_hash",
      "rejected_by_source_link",
      "rejected_by_target_link"
    ]);
    expect(built.items.map((entry) => entry.hashMetadataPresent)).toEqual([false, false, false]);
    expect(built.items.map((entry) => entry.sourceTargetLinksClean)).toEqual([true, false, false]);
  });

  it("validates policy, item, result, feedback shape, audit, and JSON parsers", () => {
    const built = buildProofOwnedBindingDryRunResult(policy(), candidateResult(), feedback(), CREATED_AT);
    const audit = auditProofOwnedBindingDryRun(policy(), built, candidateResult(), feedback());

    expect(validateProofOwnedBindingDryRunPolicy(policy())).toEqual(policy());
    expect(validateProofOwnedBindingDryRunItem(built.items[0])).toEqual(built.items[0]);
    expect(validateProofOwnedBindingDryRunResult(built)).toEqual(built);
    expect(validateProofOwnedBindingDryRunFeedbackLoopResultShape(feedback())).toEqual(feedback());
    expect(validateProofOwnedBindingDryRunAuditResult(audit)).toEqual(audit);
    expect(parseProofOwnedBindingDryRunPolicyText(JSON.stringify(policy()))).toEqual(policy());
    expect(parseProofOwnedBindingDryRunItemText(JSON.stringify(built.items[0]))).toEqual(built.items[0]);
    expect(parseProofOwnedBindingDryRunResultText(JSON.stringify(built))).toEqual(built);
    expect(parseProofOwnedBindingDryRunAuditResultText(JSON.stringify(audit))).toEqual(audit);

    expect(() => validateProofOwnedBindingDryRunPolicy({ ...policy(), canWriteLedger: true })).toThrow("canWriteLedger");
    expect(() => validateProofOwnedBindingDryRunFeedbackLoopResultShape({ ...feedback(), finalizationAllowed: true })).toThrow("finalizationAllowed");
    expect(() => validateProofOwnedBindingDryRunResult({ ...built, unknownField: "x" })).toThrow("unknown field");
    expect(() =>
      validateProofOwnedBindingDryRunItem({
        ...built.items[0],
        [RAW_CARRIER_KEYS[0]]: "x"
      })
    ).toThrow("raw content carrier");
  });

  it("audits dry-run buckets, invalid accepted items, unsafe flags, and raw carriers", () => {
    const built = buildProofOwnedBindingDryRunResult(policy(), candidateResult(), feedback(), CREATED_AT);
    const passed = auditProofOwnedBindingDryRun(policy(), built, candidateResult(), feedback());
    expect(passed).toMatchObject({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
      status: "passed",
      resultId: "candidate_result_v085_binding_dry_run",
      checkedItemIds: ["candidate_a_dry_run"],
      invalidAcceptedItemIds: [],
      invalidBoundaryFlagIds: [],
      rawContentCarrierIds: [],
      unsafeMetadataIds: [],
      dryRunOnly: true,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      finalProofBinding: false,
      rawContentAllowed: false
    });

    const tampered = {
      ...built,
      acceptedItemIds: [],
      items: [
        {
          ...built.items[0],
          authorityAllowed: false
        }
      ]
    };
    const failed = auditProofOwnedBindingDryRun(policy(), tampered, candidateResult(), feedback());
    expect(failed.status).toBe("failed");
    expect(failed.bucketMismatchIds).toContain("accepted_item_ids_mismatch");
    expect(failed.invalidAcceptedItemIds).toContain("candidate_a_dry_run");
    expect(failed.unsafeMetadataIds.length).toBeGreaterThan(0);

    const carrierFailed = auditProofOwnedBindingDryRun(
      policy(),
      {
        ...built,
        items: [{ ...built.items[0], [RAW_CARRIER_KEYS[0]]: "x" }]
      },
      candidateResult(),
      feedback()
    );
    expect(carrierFailed.status).toBe("failed");
    expect(carrierFailed.rawContentCarrierIds).toContain("dry_run_metadata");
  });

  it("documents v0.87 while preserving proof-runtime gaps and stable benchmark totals", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");
    const readme = await readFile(README_PATH, "utf8");
    const structure = await readFile(STRUCTURE_PATH, "utf8");
    const legacyIndex = await readFile(LEGACY_INDEX_PATH, "utf8");
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);

    expectCapabilityStatus(capabilityMap, "proof-owned binding dry run", "implemented");
    for (const capability of [
      "production active runtime loop",
      "proof-owned evidence binding",
      "real command execution adapter",
      "real diff validation adapter",
      "real Continuous Integration invocation",
      "feedback metadata as proof evidence"
    ]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    for (const doc of [systemMap, capabilityMap, readme, structure, legacyIndex]) {
      expect(doc).toContain("v0.87");
      expect(doc).toContain("proof-owned binding dry run");
      expect(doc).toContain("proof-owned binding approval gate");
      expect(doc).toContain("not proof evidence");
    }
    expect(systemMap).toContain("ProjectDevelopmentProofOwnedBindingDryRun");
    expect(systemMap).toContain("dryRunOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, and `rawContentAllowed` stay locked");
    expect(systemMap).not.toContain("proof-owned evidence binding is implemented");
    expect(systemMap).not.toContain("ledger writing is implemented");
    expect(systemMap).not.toContain("obligation closure is implemented");

    expect(softwareSummary).toMatchObject({ totalCaseCount: 6, provenCount: 2, notProvenCount: 3, failedCount: 1 });
    expect(crossDomainSummary).toMatchObject({ totalCaseCount: 23, provenCount: 4, notProvenCount: 18, failedCount: 1 });
  });

  it("keeps new files free of blocked wording and raw carrier fields", async () => {
    for (const file of [THIS_TEST_PATH, SOURCE_PATH]) {
      const content = await readFile(file, "utf8");
      for (const forbidden of FORBIDDEN_TEXT) {
        expect(content).not.toContain(forbidden);
      }
      for (const key of RAW_CARRIER_KEYS) {
        expect(content).not.toContain(`"${key}":`);
      }
    }
  });
});
