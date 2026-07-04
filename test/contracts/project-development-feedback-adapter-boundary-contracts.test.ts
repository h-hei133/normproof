import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  HOST_FEEDBACK_CONTRACT_VERSION,
  type GateFeedbackPacket,
  type HostStepRequest
} from "../../src/contracts/proof/host-feedback-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION
} from "../../src/contracts/proof/project-development-feedback-profile-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
  parseHostFeedbackRetrySubmissionText,
  parseHostFeedbackSessionText,
  parseHostFeedbackStepResultText,
  parseHostFeedbackStepSubmissionText,
  validateHostFeedbackEvidencePointer,
  validateHostFeedbackRetrySubmission,
  validateHostFeedbackSession,
  validateHostFeedbackStepResult,
  validateHostFeedbackStepSubmission,
  type HostFeedbackEvidencePointer,
  type HostFeedbackRetrySubmission,
  type HostFeedbackSession,
  type HostFeedbackStepResult,
  type HostFeedbackStepSubmission
} from "../../src/contracts/proof/project-development-feedback/adapter-boundary-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION,
  runProjectDevelopmentFeedbackLoop
} from "../../src/contracts/proof/project-development-feedback/loop-harness.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION
} from "../../src/contracts/proof/project-development-feedback/packet-builder.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

const sourceFixturePath = "test/fixtures/project-development-feedback/missing-verification-evidence-packet.json";
const adapterFixtureDir = "test/fixtures/project-development-feedback/adapter-boundary";

type SourceFixture = {
  fixtureId: string;
  profileId: string;
  profileVersion: "0.45";
  sourceTemplateIds: string[];
  hostStepRequest: HostStepRequest;
  gateFeedbackPacket: GateFeedbackPacket;
};

async function readSourceFixture(): Promise<SourceFixture> {
  return JSON.parse(await readFile(resolve(sourceFixturePath), "utf8")) as SourceFixture;
}

async function readAdapterFixture<T>(name: string): Promise<T> {
  return JSON.parse(await readFile(resolve(adapterFixtureDir, name), "utf8")) as T;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function validSession(source: SourceFixture): HostFeedbackSession {
  return {
    boundaryVersion: PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
    sessionId: "project-development-session-1",
    runId: source.hostStepRequest.runId,
    loopId: source.hostStepRequest.loopId,
    profileId: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
    profileVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
    hostFeedbackContractVersion: HOST_FEEDBACK_CONTRACT_VERSION,
    status: "open",
    createdAt: "2026-07-03T00:00:00.000Z",
    noRuntimeProofBehavior: true
  };
}

function evidencePointers(source: SourceFixture): HostFeedbackEvidencePointer[] {
  return source.hostStepRequest.evidenceSummary.map((entry) => ({
    evidenceId: entry.evidenceId,
    kind: entry.sourceKind,
    authority: entry.authority,
    present: entry.present,
    status: entry.present ? "present" : "missing",
    compactSummary: `${entry.evidenceId} compact pointer`,
    rawContentAllowed: false
  }));
}

function validSubmission(source: SourceFixture, session = validSession(source)): HostFeedbackStepSubmission {
  return {
    boundaryVersion: PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
    submissionId: "project-development-submission-1",
    sessionId: session.sessionId,
    submissionIndex: 0,
    request: source.hostStepRequest,
    evidencePointers: evidencePointers(source),
    createdAt: "2026-07-03T00:00:10.000Z",
    noRuntimeProofBehavior: true
  };
}

function validResult(source: SourceFixture, session = validSession(source), submission = validSubmission(source, session)): HostFeedbackStepResult {
  return {
    boundaryVersion: PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
    resultId: "project-development-result-1",
    sessionId: session.sessionId,
    submissionId: submission.submissionId,
    submissionIndex: submission.submissionIndex,
    packet: source.gateFeedbackPacket,
    terminal: false,
    resumeAllowed: source.gateFeedbackPacket.resumePolicy.resumeAllowed,
    requiredEvidenceBeforeRetry: source.gateFeedbackPacket.resumePolicy.requiredEvidenceBeforeRetry,
    createdAt: "2026-07-03T00:00:20.000Z",
    noRuntimeProofBehavior: true
  };
}

function repairedRequest(source: SourceFixture): HostStepRequest {
  const request = clone(source.hostStepRequest);
  const required = new Set(source.gateFeedbackPacket.resumePolicy.requiredEvidenceBeforeRetry);
  request.requestId = "project-development-request-2";
  request.stepIndex += 1;
  request.evidenceSummary = request.evidenceSummary.map((entry) =>
    required.has(entry.evidenceId) ? { ...entry, present: true, status: "present", estimatedBytes: 64 } : entry
  );
  request.openObligationIds = [];
  request.createdAt = "2026-07-03T00:01:00.000Z";
  return request;
}

function validRetry(
  source: SourceFixture,
  session = validSession(source),
  result = validResult(source, session)
): HostFeedbackRetrySubmission {
  const submission = validSubmission(source, session);
  submission.submissionId = "project-development-submission-2";
  submission.submissionIndex = 1;
  submission.request = repairedRequest(source);
  submission.evidencePointers = evidencePointers({ ...source, hostStepRequest: submission.request });
  submission.createdAt = "2026-07-03T00:01:10.000Z";
  return {
    boundaryVersion: PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
    retrySubmissionId: "project-development-retry-1",
    sessionId: session.sessionId,
    previousResultId: result.resultId,
    submission,
    satisfiesEvidenceIds: result.requiredEvidenceBeforeRetry,
    createdAt: "2026-07-03T00:01:20.000Z",
    noRuntimeProofBehavior: true
  };
}

function rawContentSentinel(): string {
  return String.fromCodePoint(82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76);
}

describe("v0.51 - project development feedback adapter boundary contracts", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-adapter-boundary-contracts.test.ts"), "utf8");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports adapter boundary version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION).toBe("0.51");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION).toBe(PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION);
    expect(centralContracts.validateHostFeedbackSession).toBe(validateHostFeedbackSession);
    expect(centralContracts.validateHostFeedbackStepSubmission).toBe(validateHostFeedbackStepSubmission);
    expect(centralContracts.validateHostFeedbackStepResult).toBe(validateHostFeedbackStepResult);
    expect(centralContracts.validateHostFeedbackRetrySubmission).toBe(validateHostFeedbackRetrySubmission);
  });

  it("validates and parses metadata-only session, submission, result, retry, and evidence pointer envelopes", async () => {
    const source = await readSourceFixture();
    const session = validSession(source);
    const submission = validSubmission(source, session);
    const result = validResult(source, session, submission);
    const retry = validRetry(source, session, result);

    expect(validateHostFeedbackSession(session)).toEqual(session);
    expect(validateHostFeedbackEvidencePointer(submission.evidencePointers[0])).toEqual(submission.evidencePointers[0]);
    expect(validateHostFeedbackStepSubmission(submission, session)).toEqual(submission);
    expect(validateHostFeedbackStepResult(result, session, submission)).toEqual(result);
    expect(validateHostFeedbackRetrySubmission(retry, session, result)).toEqual(retry);
    expect(parseHostFeedbackSessionText(JSON.stringify(session))).toEqual(session);
    expect(parseHostFeedbackStepSubmissionText(JSON.stringify(submission), session)).toEqual(submission);
    expect(parseHostFeedbackStepResultText(JSON.stringify(result), session, submission)).toEqual(result);
    expect(parseHostFeedbackRetrySubmissionText(JSON.stringify(retry), session, result)).toEqual(retry);
  });

  it("validates tracked adapter boundary fixtures", async () => {
    const session = validateHostFeedbackSession(await readAdapterFixture<HostFeedbackSession>("valid-session.json"));
    const submission = validateHostFeedbackStepSubmission(await readAdapterFixture<HostFeedbackStepSubmission>("valid-step-submission.json"), session);
    const result = validateHostFeedbackStepResult(await readAdapterFixture<HostFeedbackStepResult>("valid-step-result.json"), session, submission);
    const retry = validateHostFeedbackRetrySubmission(await readAdapterFixture<HostFeedbackRetrySubmission>("valid-retry-submission.json"), session, result);

    expect(session.boundaryVersion).toBe(PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION);
    expect(submission.request.runId).toBe(session.runId);
    expect(result.requiredEvidenceBeforeRetry).toEqual(result.packet.resumePolicy.requiredEvidenceBeforeRetry);
    expect(retry.satisfiesEvidenceIds).toEqual(result.requiredEvidenceBeforeRetry);
  });

  it("keeps valid retry fixture hostClaim summary accurate after compact evidence is present", async () => {
    const session = validateHostFeedbackSession(await readAdapterFixture<HostFeedbackSession>("valid-session.json"));
    const result = validateHostFeedbackStepResult(await readAdapterFixture<HostFeedbackStepResult>("valid-step-result.json"), session);
    const retry = validateHostFeedbackRetrySubmission(await readAdapterFixture<HostFeedbackRetrySubmission>("valid-retry-submission.json"), session, result);

    expect(retry.submission.request.evidenceSummary.filter((entry) => retry.satisfiesEvidenceIds.includes(entry.evidenceId)).every((entry) => entry.present)).toBe(true);
    expect(retry.submission.request.hostClaim.summary).toContain("compact verification evidence");
    expect(retry.submission.request.hostClaim.summary).not.toContain("missing");
  });

  it("keeps continue_allowed terminal invariants synchronized", async () => {
    const source = await readSourceFixture();
    const session = validSession(source);
    const continuePacket = runProjectDevelopmentFeedbackLoop({
      loopHarnessVersion: PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION,
      profile: JSON.parse(await readFile(resolve("norm-packs/project-development-v0/feedback-profile.json"), "utf8")),
      requests: [source.hostStepRequest, repairedRequest(source)],
      packetIdPrefix: "project-development-packet-",
      firstIteration: 1,
      maxRetryHint: 2
    }).packets.at(-1)!;
    const submission = validSubmission(source, session);
    submission.submissionId = "project-development-submission-2";
    submission.submissionIndex = 1;
    submission.request = repairedRequest(source);
    submission.evidencePointers = evidencePointers({ ...source, hostStepRequest: submission.request });
    submission.createdAt = "2026-07-03T00:01:10.000Z";
    const result: HostFeedbackStepResult = {
      ...validResult(source, session, submission),
      packet: continuePacket,
      terminal: true,
      resumeAllowed: continuePacket.resumePolicy.resumeAllowed,
      requiredEvidenceBeforeRetry: []
    };

    expect(validateHostFeedbackStepResult(result, session, submission).terminal).toBe(true);
  });

  it.each([
    {
      name: "missing evidence pointer",
      mutate: (submission: HostFeedbackStepSubmission) => {
        submission.evidencePointers = submission.evidencePointers.slice(1);
      },
      message: "evidencePointers"
    },
    {
      name: "extra evidence pointer",
      mutate: (submission: HostFeedbackStepSubmission) => {
        submission.evidencePointers.push({
          evidenceId: "extra_evidence",
          kind: "command",
          authority: "A0",
          present: true,
          status: "present",
          compactSummary: "extra compact pointer",
          rawContentAllowed: false
        });
      },
      message: "evidencePointers"
    },
    {
      name: "pointer present mismatch",
      mutate: (submission: HostFeedbackStepSubmission) => {
        submission.evidencePointers[0]!.present = !submission.request.evidenceSummary[0]!.present;
      },
      message: "present"
    },
    {
      name: "pointer status mismatch",
      mutate: (submission: HostFeedbackStepSubmission) => {
        submission.evidencePointers[0]!.status = submission.request.evidenceSummary[0]!.status === "present" ? "missing" : "present";
      },
      message: "status"
    },
    {
      name: "pointer authority mismatch",
      mutate: (submission: HostFeedbackStepSubmission) => {
        submission.evidencePointers[0]!.authority = "A1";
      },
      message: "authority"
    },
    {
      name: "pointer kind mismatch",
      mutate: (submission: HostFeedbackStepSubmission) => {
        submission.evidencePointers[0]!.kind = "runtime";
      },
      message: "kind"
    }
  ])("rejects $name against request evidence summary", async ({ mutate, message }) => {
    const source = await readSourceFixture();
    const session = validSession(source);
    const submission = validSubmission(source, session);
    mutate(submission);
    expect(() => validateHostFeedbackStepSubmission(submission, session)).toThrow(message);
  });

  it.each([
    {
      name: "session unknown field",
      value: async (source: SourceFixture) => ({ ...validSession(source), extra: true }),
      validate: (value: unknown) => validateHostFeedbackSession(value),
      message: "unknown field"
    },
    {
      name: "bad boundary version",
      value: async (source: SourceFixture) => ({ ...validSession(source), boundaryVersion: "0.50" }),
      validate: (value: unknown) => validateHostFeedbackSession(value),
      message: "boundaryVersion"
    },
    {
      name: "bad timestamp",
      value: async (source: SourceFixture) => ({ ...validSession(source), createdAt: "2026-07-03" }),
      validate: (value: unknown) => validateHostFeedbackSession(value),
      message: "ISO timestamp"
    },
    {
      name: "bad authority",
      value: async (source: SourceFixture) => ({ ...evidencePointers(source)[0], authority: "S0" }),
      validate: (value: unknown) => validateHostFeedbackEvidencePointer(value),
      message: "authority"
    },
    {
      name: "rawContentAllowed true",
      value: async (source: SourceFixture) => ({ ...evidencePointers(source)[0], rawContentAllowed: true }),
      validate: (value: unknown) => validateHostFeedbackEvidencePointer(value),
      message: "rawContentAllowed"
    },
    {
      name: "raw content sentinel",
      value: async (source: SourceFixture) => ({ ...evidencePointers(source)[0], compactSummary: rawContentSentinel() }),
      validate: (value: unknown) => validateHostFeedbackEvidencePointer(value),
      message: "raw content sentinel"
    },
    {
      name: "duplicate evidence pointer ids",
      value: async (source: SourceFixture) => {
        const submission = validSubmission(source);
        submission.evidencePointers = [submission.evidencePointers[0]!, submission.evidencePointers[0]!];
        return submission;
      },
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackStepSubmission(value, validSession(source)),
      message: "duplicate"
    },
    {
      name: "sessionId mismatch",
      value: async (source: SourceFixture) => ({ ...validSubmission(source), sessionId: "project-development-session-2" }),
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackStepSubmission(value, validSession(source)),
      message: "sessionId"
    },
    {
      name: "runId mismatch",
      value: async (source: SourceFixture) => {
        const submission = validSubmission(source);
        submission.request = { ...submission.request, runId: "project-development-run-2" };
        return submission;
      },
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackStepSubmission(value, validSession(source)),
      message: "runId"
    },
    {
      name: "loopId mismatch",
      value: async (source: SourceFixture) => {
        const submission = validSubmission(source);
        submission.request = { ...submission.request, loopId: "project-development-loop-2" };
        return submission;
      },
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackStepSubmission(value, validSession(source)),
      message: "loopId"
    },
    {
      name: "result packet runId mismatch with submission",
      value: async (source: SourceFixture) => {
        const result = validResult(source);
        result.packet = { ...result.packet, runId: "project-development-run-2" };
        return result;
      },
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackStepResult(value, undefined, validSubmission(source)),
      message: "runId"
    },
    {
      name: "result packet loopId mismatch with submission",
      value: async (source: SourceFixture) => {
        const result = validResult(source);
        result.packet = { ...result.packet, loopId: "project-development-loop-2", loopState: { ...result.packet.loopState, loopId: "project-development-loop-2" } };
        return result;
      },
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackStepResult(value, undefined, validSubmission(source)),
      message: "loopId"
    },
    {
      name: "requiredEvidenceBeforeRetry mismatch",
      value: async (source: SourceFixture) => ({ ...validResult(source), requiredEvidenceBeforeRetry: ["changed_files"] }),
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackStepResult(value, validSession(source), validSubmission(source)),
      message: "requiredEvidenceBeforeRetry"
    },
    {
      name: "resumeAllowed mismatch",
      value: async (source: SourceFixture) => ({ ...validResult(source), resumeAllowed: false }),
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackStepResult(value, validSession(source), validSubmission(source)),
      message: "resumeAllowed"
    },
    {
      name: "terminal invariant mismatch",
      value: async (source: SourceFixture) => ({ ...validResult(source), terminal: true }),
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackStepResult(value, validSession(source), validSubmission(source)),
      message: "terminal"
    },
    {
      name: "duplicate satisfiesEvidenceIds",
      value: async (source: SourceFixture) => {
        const result = validResult(source);
        const retry = validRetry(source, validSession(source), result);
        retry.satisfiesEvidenceIds = [result.requiredEvidenceBeforeRetry[0]!, result.requiredEvidenceBeforeRetry[0]!];
        return retry;
      },
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackRetrySubmission(value, validSession(source), validResult(source)),
      message: "duplicate"
    },
    {
      name: "satisfiesEvidenceIds outside previous result",
      value: async (source: SourceFixture) => ({ ...validRetry(source), satisfiesEvidenceIds: ["changed_files"] }),
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackRetrySubmission(value, validSession(source), validResult(source)),
      message: "satisfiesEvidenceIds"
    },
    {
      name: "retry submission runId mismatch with previous result",
      value: async (source: SourceFixture) => {
        const retry = validRetry(source);
        retry.submission.request = { ...retry.submission.request, runId: "project-development-run-2" };
        return retry;
      },
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackRetrySubmission(value, undefined, validResult(source)),
      message: "runId"
    },
    {
      name: "retry submission loopId mismatch with previous result",
      value: async (source: SourceFixture) => {
        const retry = validRetry(source);
        retry.submission.request = { ...retry.submission.request, loopId: "project-development-loop-2" };
        return retry;
      },
      validate: (value: unknown, source: SourceFixture) => validateHostFeedbackRetrySubmission(value, undefined, validResult(source)),
      message: "loopId"
    }
  ])("rejects $name", async ({ value, validate, message }) => {
    const source = await readSourceFixture();
    const candidate = await value(source);
    expect(() => validate(candidate, source)).toThrow(message);
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const source = await readSourceFixture();
    const session = validSession(source);
    const submission = validSubmission(source, session);
    const result = validResult(source, session, submission);
    const retry = validRetry(source, session, result);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION,
      source.fixtureId,
      source.profileId,
      ...source.sourceTemplateIds,
      session.sessionId,
      submission.submissionId,
      result.resultId,
      retry.retrySubmissionId,
      result.packet.packetId,
      result.packet.requestId,
      result.packet.runId,
      result.packet.loopId,
      ...submission.evidencePointers.map((pointer) => pointer.evidenceId),
      ...result.packet.items.map((item) => item.id),
      ...result.packet.repairInstructions.map((repair) => repair.id)
    ]);

    await expectFeedbackMetadataExcluded(forbiddenIds);
  });

  it("keeps stored benchmark totals stable", async () => {
    const softwareSummary = JSON.parse(await readFile(resolve("test/benchmark/summary.json"), "utf8"));
    const crossDomainSummary = JSON.parse(await readFile(resolve("test/benchmark/cross-domain/summary.json"), "utf8"));

    expect(softwareSummary).toMatchObject({
      totalCaseCount: 6,
      provenCount: 2,
      notProvenCount: 3,
      failedCount: 1
    });
    expect(crossDomainSummary).toMatchObject({
      totalCaseCount: 23,
      provenCount: 4,
      notProvenCount: 18,
      failedCount: 1
    });
  });
});
