import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  HOST_FEEDBACK_CONTRACT_NAME,
  HOST_FEEDBACK_CONTRACT_VERSION,
  validateGateFeedbackPacket,
  validateHostStepRequest
} from "../../src/contracts/proof/host-feedback-contracts.js";
import * as centralContracts from "../../src/contracts/index.js";

const repoRoot = resolve(".");
const textFromCodes = (...codes: number[]): string => String.fromCodePoint(...codes);
const rawCommandOutputSentinel = String.fromCodePoint(
  82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76
);
const hostFinalAnswerSentinel = String.fromCodePoint(
  72, 79, 83, 84, 95, 70, 73, 78, 65, 76, 95, 65, 78, 83, 87, 69, 82, 95, 83, 69, 78, 84, 73, 78, 69, 76
);
const rawFileBodySentinel = textFromCodes(
  82, 65, 87, 95, 70, 73, 76, 69, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76
);
const rawDatasetRowsSentinel = textFromCodes(
  82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 82, 79, 87, 83, 95, 83, 69, 78, 84, 73, 78, 69, 76
);

function validHostStepRequest() {
  return {
    contract: HOST_FEEDBACK_CONTRACT_NAME,
    version: HOST_FEEDBACK_CONTRACT_VERSION,
    requestId: "request-1",
    runId: "run-1",
    loopId: "loop-1",
    stepIndex: 1,
    intent: "repair_attempt",
    taskText: "Add focused project validation tests.",
    allowsMutation: true,
    evidenceSummary: [
      {
        evidenceId: "changed_files",
        present: true,
        authority: "A0",
        sourceKind: "filesystem",
        status: "present",
        estimatedBytes: 96
      },
      {
        evidenceId: "verification_output",
        present: false,
        authority: "A0",
        sourceKind: "command",
        status: "missing",
        estimatedBytes: 0
      }
    ],
    openObligationIds: ["test_evidence_present"],
    hostClaim: {
      completionClaimed: false,
      claimStatus: "partial",
      summary: "Implementation is present, but deterministic test evidence is still missing."
    },
    createdAt: "2026-07-03T00:00:00.000Z"
  };
}

function validGateFeedbackPacket() {
  return {
    contract: HOST_FEEDBACK_CONTRACT_NAME,
    version: HOST_FEEDBACK_CONTRACT_VERSION,
    packetId: "packet-1",
    requestId: "request-1",
    runId: "run-1",
    loopId: "loop-1",
    status: "repair_required",
    items: [
      {
        id: "item-1",
        obligationId: "test_evidence_present",
        severity: "blocking",
        status: "open",
        reasonCode: "missing_test_evidence",
        message: "Deterministic test evidence is missing.",
        missingEvidenceIds: ["verification_command", "verification_exit_code", "verification_output"],
        suggestedRepairInstructionIds: ["repair-1"],
        blockingUntilResolved: true,
        source: "gate"
      }
    ],
    repairInstructions: [
      {
        id: "repair-1",
        obligationId: "test_evidence_present",
        instruction: "Run the focused tests and attach compact verification evidence pointers.",
        expectedEvidenceIds: ["verification_command", "verification_exit_code", "verification_output"],
        allowedActions: ["run_tests", "attach_evidence_pointers"],
        forbiddenActions: ["attach_raw_output"],
        resumeHint: "Retry the gate after verification evidence pointers are present.",
        requiresHumanApproval: false
      }
    ],
    loopState: {
      loopId: "loop-1",
      iteration: 1,
      satisfiedObligationIds: [] as string[],
      openObligationIds: ["test_evidence_present"],
      blockedObligationIds: [] as string[],
      deferredObligationIds: [] as string[],
      lastFeedbackPacketId: "packet-1",
      canFinalize: false
    },
    resumePolicy: {
      resumeAllowed: true,
      nextExpectedAction: "provide_test_evidence",
      requiredEvidenceBeforeRetry: ["verification_command", "verification_exit_code", "verification_output"],
      maxRetryHint: 2,
      humanApprovalRequired: false
    },
    noRuntimeProofBehavior: true
  };
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(join(repoRoot, path), "utf8")) as unknown;
}

describe("v0.44.1 - Host Feedback Loop contract", () => {
  it("validates a compact HostStepRequest", () => {
    expect(validateHostStepRequest(validHostStepRequest())).toEqual(validHostStepRequest());
  });

  it("rejects HostStepRequest without timezone marker in createdAt", () => {
    const bad = validHostStepRequest();
    bad.createdAt = "2026-07-03T00:00:00"; // missing timezone marker
    expect(() => validateHostStepRequest(bad)).toThrow("ISO timestamp string with a timezone marker");
  });
  it("rejects HostStepRequest raw content sentinel strings", () => {
    const bad = validHostStepRequest();
    bad.hostClaim.summary = rawCommandOutputSentinel;
    expect(() => validateHostStepRequest(bad)).toThrow("raw content sentinel");
  });

  it("rejects HostStepRequest host final answer sentinel strings", () => {
    const bad = validHostStepRequest();
    bad.hostClaim.summary = hostFinalAnswerSentinel;
    expect(() => validateHostStepRequest(bad)).toThrow("raw content sentinel");
  });

  it.each([
    ["raw command output", rawCommandOutputSentinel],
    ["raw file body", rawFileBodySentinel],
    ["raw dataset rows", rawDatasetRowsSentinel],
    ["raw paper body", textFromCodes(82, 65, 87, 95, 80, 65, 80, 69, 82, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76)],
    ["host final answer body", hostFinalAnswerSentinel]
  ])("rejects HostStepRequest %s sentinel strings", (_label, sentinel) => {
    const bad = validHostStepRequest();
    bad.hostClaim.summary = sentinel;
    expect(() => validateHostStepRequest(bad)).toThrow("raw content sentinel");
  });

  it("rejects HostStepRequest unknown fields", () => {
    expect(() => validateHostStepRequest({ ...validHostStepRequest(), rawFileBody: "not allowed" })).toThrow("unknown field");
  });

  it("validates a compact GateFeedbackPacket", () => {
    expect(validateGateFeedbackPacket(validGateFeedbackPacket())).toEqual(validGateFeedbackPacket());
  });

  it("requires GateFeedbackPacket noRuntimeProofBehavior to be true", () => {
    const bad = validGateFeedbackPacket();
    bad.noRuntimeProofBehavior = false;
    expect(() => validateGateFeedbackPacket(bad)).toThrow("noRuntimeProofBehavior");
  });

  it("rejects GateFeedbackPacket unknown fields", () => {
    expect(() => validateGateFeedbackPacket({ ...validGateFeedbackPacket(), evidenceRegistry: {} })).toThrow("unknown field");
  });

  it("rejects canFinalize true when any blocking item is not satisfied", () => {
    const bad = validGateFeedbackPacket();
    bad.loopState.canFinalize = true;
    bad.items[0].status = "blocked"; // blocked blocking item must prevent finalization
    expect(() => validateGateFeedbackPacket(bad)).toThrow("canFinalize must be false");
  });

  it.each([
    {
      itemStatus: "open",
      loopStateKey: "openObligationIds"
    },
    {
      itemStatus: "blocked",
      loopStateKey: "blockedObligationIds"
    },
    {
      itemStatus: "deferred",
      loopStateKey: "deferredObligationIds"
    }
  ] as const)("rejects canFinalize true when a blocking item is $itemStatus", ({ itemStatus, loopStateKey }) => {
    const bad = validGateFeedbackPacket();
    bad.items[0].status = itemStatus;
    bad.loopState.openObligationIds = [];
    bad.loopState.blockedObligationIds = [];
    bad.loopState.deferredObligationIds = [];
    bad.loopState[loopStateKey] = ["test_evidence_present"];
    bad.loopState.canFinalize = true;
    expect(() => validateGateFeedbackPacket(bad)).toThrow("canFinalize must be false");
  });

  it("requires loopState list consistency with item statuses", () => {
    const bad = validGateFeedbackPacket();
    bad.loopState.openObligationIds = []; // open item test_evidence_present is not in list
    expect(() => validateGateFeedbackPacket(bad)).toThrow("openObligationIds");
  });

  it("rejects canFinalize true when blockedObligationIds is non-empty", () => {
    const bad = validGateFeedbackPacket();
    bad.items[0].status = "satisfied";
    bad.loopState.satisfiedObligationIds = ["test_evidence_present"];
    bad.loopState.blockedObligationIds = ["test_evidence_present"];
    bad.loopState.openObligationIds = [];
    bad.loopState.canFinalize = true; // blocked obligation exists but canFinalize is true
    expect(() => validateGateFeedbackPacket(bad)).toThrow("blockedObligationIds");
  });

  it("requires continue_allowed packets to have no open blocking items", () => {
    const bad = validGateFeedbackPacket();
    bad.status = "continue_allowed";
    expect(() => validateGateFeedbackPacket(bad)).toThrow("continue_allowed");
  });

  it.each([
    {
      itemStatus: "open",
      loopStateKey: "openObligationIds"
    },
    {
      itemStatus: "blocked",
      loopStateKey: "blockedObligationIds"
    }
  ] as const)("requires continue_allowed packets to have no $itemStatus items", ({ itemStatus, loopStateKey }) => {
    const bad = validGateFeedbackPacket();
    bad.status = "continue_allowed";
    bad.items[0].severity = "info";
    bad.items[0].status = itemStatus;
    bad.items[0].blockingUntilResolved = false;
    bad.items[0].suggestedRepairInstructionIds = [];
    bad.loopState.openObligationIds = [];
    bad.loopState.blockedObligationIds = [];
    bad.loopState[loopStateKey] = ["test_evidence_present"];
    bad.loopState.canFinalize = false;
    expect(() => validateGateFeedbackPacket(bad)).toThrow("continue_allowed requires no open or blocked items");
  });

  it("requires continue_allowed to have canFinalize true when no non-blocking deferred items remain", () => {
    const bad = validGateFeedbackPacket();
    bad.status = "continue_allowed";
    bad.items[0].status = "satisfied";
    bad.loopState.openObligationIds = [];
    bad.loopState.satisfiedObligationIds = ["test_evidence_present"];
    bad.loopState.canFinalize = false; // no deferred items, so canFinalize must be true
    expect(() => validateGateFeedbackPacket(bad)).toThrow("continue_allowed requires canFinalize true");
  });

  it("requires repair_required packets to include at least one open item", () => {
    const bad = validGateFeedbackPacket();
    bad.items[0].status = "satisfied";
    bad.items[0].severity = "warning";
    bad.items[0].blockingUntilResolved = false;
    bad.loopState.openObligationIds = [];
    bad.loopState.satisfiedObligationIds = ["test_evidence_present"];
    bad.loopState.canFinalize = true;
    expect(() => validateGateFeedbackPacket(bad)).toThrow("repair_required");
  });

  it("requires repair_required to have at least one open item with a repair instruction", () => {
    const bad = validGateFeedbackPacket();
    bad.items[0].severity = "info";
    bad.items[0].suggestedRepairInstructionIds = []; // open item has no repair instructions
    expect(() => validateGateFeedbackPacket(bad)).toThrow("repair_required requires at least one open item with a repair instruction");
  });

  it("requires human_review_required packets to include a human review item", () => {
    const bad = validGateFeedbackPacket();
    bad.status = "human_review_required";
    expect(() => validateGateFeedbackPacket(bad)).toThrow("human_review");
  });

  it("requires human_review_required to have humanApprovalRequired true", () => {
    const bad = validGateFeedbackPacket();
    bad.status = "human_review_required";
    bad.items[0].severity = "human_review";
    bad.items[0].status = "open";
    bad.resumePolicy.humanApprovalRequired = false; // must be true
    expect(() => validateGateFeedbackPacket(bad)).toThrow("human_review_required requires");
  });

  it("requires blocked packets to include at least one blocked item", () => {
    const bad = validGateFeedbackPacket();
    bad.status = "blocked";
    expect(() => validateGateFeedbackPacket(bad)).toThrow("blocked item");
  });

  it("requires blocked to have resumeAllowed false", () => {
    const bad = validGateFeedbackPacket();
    bad.status = "blocked";
    bad.items[0].status = "blocked";
    bad.loopState.blockedObligationIds = ["test_evidence_present"];
    bad.loopState.openObligationIds = [];
    bad.resumePolicy.resumeAllowed = true; // must be false
    expect(() => validateGateFeedbackPacket(bad)).toThrow("blocked requires");
  });

  it("requires open blocking or warning items to have suggested repair instructions", () => {
    const bad = validGateFeedbackPacket();
    bad.items.push({
      id: "item-2",
      obligationId: "test_evidence_present",
      severity: "warning",
      status: "open",
      reasonCode: "warning_item",
      message: "Warning message.",
      missingEvidenceIds: [],
      suggestedRepairInstructionIds: [], // missing suggested instruction ids
      blockingUntilResolved: false,
      source: "gate"
    });
    expect(() => validateGateFeedbackPacket(bad)).toThrow("open blocking/warning item");
  });

  it("rejects repair instruction references that do not exist", () => {
    const bad = validGateFeedbackPacket();
    bad.items[0].suggestedRepairInstructionIds = ["repair-missing"];
    expect(() => validateGateFeedbackPacket(bad)).toThrow("repair instruction");
  });

  it("rejects repair instruction references for a different obligation", () => {
    const bad = validGateFeedbackPacket();
    bad.repairInstructions[0].obligationId = "other_obligation";
    expect(() => validateGateFeedbackPacket(bad)).toThrow("obligationId");
  });

  it("rejects missing evidence ids that are not compact identifiers", () => {
    const bad = validGateFeedbackPacket();
    bad.items[0].missingEvidenceIds = ["verification output"];
    expect(() => validateGateFeedbackPacket(bad)).toThrow("compact identifier");
  });

  it("validates the project development missing test evidence fixture", async () => {
    const fixture = await readJson("test/fixtures/host-feedback/project-development-missing-test-evidence.json") as {
      hostStepRequest: unknown;
      gateFeedbackPacket: unknown;
    };
    const request = validateHostStepRequest(fixture.hostStepRequest);
    const packet = validateGateFeedbackPacket(fixture.gateFeedbackPacket);

    expect(request.hostClaim.claimStatus).toBe("partial");
    expect(packet.status).toBe("repair_required");
    expect(packet.loopState.canFinalize).toBe(false);
    expect(packet.items[0].missingEvidenceIds).toEqual(
      expect.arrayContaining(["verification_command", "verification_exit_code", "verification_output"])
    );
  });

  it("exports the contract through the central contracts index", () => {
    expect(centralContracts.HOST_FEEDBACK_CONTRACT_NAME).toBe(HOST_FEEDBACK_CONTRACT_NAME);
    expect(centralContracts.HOST_FEEDBACK_CONTRACT_VERSION).toBe(HOST_FEEDBACK_CONTRACT_VERSION);
    expect(centralContracts.validateHostStepRequest).toBe(validateHostStepRequest);
    expect(centralContracts.validateGateFeedbackPacket).toBe(validateGateFeedbackPacket);
  });

  it("keeps benchmark totals stable in tracked summaries", async () => {
    const softwareSummary = await readJson("test/benchmark/summary.json") as {
      totalCaseCount: number;
      provenCount: number;
      notProvenCount: number;
      failedCount: number;
    };
    const crossDomainSummary = await readJson("test/benchmark/cross-domain/summary.json") as {
      totalCaseCount: number;
      domainCounts: Record<string, number>;
      provenCount: number;
      notProvenCount: number;
      failedCount: number;
    };

    expect(softwareSummary.totalCaseCount).toBe(6);
    expect(softwareSummary.provenCount).toBe(2);
    expect(softwareSummary.notProvenCount).toBe(3);
    expect(softwareSummary.failedCount).toBe(1);
    expect(crossDomainSummary.totalCaseCount).toBe(23);
    expect(crossDomainSummary.domainCounts.software).toBe(6);
    expect(crossDomainSummary.domainCounts["data-analysis-review"]).toBe(8);
    expect(crossDomainSummary.domainCounts["paper-writing-review"]).toBe(9);
    expect(crossDomainSummary.provenCount).toBe(4);
    expect(crossDomainSummary.notProvenCount).toBe(18);
    expect(crossDomainSummary.failedCount).toBe(1);
  });
});
