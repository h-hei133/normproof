import { describe, expect, it } from "vitest";
import {
  buildContextBundleFromSidecarResult,
  validateContextBundleOutput
} from "../../src/runtime/context-bundle.js";
import { runSidecarCheck } from "../../src/runtime/sidecar-check-run.js";
import { EventLogger } from "../../src/utils/event-logger.js";
import type { EvidenceContentReader } from "../../src/contracts/types.js";
import {
  softwareBenchmarkCases,
  type SoftwareBenchmarkCase
} from "../benchmark/software-sidecar-runner.js";

class SilentTestLogger extends EventLogger {
  override log(): void {}
}

async function runCase(benchmarkCase: SoftwareBenchmarkCase) {
  const reader: EvidenceContentReader = async (evidence) => {
    if (!evidence.present) {
      return { content: null, error: evidence.error ?? "missing" };
    }
    if (Object.hasOwn(benchmarkCase.contentByEvidenceId, evidence.id)) {
      return { content: benchmarkCase.contentByEvidenceId[evidence.id] };
    }
    return { content: null, error: "not supplied" };
  };

  const sidecar = await runSidecarCheck(benchmarkCase.input, {
    reader,
    artifactWriter: async () => {},
    logger: new SilentTestLogger()
  });

  return buildContextBundleFromSidecarResult({
    sidecar,
    sidecarInput: benchmarkCase.input
  });
}

describe("context bundle", () => {
  it("validates a compact context bundle generated from sidecar artifacts", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "read-only-sufficient-evidence");
    expect(benchmarkCase).toBeDefined();

    const bundle = await runCase(benchmarkCase!);
    const validated = validateContextBundleOutput(bundle);

    expect(validated.contract).toEqual({
      name: "normproof.context-bundle",
      version: "0.21"
    });
    expect(validated.runId).toBe("read-only-sufficient-evidence");
    expect(validated.terminalVerdictStatus).toBe("proven");
    expect(validated.normProfileId).toBe("software-completion-v0");
    expect(validated.mode).toBe("read_only");
    expect(validated.terminalBlockingGapCount).toBe(0);
    expect(validated.diagnosticGapCount).toBeGreaterThan(0);
    expect(validated.nextActionRequest.kind).toBe("none");
    expect(validated.nextActionRequest.message).toContain("no blocking proof repair is required");
    expect(validated.sourceArtifactPaths.ledger).toBe("ledger.json");
    expect(validated.costTelemetrySummary.fullContextEstimatedBytes).toBeGreaterThan(0);
  });

  it("does not include raw evidence content or omitted large artifacts", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "controlled-mutation-valid-verification");
    expect(benchmarkCase).toBeDefined();

    const bundle = await runCase(benchmarkCase!);
    const serialized = JSON.stringify(bundle);

    for (const rawContent of Object.values(benchmarkCase!.contentByEvidenceId).filter((content) => content.trim().length > 5)) {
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
      expect(bundle.evidenceCards.length).toBeGreaterThan(0);
      expect(bundle.omittedContextNotes.length).toBeGreaterThan(0);
      for (const rawContent of Object.values(benchmarkCase.contentByEvidenceId).filter((content) => {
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
});
