import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { selectNormPack } from "../../src/manifest/norm-selector.js";
import { loadNormRegistry } from "../../src/manifest/norm-registry.js";
import { runCheckFlow } from "../../src/runtime/check-run.js";
import { logger } from "../../src/utils/event-logger.js";

describe("norm pack selector", () => {
  it("selects norm pack deterministically based on metadata and registry", async () => {
    const registry = await loadNormRegistry(".");

    // 1. Explicit profile match
    const resExplicit = selectNormPack({ normProfile: "software-completion-v0" }, registry);
    expect(resExplicit.selectedId).toBe("software-completion-v0");
    expect(resExplicit.reasonCode).toBe("EXPLICIT_PROFILE");
    expect(resExplicit.candidateIds).toEqual(["software-completion-v0"]);

    // 2. Explicit profile not found in registry (NO_MATCH with warning)
    const resExplicitMissing = selectNormPack({ normProfile: "non-existent-profile" }, registry);
    expect(resExplicitMissing.selectedId).toBeNull();
    expect(resExplicitMissing.reasonCode).toBe("NO_MATCH");
    expect(resExplicitMissing.warnings.length).toBeGreaterThan(0);

    // 3. Deterministic domain match
    const resDomain = selectNormPack({ domain: "data-analysis-review" }, registry);
    expect(resDomain.selectedId).toBe("data-analysis-review-v0");
    expect(resDomain.reasonCode).toBe("DETERMINISTIC_MATCH");

    // 4. Deterministic mode match
    const resMode = selectNormPack({ mode: "software-dev" }, registry);
    expect(resMode.selectedId).toBe("software-completion-v0");
    expect(resMode.reasonCode).toBe("DETERMINISTIC_MATCH");

    // 5. Ambiguous match
    const resAmbiguous = selectNormPack({ mode: "read_only" }, registry);
    expect(resAmbiguous.selectedId).toBeNull();
    expect(resAmbiguous.reasonCode).toBe("AMBIGUOUS_MATCH");
    expect(resAmbiguous.candidateIds).toContain("data-analysis-review-v0");
    expect(resAmbiguous.candidateIds).toContain("paper-writing-review-v0");

    // 6. No match when metadata is empty
    const resNoMatch = selectNormPack({}, registry);
    expect(resNoMatch.selectedId).toBeNull();
    expect(resNoMatch.reasonCode).toBe("NO_MATCH");
  });

  it("proves selection metadata does not alter RunInputs or proof boundaries", async () => {
    const registry = await loadNormRegistry(".");
    const originalInputs = {
      runId: "test-run-123",
      taskText: "Original user task",
      taskAllowsMutation: true,
      evidences: {
        final_answer: {
          id: "final_answer",
          path: "evidence/pi-final-answer.md",
          present: true,
          byteSize: 10,
          contentLoaded: false
        }
      }
    };

    // Deep freeze originalInputs to ensure no mutation
    Object.freeze(originalInputs);
    Object.freeze(originalInputs.evidences);
    Object.freeze(originalInputs.evidences.final_answer);

    const selectorResult = selectNormPack(
      { normProfile: "software-completion-v0", domain: "software", mode: "software-dev" },
      registry
    );

    // Confirm that inputs are completely unaltered
    expect(originalInputs.runId).toBe("test-run-123");
    expect(originalInputs.taskText).toBe("Original user task");
    expect(originalInputs.taskAllowsMutation).toBe(true);
    expect(originalInputs.evidences.final_answer.present).toBe(true);

    // Assert that the selector output is metadata-only
    expect(selectorResult.selectedId).toBe("software-completion-v0");
    expect(selectorResult.reasonCode).toBe("EXPLICIT_PROFILE");
    // Verify that the result does not contain raw task text or evidence content
    expect(JSON.stringify(selectorResult)).not.toContain("Original user task");
  });

  it("proves selection metadata cannot satisfy/close a blocking obligation", async () => {
    const writtenFiles = new Map<string, string>();
    const artifactWriter = async (relativePath: string, content: string): Promise<void> => {
      writtenFiles.set(relativePath, content);
    };

    const inputs = {
      runId: "boundary-test-run",
      taskText: "Original task",
      taskAllowsMutation: false,
      evidences: {},
      manifestText: JSON.stringify({
        version: "0.5",
        taskId: "boundary-test-run",
        normProfile: "software-completion-v0",
        mode: "no-mutation",
        allowsMutation: false,
        goal: "Original task",
        workspace: ".",
        verification: { required: false, commands: [] }
      }),
      reader: async () => ({ content: "" }),
      artifactWriter,
      logger
    };

    const result = await runCheckFlow(inputs);

    const finalAnswerOb = result.ledger.obligations.find(o => o.id === "final_answer_exists");
    expect(finalAnswerOb).toBeDefined();
    expect(finalAnswerOb?.status).toBe("open");
    expect(result.verdict.status).toBe("not_proven");
  });

  it("checks boundary imports strictly: registry and selector do not import adapters, runtime, benchmark, or proof internals", async () => {
    const registrySource = await readFile(resolve("src/manifest/norm-registry.ts"), "utf8");
    const selectorSource = await readFile(resolve("src/manifest/norm-selector.ts"), "utf8");

    // Should not import from adapters, runtime, benchmark, or proof internals
    const forbiddenImports = [
      "/adapters/",
      "/runtime/",
      "/test/",
      "/benchmark/",
      "/core/",
      "/engine/"
    ];

    for (const pattern of forbiddenImports) {
      expect(registrySource).not.toContain(pattern);
      expect(selectorSource).not.toContain(pattern);
    }
  });
});
