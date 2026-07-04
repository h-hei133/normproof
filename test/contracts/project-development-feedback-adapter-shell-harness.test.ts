import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import { type HostStepEvidenceSummary } from "../../src/contracts/proof/host-feedback-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
  type HostFeedbackSession,
  type HostFeedbackStepSubmission
} from "../../src/contracts/proof/project-development-feedback/adapter-boundary-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
  type EvidenceHandoffBundle
} from "../../src/contracts/proof/project-development-feedback/evidence-handoff-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION,
  runProjectDevelopmentFeedbackAdapterShell,
  type ProjectDevelopmentFeedbackAdapterShellInput
} from "../../src/contracts/proof/project-development-feedback/adapter-shell-harness.js";
import { type ProjectDevelopmentFeedbackProfile } from "../../src/contracts/proof/project-development-feedback-profile-contracts.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

const adapterFixtureDir = "test/fixtures/project-development-feedback/adapter-boundary";
const handoffFixtureDir = "test/fixtures/project-development-feedback/evidence-handoff";

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(resolve(path), "utf8")) as T;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function pointerStatus(entry: HostStepEvidenceSummary): "present" | "missing" {
  return entry.present && entry.status === "present" ? "present" : "missing";
}

function syncPointers(submission: HostFeedbackStepSubmission): void {
  submission.evidencePointers = submission.request.evidenceSummary.map((entry) => ({
    evidenceId: entry.evidenceId,
    kind: entry.sourceKind,
    authority: entry.authority,
    present: entry.present,
    status: pointerStatus(entry),
    compactSummary: `${entry.evidenceId} compact pointer`,
    rawContentAllowed: false
  }));
}

function markPresent(submission: HostFeedbackStepSubmission, evidenceIds: string[]): void {
  const present = new Set(evidenceIds);
  submission.request.evidenceSummary = submission.request.evidenceSummary.map((entry) =>
    present.has(entry.evidenceId) ? { ...entry, present: true, status: "present", estimatedBytes: 64 } : entry
  );
  syncPointers(submission);
}

function makeNextSubmission(
  base: HostFeedbackStepSubmission,
  submissionId: string,
  requestId: string,
  submissionIndex: number,
  stepIndex: number,
  createdAt: string,
  presentEvidenceIds: string[],
  openObligationIds: string[]
): HostFeedbackStepSubmission {
  const submission = clone(base);
  submission.submissionId = submissionId;
  submission.submissionIndex = submissionIndex;
  submission.createdAt = createdAt;
  submission.request.requestId = requestId;
  submission.request.stepIndex = stepIndex;
  submission.request.createdAt = createdAt;
  submission.request.openObligationIds = openObligationIds;
  submission.request.hostClaim.summary = openObligationIds.length === 0
    ? "Changed files and compact verification evidence are present."
    : "Compact typecheck evidence is present; compact test and benchmark evidence are missing.";
  markPresent(submission, presentEvidenceIds);
  return submission;
}

async function baseInput(): Promise<ProjectDevelopmentFeedbackAdapterShellInput> {
  const profile = await readJson<ProjectDevelopmentFeedbackProfile>("norm-packs/project-development-v0/feedback-profile.json");
  const session = await readJson<HostFeedbackSession>(`${adapterFixtureDir}/valid-session.json`);
  const first = await readJson<HostFeedbackStepSubmission>(`${adapterFixtureDir}/valid-step-submission.json`);
  const second = makeNextSubmission(
    first,
    "project-development-submission-2",
    "project-development-request-2",
    1,
    2,
    "2026-07-03T00:01:00.000Z",
    ["changed_files", "typecheck_command", "typecheck_exit_code"],
    ["test_evidence_present", "benchmark_evidence_present"]
  );
  const third = makeNextSubmission(
    first,
    "project-development-submission-3",
    "project-development-request-3",
    2,
    3,
    "2026-07-03T00:02:00.000Z",
    [
      "changed_files",
      "typecheck_command",
      "typecheck_exit_code",
      "test_command",
      "test_exit_code",
      "benchmark_command",
      "benchmark_exit_code"
    ],
    []
  );
  const firstHandoff = await readJson<EvidenceHandoffBundle>(`${handoffFixtureDir}/partial-handoff-bundle.json`);
  const secondHandoff = await readJson<EvidenceHandoffBundle>(`${handoffFixtureDir}/valid-handoff-bundle.json`);
  secondHandoff.bundleId = "project-development-handoff-2";
  secondHandoff.sourceResultId = "project-development-result-2";
  secondHandoff.sourcePacketId = "project-development-packet-2";
  secondHandoff.items = secondHandoff.items.filter((item) => item.evidenceId.startsWith("test_") || item.evidenceId.startsWith("benchmark_"));
  secondHandoff.createdAt = "2026-07-03T00:01:30.000Z";

  return {
    shellVersion: PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION,
    profile,
    session,
    submissions: [first, second, third],
    handoffBundles: [firstHandoff, secondHandoff],
    packetIdPrefix: "project-development-packet-",
    resultIdPrefix: "project-development-result-",
    firstIteration: 1,
    maxRetryHint: 2
  };
}

describe("v0.53 - project development feedback adapter shell harness", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-adapter-shell-harness.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports adapter shell version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION).toBe("0.53");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION).toBe(PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION);
    expect(centralContracts.runProjectDevelopmentFeedbackAdapterShell).toBe(runProjectDevelopmentFeedbackAdapterShell);
  });

  it("runs a three-step compact adapter shell flow to continue_allowed", async () => {
    const result = runProjectDevelopmentFeedbackAdapterShell(await baseInput());
    expect(result.shellVersion).toBe(PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION);
    expect(result.stepResults.map((entry) => entry.packet.status)).toEqual(["repair_required", "repair_required", "continue_allowed"]);
    expect(result.handoffResults).toHaveLength(2);
    expect(result.handoffResults[0]!.providedEvidenceIds).toEqual(["typecheck_command", "typecheck_exit_code"]);
    expect(result.handoffResults[0]!.missingEvidenceIds).toEqual(["test_command", "test_exit_code", "benchmark_command", "benchmark_exit_code"]);
    expect(result.handoffResults[1]!.allRequiredEvidenceSatisfied).toBe(true);
    expect(result.terminalStatus).toBe("continue_allowed");
    expect(result.finalCanFinalize).toBe(true);
  });

  it.each([
    {
      name: "bad version",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.shellVersion = "0.52" as ProjectDevelopmentFeedbackAdapterShellInput["shellVersion"];
      },
      message: "shellVersion"
    },
    {
      name: "less than two submissions",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.submissions = input.submissions.slice(0, 1);
        input.handoffBundles = [];
      },
      message: "submissions"
    },
    {
      name: "handoff count mismatch",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.handoffBundles = input.handoffBundles.slice(0, 1);
      },
      message: "handoffBundles"
    },
    {
      name: "session not open",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.session.status = "terminal";
      },
      message: "session"
    },
    {
      name: "session run mismatch",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.session.runId = "project-development-run-2";
      },
      message: "runId"
    },
    {
      name: "session loop mismatch",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.session.loopId = "project-development-loop-2";
      },
      message: "loopId"
    },
    {
      name: "submissionIndex not increasing",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.submissions[1]!.submissionIndex = 0;
      },
      message: "submissionIndex"
    },
    {
      name: "stepIndex not increasing",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.submissions[1]!.request.stepIndex = 1;
      },
      message: "stepIndex"
    },
    {
      name: "createdAt goes backward",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.submissions[1]!.createdAt = "2026-07-02T23:59:00.000Z";
        input.submissions[1]!.request.createdAt = "2026-07-02T23:59:00.000Z";
      },
      message: "createdAt"
    },
    {
      name: "handoff source mismatch",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.handoffBundles[0]!.sourceResultId = "project-development-result-2";
      },
      message: "sourceResultId"
    },
    {
      name: "handoff evidence absent from next request",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.submissions[1]!.request.evidenceSummary = input.submissions[1]!.request.evidenceSummary.filter((entry) => entry.evidenceId !== "typecheck_command");
        syncPointers(input.submissions[1]!);
      },
      message: "request.evidenceSummary"
    },
    {
      name: "handoff evidence absent from next pointer",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.submissions[1]!.evidencePointers = input.submissions[1]!.evidencePointers.filter((entry) => entry.evidenceId !== "typecheck_command");
      },
      message: "evidencePointers"
    },
    {
      name: "handoff authority mismatch",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.submissions[1]!.request.evidenceSummary.find((entry) => entry.evidenceId === "typecheck_command")!.authority = "A1";
        syncPointers(input.submissions[1]!);
      },
      message: "authority"
    },
    {
      name: "handoff kind mismatch",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.submissions[1]!.request.evidenceSummary.find((entry) => entry.evidenceId === "typecheck_command")!.sourceKind = "runtime";
        syncPointers(input.submissions[1]!);
      },
      message: "kind"
    },
    {
      name: "continue_allowed followed by request",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.submissions.push(makeNextSubmission(
          input.submissions[0]!,
          "project-development-submission-4",
          "project-development-request-4",
          3,
          4,
          "2026-07-03T00:03:00.000Z",
          [
            "changed_files",
            "typecheck_command",
            "typecheck_exit_code",
            "test_command",
            "test_exit_code",
            "benchmark_command",
            "benchmark_exit_code"
          ],
          []
        ));
        input.handoffBundles.push({ ...clone(input.handoffBundles[1]!), bundleId: "project-development-handoff-3", sourceResultId: "project-development-result-3", sourcePacketId: "project-development-packet-3" });
      },
      message: "continue_allowed"
    },
    {
      name: "final repair_required",
      mutate: (input: ProjectDevelopmentFeedbackAdapterShellInput) => {
        input.submissions = input.submissions.slice(0, 2);
        input.handoffBundles = input.handoffBundles.slice(0, 1);
      },
      message: "repair_required"
    }
  ])("rejects $name", async ({ mutate, message }) => {
    const input = await baseInput();
    mutate(input);
    expect(() => runProjectDevelopmentFeedbackAdapterShell(input)).toThrow(message);
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = await baseInput();
    const result = runProjectDevelopmentFeedbackAdapterShell(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
      input.profile.profileId,
      ...["missing_typecheck_evidence", "missing_test_evidence", "missing_benchmark_evidence"],
      input.session.sessionId,
      input.session.runId,
      input.session.loopId,
      ...input.submissions.map((submission) => submission.submissionId),
      ...input.submissions.map((submission) => submission.request.requestId),
      ...input.handoffBundles.map((bundle) => bundle.bundleId),
      ...input.handoffBundles.flatMap((bundle) => bundle.items.map((item) => item.evidenceId)),
      ...result.stepResults.map((entry) => entry.resultId),
      ...result.stepResults.map((entry) => entry.packet.packetId),
      ...result.stepResults.flatMap((entry) => entry.packet.items.map((item) => item.id)),
      ...result.stepResults.flatMap((entry) => entry.packet.repairInstructions.map((repair) => repair.id)),
      ...result.handoffResults.flatMap((validation) => validation.satisfactions.map((satisfaction) => satisfaction.repairInstructionId))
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
