import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildContextBundleFromSidecarResult,
  validateContextBundleOutput
} from "../../src/runtime/context-bundle.js";
import { runSidecarCheck } from "../../src/runtime/sidecar-check-run.js";
import { EventLogger } from "../../src/utils/event-logger.js";
import type { EvidenceContentReader } from "../../src/contracts/types.js";
import { SIDECAR_ARTIFACT_PATHS } from "../../src/contracts/sidecar-contracts.js";
import {
  softwareBenchmarkCases,
  type SoftwareBenchmarkCase
} from "../benchmark/software-sidecar-runner.js";

class SilentTestLogger extends EventLogger {
  override log(): void {}
}

async function runCase(benchmarkCase: SoftwareBenchmarkCase, bundleMode: "blocking-only" | "full-cards" = "blocking-only") {
  const reader: EvidenceContentReader = async (evidence) => {
    if (!evidence.present) {
      return { content: null, error: evidence.error ?? "missing" };
    }
    try {
      return { content: await readFile(join(benchmarkCase.caseDir, evidence.path), "utf8") };
    } catch (error) {
      return { content: null, error: error instanceof Error ? error.message : String(error) };
    }
  };

  const sidecar = await runSidecarCheck(benchmarkCase.input, {
    reader,
    artifactWriter: async () => {},
    logger: new SilentTestLogger()
  });

  return buildContextBundleFromSidecarResult({
    sidecar,
    sidecarInput: benchmarkCase.input,
    bundleMode
  });
}

async function rawEvidenceContents(benchmarkCase: SoftwareBenchmarkCase): Promise<string[]> {
  const contents: string[] = [];
  for (const evidence of Object.values(benchmarkCase.input.evidences)) {
    if (!evidence.present) continue;
    contents.push(await readFile(join(benchmarkCase.caseDir, evidence.path), "utf8"));
  }
  return contents;
}

function validBundle() {
  return {
    contract: {
      name: "normproof.context-bundle",
      version: "0.21.1"
    },
    runId: "strict-bundle",
    taskSummary: "Fix the failing test.",
    terminalVerdictStatus: "not_proven",
    mode: "controlled_mutation",
    bundleMode: "blocking-only",
    terminalBlockingGapCount: 1,
    diagnosticGapCount: 1,
    openObligationCards: [
      {
        obligationId: "verification_passed",
        status: "missing",
        severity: "blocking",
        closureId: "verification",
        requiredEvidence: ["verification_output"],
        reason: "Verification proof is missing."
      }
    ],
    failedObligationCards: [],
    proofGapCards: [
      {
        obligationId: "verification_passed",
        kind: "missing_verification_output",
        severityClass: "terminal-blocking",
        terminalBlocking: true,
        requiredEvidence: "verification_output",
        nextEvidenceText: "Provide passing verification output."
      }
    ],
    evidenceCards: [
      {
        evidenceId: "verification_output",
        path: "evidence/verification-output.txt",
        present: false,
        declaredContentBytes: 0,
        pointerMetadataBytes: 112,
        authority: "A0",
        error: "Evidence file is missing.",
        summary: "Pointer metadata only.",
        closesOrSupportsIds: ["verification_passed"]
      }
    ],
    nextActionRequest: {
      kind: "provide-evidence",
      message: "Provide deterministic evidence for: verification_output.",
      requestedEvidence: ["verification_output"]
    },
    omittedContextNotes: [
      {
        group: "full-ledger",
        reason: "The bundle includes compact cards instead of the full ledger artifact.",
        sourceArtifactPath: "ledger.json"
      }
    ],
    costTelemetrySummary: {
      taskTextBytes: 21,
      evidencePointerCount: 1,
      evidencePointerMetadataBytes: 112,
      declaredEvidenceContentBytes: 0,
      fullContextEstimatedBytes: 400,
      minimalContextEstimatedBytes: 120,
      omittedEstimatedBytes: 280,
      proofGapCount: 2
    },
    sourceArtifactPaths: {
      ...SIDECAR_ARTIFACT_PATHS,
      contextBundle: "context-bundle.json"
    }
  };
}

describe("context bundle", () => {
  it("validates a compact context bundle generated from sidecar artifacts", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "read-only-sufficient-evidence");
    expect(benchmarkCase).toBeDefined();

    const bundle = await runCase(benchmarkCase!);
    const validated = validateContextBundleOutput(bundle);

    expect(validated.contract).toEqual({
      name: "normproof.context-bundle",
      version: "0.21.1"
    });
    expect(validated.runId).toBe("read-only-sufficient-evidence");
    expect(validated.bundleMode).toBe("blocking-only");
    expect(validated.terminalVerdictStatus).toBe("proven");
    expect(validated.normProfileId).toBe("software-completion-v0");
    expect(validated.mode).toBe("read_only");
    expect(validated.terminalBlockingGapCount).toBe(0);
    expect(validated.diagnosticGapCount).toBeGreaterThan(0);
    expect(validated.proofGapCards).toHaveLength(0);
    expect(validated.nextActionRequest.kind).toBe("none");
    expect(validated.nextActionRequest.message).toContain("no blocking proof repair is required");
    expect(validated.sourceArtifactPaths.ledger).toBe("ledger.json");
    expect(validated.sourceArtifactPaths.contextBundle).toBe("context-bundle.json");
    expect(validated.costTelemetrySummary.fullContextEstimatedBytes).toBeGreaterThan(0);
  });

  it("keeps full card mode available for existing context bundle consumers", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "read-only-sufficient-evidence");
    expect(benchmarkCase).toBeDefined();

    const blockingOnly = await runCase(benchmarkCase!);
    const fullCards = await runCase(benchmarkCase!, "full-cards");

    expect(blockingOnly.bundleMode).toBe("blocking-only");
    expect(fullCards.bundleMode).toBe("full-cards");
    expect(blockingOnly.diagnosticGapCount).toBeGreaterThan(0);
    expect(blockingOnly.proofGapCards).toHaveLength(0);
    expect(fullCards.proofGapCards.some((gap) => !gap.terminalBlocking)).toBe(true);
    expect(fullCards.evidenceCards.length).toBeGreaterThanOrEqual(blockingOnly.evidenceCards.length);
  });

  it("does not include raw evidence content or omitted large artifacts", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "controlled-mutation-valid-verification");
    expect(benchmarkCase).toBeDefined();

    const bundle = await runCase(benchmarkCase!);
    const serialized = JSON.stringify(bundle);

    for (const rawContent of (await rawEvidenceContents(benchmarkCase!)).filter((content) => content.trim().length > 5)) {
      expect(serialized).not.toContain(rawContent.trim());
    }
    expect(serialized).not.toContain("tests passed");
    expect(serialized).not.toContain("Changed src/add.ts and ran npm test.");
    expect(bundle.omittedContextNotes.map((note) => note.group)).toEqual(
      expect.arrayContaining([
        "full-ledger",
        "full-report",
        "full-trace",
        "full-diff",
        "full-verification-output",
        "full-norm-profile",
        "full-host-final-answer"
      ])
    );
  });

  it("generates a valid metadata-only bundle for every benchmark case", async () => {
    for (const benchmarkCase of softwareBenchmarkCases) {
      const bundle = validateContextBundleOutput(await runCase(benchmarkCase));
      const serialized = JSON.stringify(bundle);

      expect(bundle.runId).toBe(benchmarkCase.id);
      if (bundle.terminalBlockingGapCount > 0) {
        expect(bundle.evidenceCards.length).toBeGreaterThan(0);
      }
      expect(bundle.omittedContextNotes.length).toBeGreaterThan(0);
      for (const rawContent of (await rawEvidenceContents(benchmarkCase)).filter((content) => {
        const trimmed = content.trim();
        return trimmed.length > 5 && !benchmarkCase.input.taskText.includes(trimmed);
      })) {
        expect(serialized).not.toContain(rawContent.trim());
      }
    }
  });

  it("keeps host final answer as non-proof and requests specific missing evidence", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "host-claim-only-final-answer");
    expect(benchmarkCase).toBeDefined();

    const bundle = await runCase(benchmarkCase!);

    expect(bundle.terminalVerdictStatus).toBe("not_proven");
    expect(bundle.terminalBlockingGapCount).toBeGreaterThan(0);
    expect(bundle.nextActionRequest.kind).toBe("provide-evidence");
    expect(bundle.nextActionRequest.message).not.toContain("host claim");
    expect(bundle.nextActionRequest.requestedEvidence).toEqual(
      expect.arrayContaining(["changed_files", "verification_command", "verification_exit_code"])
    );
  });

  it("produces a verification-focused next action for failed verification", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "controlled-mutation-failed-verification");
    expect(benchmarkCase).toBeDefined();

    const bundle = await runCase(benchmarkCase!);

    expect(bundle.terminalVerdictStatus).toBe("failed");
    expect(bundle.terminalBlockingGapCount).toBeGreaterThan(0);
    expect(bundle.nextActionRequest.kind).toBe("rerun-verification");
    expect(bundle.nextActionRequest.message).toContain("verification");
    expect(bundle.proofGapCards.some((gap) => gap.kind === "verification_failed" && gap.terminalBlocking)).toBe(true);
  });

  it("rejects unknown fields throughout the context bundle contract", () => {
    const cases = [
      { label: "top level", mutate: (bundle: ReturnType<typeof validBundle>) => ({ ...bundle, extra: true }) },
      {
        label: "obligation card",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          openObligationCards: [{ ...bundle.openObligationCards[0], extra: true }]
        })
      },
      {
        label: "proof gap card",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          proofGapCards: [{ ...bundle.proofGapCards[0], extra: true }]
        })
      },
      {
        label: "evidence card",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          evidenceCards: [{ ...bundle.evidenceCards[0], extra: true }]
        })
      },
      {
        label: "next action request",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          nextActionRequest: { ...bundle.nextActionRequest, extra: true }
        })
      },
      {
        label: "omitted context note",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          omittedContextNotes: [{ ...bundle.omittedContextNotes[0], extra: true }]
        })
      },
      {
        label: "telemetry summary",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          costTelemetrySummary: { ...bundle.costTelemetrySummary, extra: true }
        })
      }
    ];

    for (const entry of cases) {
      expect(() => validateContextBundleOutput(entry.mutate(validBundle())), entry.label).toThrow("unknown field");
    }
  });

  it("rejects raw content carrier fields anywhere in context bundle validation", () => {
    const carrierFields = ["content", "text", "output", "command", "finalAnswer", "raw", "body", "value"];

    expect(() => validateContextBundleOutput({ ...validBundle(), raw: "raw bundle body" })).toThrow(
      "raw content carrier field"
    );

    for (const field of carrierFields) {
      const bundle = validBundle();
      bundle.evidenceCards = [{ ...bundle.evidenceCards[0], [field]: "raw evidence body" }];
      expect(() => validateContextBundleOutput(bundle), field).toThrow("raw content carrier field");
    }
  });

  it("sanitizes and caps compact text fields during validation", () => {
    const bundle = validBundle();
    const rawText =
      "Final answer: Changed a secret file.\nverification output: stack trace secret\n" +
      "diff --git a/src/private.ts b/src/private.ts\nnpm run private-check " +
      "x".repeat(600);
    bundle.taskSummary = rawText;
    bundle.openObligationCards[0].reason = rawText;
    bundle.proofGapCards[0].nextEvidenceText = rawText;
    bundle.evidenceCards[0].error = rawText;
    bundle.evidenceCards[0].summary = rawText;
    bundle.nextActionRequest.message = rawText;
    bundle.omittedContextNotes[0].reason = rawText;

    const validated = validateContextBundleOutput(bundle);
    const compactTexts = [
      validated.taskSummary,
      validated.openObligationCards[0].reason,
      validated.proofGapCards[0].nextEvidenceText,
      validated.evidenceCards[0].error,
      validated.evidenceCards[0].summary,
      validated.nextActionRequest.message,
      validated.omittedContextNotes[0].reason
    ].filter((value): value is string => typeof value === "string");

    for (const compactText of compactTexts) {
      expect(compactText.length).toBeLessThanOrEqual(220);
      expect(compactText).not.toMatch(/\s{2,}|\n/);
      expect(compactText).not.toContain("Changed a secret file");
      expect(compactText).not.toContain("stack trace secret");
      expect(compactText).not.toContain("diff --git");
      expect(compactText).not.toContain("npm run private-check");
    }
  });
});
