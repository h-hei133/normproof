import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  HOST_RESUME_PROTOCOL_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_RESPONSE_CONSISTENCY_AUDIT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION,
  auditHostResumeResponseConsistency,
  parseHostResumeResponseEnvelopeText,
  projectHostResumeProtocolResult,
  validateHostResumeInstructionEnvelope,
  validateHostResumeProtocolResult,
  validateHostResumeResponseEnvelope,
  validateHostResumeSessionEnvelope,
  type HostResumeInstructionEnvelope,
  type HostResumeResponseEnvelope,
  type HostResumeSessionEnvelope
} from "../../src/contracts/proof/project-development-feedback/host-resume-protocol-contracts/index.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function rawContentSentinel(): string {
  return String.fromCodePoint(82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76);
}

function session(): HostResumeSessionEnvelope {
  return {
    contract: HOST_RESUME_PROTOCOL_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION,
    resumeSessionId: "resume_session_v072",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    sourceResultId: "host_feedback_step_result_v072",
    sourcePacketId: "gate_feedback_packet_v072",
    sourceSummaryId: "controlled_scaffold_review_summary_v072",
    instructionIds: ["resume_typecheck", "resume_tests", "resume_benchmark"],
    createdAt: "2026-07-05T00:00:00.000Z",
    noRuntimeProofBehavior: true
  };
}

function instruction(id = "resume_typecheck"): HostResumeInstructionEnvelope {
  return {
    instructionId: id,
    actionKind: "supply_compact_evidence",
    expectedEvidenceIds: ["typecheck_command", "typecheck_exit_code"],
    reason: "typecheck evidence is required before retry",
    blocking: true,
    rawContentAllowed: false
  };
}

function response(
  responseStatus: HostResumeResponseEnvelope["responseStatus"],
  items: HostResumeResponseEnvelope["items"],
  respondedInstructionIds = items.map((item) => item.instructionId)
): HostResumeResponseEnvelope {
  const responseItems = clone(items);
  return {
    contract: HOST_RESUME_PROTOCOL_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION,
    responseId: `resume_response_${responseStatus}`,
    resumeSessionId: "resume_session_v072",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    respondedInstructionIds: [...respondedInstructionIds],
    responseStatus,
    items: responseItems,
    createdAt: "2026-07-05T00:01:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

const satisfiedItems: HostResumeResponseEnvelope["items"] = [
  {
    instructionId: "resume_typecheck",
    itemStatus: "satisfied",
    declaredEvidenceIds: ["typecheck_command", "typecheck_exit_code"],
    note: "typecheck compact evidence is present",
    rawContentAllowed: false
  },
  {
    instructionId: "resume_tests",
    itemStatus: "satisfied",
    declaredEvidenceIds: ["test_command", "test_exit_code"],
    note: "test compact evidence is present",
    rawContentAllowed: false
  },
  {
    instructionId: "resume_benchmark",
    itemStatus: "satisfied",
    declaredEvidenceIds: ["benchmark_command", "benchmark_exit_code"],
    note: "benchmark compact evidence is present",
    rawContentAllowed: false
  }
];

describe("v0.72 - project development feedback host resume protocol contracts", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-host-resume-protocol-contracts.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports the protocol version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION).toBe("0.72");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION
    );
    expect(centralContracts.validateHostResumeSessionEnvelope).toBe(validateHostResumeSessionEnvelope);
    expect(centralContracts.validateHostResumeInstructionEnvelope).toBe(validateHostResumeInstructionEnvelope);
    expect(centralContracts.validateHostResumeResponseEnvelope).toBe(validateHostResumeResponseEnvelope);
    expect(centralContracts.projectHostResumeProtocolResult).toBe(projectHostResumeProtocolResult);
    expect(centralContracts.auditHostResumeResponseConsistency).toBe(auditHostResumeResponseConsistency);
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_RESPONSE_CONSISTENCY_AUDIT_VERSION).toBe("0.73");
  });

  it("validates a host resume session envelope", () => {
    expect(validateHostResumeSessionEnvelope(session())).toEqual(session());
  });

  it("validates a host resume instruction envelope", () => {
    expect(validateHostResumeInstructionEnvelope(instruction())).toEqual(instruction());
  });

  it("validates completed, partial, declined, and blocked response envelopes", () => {
    const baseSession = session();
    expect(validateHostResumeResponseEnvelope(response("completed", satisfiedItems), baseSession).responseStatus).toBe("completed");
    expect(validateHostResumeResponseEnvelope(response("partially_completed", [satisfiedItems[0]!]), baseSession).responseStatus).toBe(
      "partially_completed"
    );
    expect(
      validateHostResumeResponseEnvelope(
        response("declined", [
          {
            instructionId: "resume_typecheck",
            itemStatus: "declined",
            declaredEvidenceIds: [],
            note: "host declined this resume instruction",
            rawContentAllowed: false
          }
        ]),
        baseSession
      ).responseStatus
    ).toBe("declined");
    expect(
      validateHostResumeResponseEnvelope(
        response("blocked", [
          {
            instructionId: "resume_tests",
            itemStatus: "blocked",
            declaredEvidenceIds: [],
            note: "host cannot resume test evidence yet",
            rawContentAllowed: false
          }
        ]),
        baseSession
      ).responseStatus
    ).toBe("blocked");
  });

  it("parses response JSON through the response validator", () => {
    const parsed = parseHostResumeResponseEnvelopeText(JSON.stringify(response("completed", satisfiedItems)), session());
    expect(parsed.responseId).toBe("resume_response_completed");
  });

  it("requires source session context when validating a response envelope", () => {
    const validateWithoutSession = validateHostResumeResponseEnvelope as (data: unknown, sourceSession?: unknown) => unknown;
    expect(() => validateWithoutSession(response("completed", satisfiedItems))).toThrow("source session");
  });

  it.each([
    {
      name: "response item instruction ids must exist in the session",
      mutate: (candidate: HostResumeResponseEnvelope) => {
        candidate.items[0]!.instructionId = "resume_unknown";
      },
      message: "instructionId"
    },
    {
      name: "respondedInstructionIds must exist in the session",
      mutate: (candidate: HostResumeResponseEnvelope) => {
        candidate.respondedInstructionIds = ["resume_unknown"];
      },
      message: "respondedInstructionIds"
    },
    {
      name: "duplicate ids are rejected",
      mutate: (candidate: HostResumeResponseEnvelope) => {
        candidate.respondedInstructionIds = ["resume_typecheck", "resume_typecheck"];
      },
      message: "duplicate"
    },
    {
      name: "invalid compact ids are rejected",
      mutate: (candidate: HostResumeResponseEnvelope) => {
        candidate.responseId = "Resume Response";
      },
      message: "compact identifier"
    },
    {
      name: "unknown fields are rejected",
      mutate: (candidate: HostResumeResponseEnvelope) => Object.assign(candidate, { extra: true }),
      message: "unknown field"
    },
    {
      name: "raw content carrier field names are rejected",
      mutate: (candidate: HostResumeResponseEnvelope) => Object.assign(candidate.items[0]!, { commandOutput: "hidden" }),
      message: "raw content carrier"
    },
    {
      name: "raw content sentinels are rejected",
      mutate: (candidate: HostResumeResponseEnvelope) => {
        candidate.items[0]!.note = rawContentSentinel();
      },
      message: "raw content sentinel"
    },
    {
      name: "rawContentAllowed true is rejected",
      mutate: (candidate: HostResumeResponseEnvelope) => {
        (candidate.items[0]! as { rawContentAllowed: boolean }).rawContentAllowed = true;
      },
      message: "rawContentAllowed"
    },
    {
      name: "currentBehaviorUnchanged false is rejected",
      mutate: (candidate: HostResumeResponseEnvelope) => {
        (candidate as { currentBehaviorUnchanged: boolean }).currentBehaviorUnchanged = false;
      },
      message: "currentBehaviorUnchanged"
    },
    {
      name: "proofSurfaceBehaviorUnchanged false is rejected",
      mutate: (candidate: HostResumeResponseEnvelope) => {
        (candidate as { proofSurfaceBehaviorUnchanged: boolean }).proofSurfaceBehaviorUnchanged = false;
      },
      message: "proofSurfaceBehaviorUnchanged"
    },
    {
      name: "noRuntimeProofBehavior false is rejected",
      mutate: (candidate: HostResumeResponseEnvelope) => {
        (candidate as { noRuntimeProofBehavior: boolean }).noRuntimeProofBehavior = false;
      },
      message: "noRuntimeProofBehavior"
    }
  ])("$name", ({ mutate, message }) => {
    const candidate = response("completed", satisfiedItems);
    mutate(candidate);
    expect(() => validateHostResumeResponseEnvelope(candidate, session())).toThrow(message);
  });

  it("rejects satisfied response items without declared evidence ids", () => {
    const candidate = response("completed", [
      {
        instructionId: "resume_typecheck",
        itemStatus: "satisfied",
        declaredEvidenceIds: [],
        note: "missing compact evidence ids",
        rawContentAllowed: false
      }
    ]);
    expect(() => validateHostResumeResponseEnvelope(candidate, session())).toThrow("declaredEvidenceIds");
  });

  it("rejects mismatched session identifiers", () => {
    const candidate = response("completed", satisfiedItems);
    candidate.sessionId = "session_beta";
    expect(() => validateHostResumeResponseEnvelope(candidate, session())).toThrow("sessionId");
  });

  it("rejects mismatched resume session identifiers", () => {
    const candidate = response("completed", satisfiedItems);
    candidate.resumeSessionId = "resume_session_beta";
    expect(() => validateHostResumeResponseEnvelope(candidate, session())).toThrow("resumeSessionId");
  });

  it("rejects protocol results with instruction ids in conflicting buckets", () => {
    const result = projectHostResumeProtocolResult(session(), response("completed", satisfiedItems));
    result.remainingInstructionIds = ["resume_typecheck"];
    expect(() => validateHostResumeProtocolResult(result)).toThrow("duplicate");
  });

  it("projects completed, partial, declined, and blocked responses without treating normal non-completion as invalid", () => {
    const baseSession = session();
    expect(projectHostResumeProtocolResult(baseSession, response("completed", satisfiedItems))).toMatchObject({
      status: "resume_completed",
      satisfiedInstructionIds: ["resume_typecheck", "resume_tests", "resume_benchmark"],
      remainingInstructionIds: [],
      declinedInstructionIds: [],
      blockedInstructionIds: []
    });
    expect(projectHostResumeProtocolResult(baseSession, response("partially_completed", [satisfiedItems[0]!]))).toMatchObject({
      status: "resume_partial",
      satisfiedInstructionIds: ["resume_typecheck"],
      remainingInstructionIds: ["resume_tests", "resume_benchmark"]
    });
    expect(
      projectHostResumeProtocolResult(
        baseSession,
        response("declined", [
          {
            instructionId: "resume_typecheck",
            itemStatus: "declined",
            declaredEvidenceIds: [],
            note: "host declined this resume instruction",
            rawContentAllowed: false
          }
        ])
      )
    ).toMatchObject({
      status: "resume_declined",
      declinedInstructionIds: ["resume_typecheck"]
    });
    expect(
      projectHostResumeProtocolResult(
        baseSession,
        response("blocked", [
          {
            instructionId: "resume_tests",
            itemStatus: "blocked",
            declaredEvidenceIds: [],
            note: "host is blocked",
            rawContentAllowed: false
          }
        ])
      )
    ).toMatchObject({
      status: "resume_blocked",
      blockedInstructionIds: ["resume_tests"]
    });
  });

  it("audits response status and item status consistency without changing validation semantics", () => {
    expect(auditHostResumeResponseConsistency(session(), response("completed", satisfiedItems))).toMatchObject({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_RESPONSE_CONSISTENCY_AUDIT_VERSION,
      status: "passed",
      responseId: "resume_response_completed",
      resumeSessionId: "resume_session_v072",
      responseStatus: "completed",
      observedItemStatuses: ["satisfied"],
      inconsistentInstructionIds: []
    });

    const partialCompletedResponse = response("completed", [satisfiedItems[0]!]);
    expect(validateHostResumeResponseEnvelope(partialCompletedResponse, session()).responseStatus).toBe("completed");
    expect(auditHostResumeResponseConsistency(session(), partialCompletedResponse)).toMatchObject({
      status: "failed",
      inconsistentInstructionIds: ["resume_tests", "resume_benchmark"]
    });

    const completedWithPartialItem = response("completed", [
      satisfiedItems[0]!,
      {
        instructionId: "resume_tests",
        itemStatus: "partially_satisfied",
        declaredEvidenceIds: ["test_command"],
        note: "test command metadata is present without exit code",
        rawContentAllowed: false
      }
    ]);
    expect(validateHostResumeResponseEnvelope(completedWithPartialItem, session()).responseStatus).toBe("completed");
    expect(auditHostResumeResponseConsistency(session(), completedWithPartialItem)).toMatchObject({
      status: "failed",
      inconsistentInstructionIds: ["resume_tests", "resume_benchmark"]
    });
  });

  it.each([
    {
      name: "partially_completed without satisfied or partially_satisfied item",
      candidate: response("partially_completed", [
        {
          instructionId: "resume_typecheck",
          itemStatus: "declined",
          declaredEvidenceIds: [],
          note: "host declined this instruction",
          rawContentAllowed: false
        }
      ]),
      inconsistentInstructionIds: ["resume_typecheck", "resume_tests", "resume_benchmark"]
    },
    {
      name: "declined with a satisfied item",
      candidate: response("declined", [satisfiedItems[0]!]),
      inconsistentInstructionIds: ["resume_typecheck"]
    },
    {
      name: "blocked without a blocked item",
      candidate: response("blocked", [satisfiedItems[0]!]),
      inconsistentInstructionIds: ["resume_typecheck"]
    },
    {
      name: "blocked while every instruction is satisfied",
      candidate: response("blocked", satisfiedItems),
      inconsistentInstructionIds: ["resume_typecheck", "resume_tests", "resume_benchmark"]
    }
  ])("reports failed consistency for $name", ({ candidate, inconsistentInstructionIds }) => {
    const audit = auditHostResumeResponseConsistency(session(), candidate);
    expect(audit.status).toBe("failed");
    expect(audit.inconsistentInstructionIds).toEqual(inconsistentInstructionIds);
    expect(audit.currentBehaviorUnchanged).toBe(true);
    expect(audit.proofSurfaceBehaviorUnchanged).toBe(true);
    expect(audit.noRuntimeProofBehavior).toBe(true);
  });

  it("keeps host resume protocol metadata out of proof evidence surfaces", async () => {
    const projected = projectHostResumeProtocolResult(session(), response("completed", satisfiedItems));
    await expectFeedbackMetadataExcluded([
      "resume_session_v072",
      "resume_response_completed",
      projected.resultId,
      "resume_typecheck",
      "resume_tests",
      "resume_benchmark"
    ]);
  });
});
