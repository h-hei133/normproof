import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  type HostFeedbackStepResult,
  validateHostFeedbackStepResult
} from "../../src/contracts/proof/project-development-feedback/adapter-boundary-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
  evaluateRepairEvidenceSatisfaction,
  parseEvidenceHandoffBundleText,
  validateEvidenceHandoffAgainstResult,
  validateEvidenceHandoffBundle,
  validateEvidenceHandoffItem,
  type EvidenceHandoffBundle,
  type EvidenceHandoffItem
} from "../../src/contracts/proof/project-development-feedback/evidence-handoff-contracts.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

const adapterFixtureDir = "test/fixtures/project-development-feedback/adapter-boundary";
const handoffFixtureDir = "test/fixtures/project-development-feedback/evidence-handoff";

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(resolve(path), "utf8")) as T;
}

async function readStepResult(): Promise<HostFeedbackStepResult> {
  return validateHostFeedbackStepResult(await readJson<HostFeedbackStepResult>(`${adapterFixtureDir}/valid-step-result.json`));
}

async function readBundle(name: string): Promise<EvidenceHandoffBundle> {
  return readJson<EvidenceHandoffBundle>(`${handoffFixtureDir}/${name}`);
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function rawContentSentinel(): string {
  return String.fromCodePoint(82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76);
}

describe("v0.52 - project development feedback evidence handoff contracts", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-evidence-handoff-contracts.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports evidence handoff version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION).toBe("0.52");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION).toBe(PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION);
    expect(centralContracts.validateEvidenceHandoffItem).toBe(validateEvidenceHandoffItem);
    expect(centralContracts.validateEvidenceHandoffBundle).toBe(validateEvidenceHandoffBundle);
    expect(centralContracts.evaluateRepairEvidenceSatisfaction).toBe(evaluateRepairEvidenceSatisfaction);
    expect(centralContracts.validateEvidenceHandoffAgainstResult).toBe(validateEvidenceHandoffAgainstResult);
    expect(centralContracts.parseEvidenceHandoffBundleText).toBe(parseEvidenceHandoffBundleText);
  });

  it("validates a compact handoff item, bundle, and parsed bundle text", async () => {
    const bundle = await readBundle("valid-handoff-bundle.json");
    expect(validateEvidenceHandoffItem(bundle.items[0])).toEqual(bundle.items[0]);
    expect(validateEvidenceHandoffBundle(bundle)).toEqual(bundle);
    expect(parseEvidenceHandoffBundleText(JSON.stringify(bundle))).toEqual(bundle);
  });

  it("evaluates a valid handoff against the v0.51 step result as fully satisfied", async () => {
    const result = await readStepResult();
    const bundle = await readBundle("valid-handoff-bundle.json");
    const validation = validateEvidenceHandoffAgainstResult(bundle, result);
    expect(validation.allRequiredEvidenceSatisfied).toBe(true);
    expect(validation.missingEvidenceIds).toEqual([]);
    expect(validation.providedEvidenceIds).toEqual([
      "typecheck_command",
      "typecheck_exit_code",
      "test_command",
      "test_exit_code",
      "benchmark_command",
      "benchmark_exit_code"
    ]);
  });

  it("evaluates a partial handoff with test and benchmark evidence still missing", async () => {
    const result = await readStepResult();
    const bundle = await readBundle("partial-handoff-bundle.json");
    const validation = validateEvidenceHandoffAgainstResult(bundle, result);
    expect(validation.allRequiredEvidenceSatisfied).toBe(false);
    expect(validation.providedEvidenceIds).toEqual(["typecheck_command", "typecheck_exit_code"]);
    expect(validation.missingEvidenceIds).toEqual([
      "test_command",
      "test_exit_code",
      "benchmark_command",
      "benchmark_exit_code"
    ]);
  });

  it("detects missing repair evidence for one repair instruction", async () => {
    const result = await readStepResult();
    const bundle = await readBundle("partial-handoff-bundle.json");
    const satisfaction = evaluateRepairEvidenceSatisfaction(result.packet.repairInstructions[1]!, bundle.items);
    expect(satisfaction).toEqual({
      repairInstructionId: "repair-missing-test-evidence",
      expectedEvidenceIds: ["test_command", "test_exit_code"],
      providedEvidenceIds: [],
      missingEvidenceIds: ["test_command", "test_exit_code"],
      satisfied: false
    });
  });

  it.each([
    {
      name: "unknown fields",
      mutate: (bundle: EvidenceHandoffBundle) => Object.assign(bundle, { extra: true }),
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "unknown field"
    },
    {
      name: "invalid version",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.handoffVersion = "0.51" as EvidenceHandoffBundle["handoffVersion"];
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "handoffVersion"
    },
    {
      name: "invalid createdAt",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.createdAt = "2026-07-04";
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "ISO timestamp"
    },
    {
      name: "invalid authority",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.items[0]!.authority = "S0" as EvidenceHandoffItem["authority"];
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "authority"
    },
    {
      name: "rawContentAllowed true",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.items[0]!.rawContentAllowed = true as EvidenceHandoffItem["rawContentAllowed"];
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "rawContentAllowed"
    },
    {
      name: "raw content sentinel",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.items[0]!.compactSummary = rawContentSentinel();
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "raw content sentinel"
    },
    {
      name: "duplicate item evidence ids",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.items[1]!.evidenceId = bundle.items[0]!.evidenceId;
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "duplicate"
    },
    {
      name: "sourceResultId mismatch",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.sourceResultId = "project-development-result-2";
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "sourceResultId"
    },
    {
      name: "sourcePacketId mismatch",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.sourcePacketId = "project-development-packet-2";
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "sourcePacketId"
    },
    {
      name: "runId mismatch",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.runId = "project-development-run-2";
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "runId"
    },
    {
      name: "loopId mismatch",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.loopId = "project-development-loop-2";
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "loopId"
    },
    {
      name: "sessionId mismatch",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.sessionId = "project-development-session-2";
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "sessionId"
    },
    {
      name: "unknown repairInstructionId",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.items[0]!.satisfiesRepairInstructionIds = ["repair-unknown"];
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "unknown repairInstructionId"
    },
    {
      name: "evidenceId not requested by referenced repair instruction",
      mutate: (bundle: EvidenceHandoffBundle) => {
        bundle.items[0]!.satisfiesRepairInstructionIds = ["repair-missing-test-evidence"];
      },
      validate: (bundle: EvidenceHandoffBundle, result: HostFeedbackStepResult) => validateEvidenceHandoffAgainstResult(bundle, result),
      message: "not requested"
    }
  ])("rejects $name", async ({ mutate, validate, message }) => {
    const result = await readStepResult();
    const bundle = clone(await readBundle("valid-handoff-bundle.json"));
    mutate(bundle);
    expect(() => validate(bundle, result)).toThrow(message);
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const result = await readStepResult();
    const bundle = await readBundle("valid-handoff-bundle.json");
    const validation = validateEvidenceHandoffAgainstResult(bundle, result);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
      bundle.bundleId,
      bundle.sessionId,
      bundle.sourceResultId,
      bundle.sourcePacketId,
      bundle.runId,
      bundle.loopId,
      ...bundle.items.map((item) => item.evidenceId),
      ...bundle.items.flatMap((item) => item.satisfiesRepairInstructionIds),
      ...validation.satisfactions.map((item) => item.repairInstructionId),
      ...result.packet.repairInstructions.map((repair) => repair.id),
      ...result.packet.items.map((item) => item.id)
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

  it("keeps direction docs on v0.52 evidence handoff", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.52：Evidence Handoff Contract");
    expect(direction).toContain("## v0.53：Adapter Shell Test Harness");
    expect(direction).toContain("## v0.54：Self-Development Dogfood Scenario");
    expect(direction).toContain("## v0.55：Active Integration Decision Gate");
  });
});
