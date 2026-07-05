import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const THIS_TEST_PATH = "test/contracts/current-implementation-system-map.test.ts";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";

const REQUIRED_SECTIONS = [
  "Project Identity",
  "Proof Truth Surfaces",
  "Core Sidecar Proof Kernel",
  "Run Input And Sidecar Boundaries",
  "Evidence Authority Model",
  "Host Feedback Loop Implementation",
  "Project-development Feedback Profile",
  "Packet Builder",
  "Exchange Harness",
  "Loop Harness",
  "Adapter Boundary Contracts",
  "Evidence Handoff Contracts",
  "Adapter Shell Harness",
  "Self-development Dogfood Scenario",
  "Active Integration Decision And Design Chain",
  "Controlled Scaffold Chain",
  "Context Budget And Compact Delta Policy",
  "Norm Source Contracts",
  "Data-analysis Source Pack",
  "Software-development Source Pack",
  "Project-development Profile Source Alignment",
  "Alignment Link Audit",
  "Source-backed Dogfood Scenario V2",
  "Capability Map Status",
  "Tests And Benchmark Guards",
  "What Is Explicitly Not Implemented",
  "Safe Next-use Rules"
] as const;

const REQUIRED_LEVELS = [
  "proof-runtime",
  "contract-level",
  "metadata-only",
  "test-harness",
  "source-pack",
  "proposal-only",
  "documentation-lock",
  "not-implemented"
] as const;

const REQUIRED_IMPLEMENTED_SURFACES = [
  "RunInputs",
  "verdict.json",
  "ledger.json",
  "HostStepRequest",
  "GateFeedbackPacket",
  "ProjectDevelopmentFeedbackProfile",
  "ProjectDevelopmentFeedbackPacketBuilder",
  "ProjectDevelopmentFeedbackExchangeHarness",
  "ProjectDevelopmentFeedbackLoopHarness",
  "HostFeedbackSession",
  "HostFeedbackStepSubmission",
  "HostFeedbackStepResult",
  "HostFeedbackRetrySubmission",
  "EvidenceHandoffBundle",
  "ProjectDevelopmentFeedbackAdapterShell",
  "ProjectDevelopmentDogfoodScenario",
  "ProjectDevelopmentActiveIntegrationDecisionGate",
  "ProjectDevelopmentActiveIntegrationDesignProposal",
  "ProjectDevelopmentHostAdapterInvocationContract",
  "ProjectDevelopmentActiveIntegrationReplayHarness",
  "ProjectDevelopmentRuntimeSafetyReadinessGate",
  "ProjectDevelopmentControlledActiveIntegrationScaffold",
  "ControlledScaffoldIntake",
  "ControlledScaffoldRuntimeRun",
  "ControlledScaffoldResume",
  "ControlledScaffoldDryRunPacket",
  "ControlledScaffoldReviewSummary",
  "ProjectDevelopmentProfileSourceAlignmentProposal",
  "ProjectDevelopmentProfileSourceAlignmentAuditResult",
  "ProjectDevelopmentSourceBackedDogfoodScenarioV2"
] as const;

const NOT_IMPLEMENTED_AREAS = [
  "production active runtime loop",
  "real host resume protocol",
  "real command execution adapter",
  "real file scanning adapter",
  "real file reading adapter",
  "real diff validation adapter",
  "real Continuous Integration invocation",
  "runtime verifier for controlled scaffold",
  "feedback metadata as proof evidence",
  "controlled scaffold metadata as proof evidence",
  "source-pack metadata as proof evidence",
  "alignment metadata as proof evidence",
  "dogfood v2 metadata as proof evidence",
  "context budget metadata as proof evidence",
  "full database-development source pack",
  "full academic-research source pack",
  "full reverse-research source pack"
] as const;

const METADATA_PROOF_BOUNDARIES = [
  "source-pack metadata is not proof evidence",
  "alignment metadata is not proof evidence",
  "dogfood v2 metadata is not proof evidence",
  "context budget metadata is not proof evidence",
  "feedback metadata is not proof evidence",
  "controlled scaffold metadata is not proof evidence"
] as const;

const RESERVED_TERM_CODE_POINTS = [
  [115, 101, 114, 118, 101, 114],
  [100, 97, 101, 109, 111, 110],
  [100, 97, 116, 97, 32, 115, 116, 111, 114, 101, 32, 115, 101, 114, 118, 105, 99, 101],
  [117, 115, 101, 114, 32, 105, 110, 116, 101, 114, 102, 97, 99, 101],
  [110, 101, 116, 119, 111, 114, 107, 32, 115, 101, 114, 118, 105, 99, 101],
  [104, 101, 97, 118, 121, 32, 100, 101, 112, 101, 110, 100, 101, 110, 99, 121]
].map((codePoints) => String.fromCodePoint(...codePoints));

const FORBIDDEN_TEST_SETUP_PATTERNS = [
  ["test", "benchmark", "generated"].join("/"),
  ["benchmark", "runners"].join("/"),
  ["runSoftware", "SidecarBenchmark"].join(""),
  ["runCross", "DomainBenchmark"].join("")
] as const;

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

describe("current implementation system map", () => {
  it("documents every required current-state section", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    for (const section of REQUIRED_SECTIONS) {
      expect(map).toContain(`## ${section}`);
    }
  });

  it("names the main implemented surfaces and boundary levels", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    for (const level of REQUIRED_LEVELS) {
      expect(map).toContain(level);
    }
    for (const surface of REQUIRED_IMPLEMENTED_SURFACES) {
      expect(map).toContain(surface);
    }
  });

  it("locks proof truth and metadata-only boundaries", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    expect(map).toContain("host claim is not proof");
    expect(map).toContain("blocking obligations cannot be satisfied by host final answer alone");
    expect(map).toContain("RunInputs remains frozen to runId, taskText, taskAllowsMutation, and evidences");

    for (const boundary of METADATA_PROOF_BOUNDARIES) {
      expect(map).toContain(boundary);
    }
  });

  it("names explicitly not implemented areas", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    for (const area of NOT_IMPLEMENTED_AREAS) {
      expect(map).toContain(area);
    }
  });

  it("keeps benchmark totals stable without hidden benchmark setup", async () => {
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);
    const testSource = await readFile(THIS_TEST_PATH, "utf8");

    expect(softwareSummary).toMatchObject({ totalCaseCount: 6, provenCount: 2, notProvenCount: 3, failedCount: 1 });
    expect(crossDomainSummary).toMatchObject({ totalCaseCount: 23, provenCount: 4, notProvenCount: 18, failedCount: 1 });

    for (const pattern of FORBIDDEN_TEST_SETUP_PATTERNS) {
      expect(testSource).not.toContain(pattern);
    }
  });

  it("keeps the new document free of reserved terms", async () => {
    const map = await readFile(SYSTEM_MAP_PATH, "utf8");

    for (const term of RESERVED_TERM_CODE_POINTS) {
      expect(map.includes(term), `${SYSTEM_MAP_PATH} must not contain a reserved term`).toBe(false);
    }
  });
});
