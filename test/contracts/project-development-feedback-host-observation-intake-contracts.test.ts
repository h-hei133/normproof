import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  HOST_RESUME_PROTOCOL_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION,
  type HostResumeResponseEnvelope,
  type HostResumeSessionEnvelope
} from "../../src/contracts/proof/project-development-feedback/host-resume-protocol-contracts/index.js";
import {
  HOST_OBSERVATION_INTAKE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_CONSISTENCY_AUDIT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
  auditHostObservationIntakeConsistency,
  auditHostObservationIntakeLinks,
  parseHostObservationIntakeEnvelopeText,
  validateHostObservationIntakeEnvelope,
  validateHostObservationItem,
  type HostObservationIntakeEnvelope,
  type HostObservationItem
} from "../../src/contracts/proof/project-development-feedback/host-observation-intake-contracts/index.js";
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
    resumeSessionId: "resume_session_v073",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    sourceResultId: "host_feedback_step_result_v073",
    sourcePacketId: "gate_feedback_packet_v073",
    sourceSummaryId: "controlled_scaffold_review_summary_v073",
    instructionIds: ["resume_typecheck", "resume_tests", "resume_benchmark"],
    createdAt: "2026-07-05T00:00:00.000Z",
    noRuntimeProofBehavior: true
  };
}

function response(): HostResumeResponseEnvelope {
  return {
    contract: HOST_RESUME_PROTOCOL_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION,
    responseId: "resume_response_v073",
    resumeSessionId: "resume_session_v073",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    respondedInstructionIds: ["resume_typecheck", "resume_tests"],
    responseStatus: "partially_completed",
    items: [
      {
        instructionId: "resume_typecheck",
        itemStatus: "satisfied",
        declaredEvidenceIds: ["typecheck_command", "typecheck_exit_code"],
        note: "typecheck compact evidence supplied",
        rawContentAllowed: false
      },
      {
        instructionId: "resume_tests",
        itemStatus: "partially_satisfied",
        declaredEvidenceIds: ["test_command"],
        note: "test command metadata supplied",
        rawContentAllowed: false
      }
    ],
    createdAt: "2026-07-05T00:01:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function observation(
  observationId: string,
  instructionId: string,
  overrides: Partial<HostObservationItem> = {}
): HostObservationItem {
  return {
    observationId,
    instructionId,
    observationKind: "verification_command_declared",
    declaredEvidenceIds: [`${observationId}_evidence`],
    authority: "A0",
    status: "present",
    pointer: `${observationId}_pointer`,
    summary: `${observationId} compact metadata`,
    rawContentAllowed: false,
    ...overrides
  };
}

function intake(observations: HostObservationItem[], observationStatus: HostObservationIntakeEnvelope["observationStatus"] = "submitted"): HostObservationIntakeEnvelope {
  return {
    contract: HOST_OBSERVATION_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
    intakeId: "host_observation_intake_v073",
    resumeSessionId: "resume_session_v073",
    responseId: "resume_response_v073",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    observationStatus,
    observations: clone(observations),
    createdAt: "2026-07-05T00:02:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

const allPresentObservations = [
  observation("obs_typecheck", "resume_typecheck", {
    observationKind: "verification_command_declared",
    declaredEvidenceIds: ["typecheck_command", "typecheck_exit_code"]
  }),
  observation("obs_tests", "resume_tests", {
    observationKind: "verification_exit_code_declared",
    declaredEvidenceIds: ["test_command", "test_exit_code"]
  }),
  observation("obs_benchmark", "resume_benchmark", {
    observationKind: "artifact_pointer_declared",
    declaredEvidenceIds: ["benchmark_command", "benchmark_exit_code"]
  })
];

describe("v0.73 - project development feedback host observation intake contracts", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-host-observation-intake-contracts.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports the intake version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION).toBe("0.73");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION
    );
    expect(centralContracts.validateHostObservationItem).toBe(validateHostObservationItem);
    expect(centralContracts.validateHostObservationIntakeEnvelope).toBe(validateHostObservationIntakeEnvelope);
    expect(centralContracts.auditHostObservationIntakeLinks).toBe(auditHostObservationIntakeLinks);
    expect(centralContracts.auditHostObservationIntakeConsistency).toBe(auditHostObservationIntakeConsistency);
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_CONSISTENCY_AUDIT_VERSION).toBe("0.74");
  });

  it("validates all supported observation kinds, authorities, and statuses as compact metadata", () => {
    const kinds: HostObservationItem["observationKind"][] = [
      "changed_files_declared",
      "verification_command_declared",
      "verification_exit_code_declared",
      "artifact_pointer_declared",
      "diff_pointer_declared",
      "ci_status_pointer_declared",
      "human_approval_pointer_declared"
    ];
    const authorities: HostObservationItem["authority"][] = ["A0", "A1", "A2", "A3", "A4"];
    const statuses: HostObservationItem["status"][] = ["present", "missing", "declined", "blocked"];
    const observations = kinds.map((kind, index) =>
      observation(`obs_kind_${index}`, session().instructionIds[index % session().instructionIds.length]!, {
        observationKind: kind,
        authority: authorities[index % authorities.length]!,
        status: statuses[index % statuses.length]!,
        declaredEvidenceIds: statuses[index % statuses.length] === "present" ? [`evidence_${index}`] : [],
        pointer: statuses[index % statuses.length] === "present" ? `pointer_${index}` : ""
      })
    );
    const valid = validateHostObservationIntakeEnvelope(intake(observations, "partial"), session());
    expect(valid.observations.map((item) => item.observationKind)).toEqual(kinds);
  });

  it("parses intake JSON through the intake validator", () => {
    const parsed = parseHostObservationIntakeEnvelopeText(JSON.stringify(intake(allPresentObservations)), session());
    expect(parsed.intakeId).toBe("host_observation_intake_v073");
  });

  it.each([
    {
      name: "unknown fields",
      mutate: (candidate: HostObservationIntakeEnvelope) => Object.assign(candidate, { extra: true }),
      message: "unknown field"
    },
    {
      name: "duplicate observation ids",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        candidate.observations[1]!.observationId = candidate.observations[0]!.observationId;
      },
      message: "duplicate"
    },
    {
      name: "invalid compact ids",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        candidate.intakeId = "Invalid Intake";
      },
      message: "compact identifier"
    },
    {
      name: "invalid status values",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        candidate.observations[0]!.status = "unknown" as HostObservationItem["status"];
      },
      message: "status"
    },
    {
      name: "invalid observation kinds",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        candidate.observations[0]!.observationKind = "unknown" as HostObservationItem["observationKind"];
      },
      message: "observationKind"
    },
    {
      name: "invalid authority values",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        candidate.observations[0]!.authority = "S0" as HostObservationItem["authority"];
      },
      message: "authority"
    },
    {
      name: "undeclared instruction ids",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        candidate.observations[0]!.instructionId = "resume_unknown";
      },
      message: "instructionId"
    },
    {
      name: "present observations without evidence ids",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        candidate.observations[0]!.declaredEvidenceIds = [];
      },
      message: "declaredEvidenceIds"
    },
    {
      name: "duplicate declared evidence ids",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        candidate.observations[0]!.declaredEvidenceIds = ["typecheck_command", "typecheck_command"];
      },
      message: "duplicate"
    },
    {
      name: "present observations without pointer",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        candidate.observations[0]!.pointer = "";
      },
      message: "pointer"
    },
    {
      name: "rawContentAllowed true",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        (candidate.observations[0]! as { rawContentAllowed: boolean }).rawContentAllowed = true;
      },
      message: "rawContentAllowed"
    },
    {
      name: "raw content carrier field names",
      mutate: (candidate: HostObservationIntakeEnvelope) => Object.assign(candidate.observations[0]!, { commandOutput: "hidden" }),
      message: "raw content carrier"
    },
    {
      name: "raw content sentinels",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        candidate.observations[0]!.summary = rawContentSentinel();
      },
      message: "raw content sentinel"
    },
    {
      name: "currentBehaviorUnchanged false",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        (candidate as { currentBehaviorUnchanged: boolean }).currentBehaviorUnchanged = false;
      },
      message: "currentBehaviorUnchanged"
    },
    {
      name: "proofSurfaceBehaviorUnchanged false",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        (candidate as { proofSurfaceBehaviorUnchanged: boolean }).proofSurfaceBehaviorUnchanged = false;
      },
      message: "proofSurfaceBehaviorUnchanged"
    },
    {
      name: "noRuntimeProofBehavior false",
      mutate: (candidate: HostObservationIntakeEnvelope) => {
        (candidate as { noRuntimeProofBehavior: boolean }).noRuntimeProofBehavior = false;
      },
      message: "noRuntimeProofBehavior"
    }
  ])("rejects $name", ({ mutate, message }) => {
    const candidate = intake(allPresentObservations);
    mutate(candidate);
    expect(() => validateHostObservationIntakeEnvelope(candidate, session())).toThrow(message);
  });

  it("audits observation links as passed, partial, declined, blocked, and failed without treating normal non-completion as invalid", () => {
    expect(auditHostObservationIntakeLinks(session(), intake(allPresentObservations), response())).toMatchObject({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
      status: "passed",
      intakeId: "host_observation_intake_v073",
      resumeSessionId: "resume_session_v073",
      satisfiedInstructionIds: ["resume_typecheck", "resume_tests", "resume_benchmark"],
      missingInstructionIds: [],
      observationIds: ["obs_typecheck", "obs_tests", "obs_benchmark"],
      evidenceIds: [
        "typecheck_command",
        "typecheck_exit_code",
        "test_command",
        "test_exit_code",
        "benchmark_command",
        "benchmark_exit_code"
      ]
    });
    expect(auditHostObservationIntakeLinks(session(), intake([allPresentObservations[0]!]), response())).toMatchObject({
      status: "partial",
      satisfiedInstructionIds: ["resume_typecheck"],
      missingInstructionIds: ["resume_tests", "resume_benchmark"]
    });
    expect(
      auditHostObservationIntakeLinks(
        session(),
        intake([
          observation("obs_declined", "resume_typecheck", {
            status: "declined",
            declaredEvidenceIds: [],
            pointer: ""
          })
        ], "declined"),
        response()
      )
    ).toMatchObject({
      status: "declined",
      declinedInstructionIds: ["resume_typecheck"]
    });
    expect(
      auditHostObservationIntakeLinks(
        session(),
        intake([
          observation("obs_blocked", "resume_tests", {
            status: "blocked",
            declaredEvidenceIds: [],
            pointer: ""
          })
        ], "blocked"),
        response()
      )
    ).toMatchObject({
      status: "blocked",
      blockedInstructionIds: ["resume_tests"]
    });
    const mismatched = intake(allPresentObservations);
    mismatched.responseId = "resume_response_other";
    expect(auditHostObservationIntakeLinks(session(), mismatched, response())).toMatchObject({
      status: "failed",
      satisfiedInstructionIds: [],
      missingInstructionIds: ["resume_typecheck", "resume_tests", "resume_benchmark"]
    });
  });

  it("audits observation status and item status consistency without changing validation semantics", () => {
    expect(auditHostObservationIntakeConsistency(session(), intake(allPresentObservations, "submitted"))).toMatchObject({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_CONSISTENCY_AUDIT_VERSION,
      status: "passed",
      intakeId: "host_observation_intake_v073",
      resumeSessionId: "resume_session_v073",
      observationStatus: "submitted",
      observedItemStatuses: ["present"],
      inconsistentObservationIds: []
    });

    const submittedWithoutPresent = intake([
      observation("obs_missing", "resume_typecheck", {
        status: "missing",
        declaredEvidenceIds: [],
        pointer: ""
      })
    ], "submitted");
    expect(validateHostObservationIntakeEnvelope(submittedWithoutPresent, session()).observationStatus).toBe("submitted");
    expect(auditHostObservationIntakeConsistency(session(), submittedWithoutPresent)).toMatchObject({
      status: "failed",
      inconsistentObservationIds: ["obs_missing"]
    });

    const blockedWithoutBlocked = intake([
      observation("obs_missing_blocked_status", "resume_tests", {
        status: "missing",
        declaredEvidenceIds: [],
        pointer: ""
      })
    ], "blocked");
    expect(validateHostObservationIntakeEnvelope(blockedWithoutBlocked, session()).observationStatus).toBe("blocked");
    expect(auditHostObservationIntakeConsistency(session(), blockedWithoutBlocked)).toMatchObject({
      status: "failed",
      inconsistentObservationIds: ["obs_missing_blocked_status"]
    });
  });

  it.each([
    {
      name: "partial without present observations",
      candidate: intake([
        observation("obs_declined_partial", "resume_typecheck", {
          status: "declined",
          declaredEvidenceIds: [],
          pointer: ""
        })
      ], "partial"),
      inconsistentObservationIds: ["obs_declined_partial"]
    },
    {
      name: "declined with a present observation",
      candidate: intake([allPresentObservations[0]!], "declined"),
      inconsistentObservationIds: ["obs_typecheck"]
    },
    {
      name: "declined with a blocked observation",
      candidate: intake([
        observation("obs_blocked_declined_status", "resume_tests", {
          status: "blocked",
          declaredEvidenceIds: [],
          pointer: ""
        })
      ], "declined"),
      inconsistentObservationIds: ["obs_blocked_declined_status"]
    },
    {
      name: "blocked while every instruction has present observations",
      candidate: intake([
        ...allPresentObservations,
        observation("obs_blocked_extra", "resume_tests", {
          status: "blocked",
          declaredEvidenceIds: [],
          pointer: ""
        })
      ], "blocked"),
      inconsistentObservationIds: ["obs_typecheck", "obs_tests", "obs_benchmark"]
    }
  ])("reports failed consistency for $name", ({ candidate, inconsistentObservationIds }) => {
    const audit = auditHostObservationIntakeConsistency(session(), candidate);
    expect(audit.status).toBe("failed");
    expect(audit.inconsistentObservationIds).toEqual(inconsistentObservationIds);
    expect(audit.currentBehaviorUnchanged).toBe(true);
    expect(audit.proofSurfaceBehaviorUnchanged).toBe(true);
    expect(audit.noRuntimeProofBehavior).toBe(true);
  });

  it("keeps host observation intake metadata out of proof evidence surfaces", async () => {
    await expectFeedbackMetadataExcluded([
      "host_observation_intake_v073",
      "obs_typecheck",
      "obs_tests",
      "obs_benchmark",
      "typecheck_command",
      "test_command",
      "benchmark_command"
    ]);
  });
});
