import { describe, expect, it } from "vitest";
import { buildEvidenceRegistry } from "../../src/core/evidence-registry.js";
import type { RunInputs } from "../../src/legacy/truth-kernel.js";

function inputs(overrides: Partial<RunInputs> = {}): RunInputs {
  return {
    runId: "registry-run",
    taskText: "Fix a bug.",
    finalAnswer: "Changed src/fix.ts and ran npm test.",
    gitStatus: " M src/fix.ts\n",
    gitDiff: "diff --git a/src/fix.ts b/src/fix.ts\n",
    changedFilesText: "src/fix.ts\n",
    verificationCommand: "npm test\n",
    verificationOutput: "All tests passed\n",
    verificationExitCode: "0\n",
    verificationRunsJson: JSON.stringify({
      version: "0.8",
      runs: [
        {
          command: ["npm", "test"],
          commandText: "npm test",
          output: "All tests passed\n",
          exitCode: 0
        }
      ]
    }),
    runMetadataJson: "{\"runId\":\"registry-run\"}\n",
    taskManifestText: "{\"version\":\"0.5\"}\n",
    taskAllowsMutation: true,
    ...overrides
  };
}

describe("evidence registry", () => {
  it("records typed evidence items with presence, authority, producer, and safe parsed values", async () => {
    const registry = await buildEvidenceRegistry(inputs());

    expect(registry.version).toBe("0.8");
    expect(registry.summary.presentCount).toBeGreaterThan(0);
    expect(registry.items).toContainEqual(
      expect.objectContaining({
        id: "task_manifest",
        kind: "task_manifest",
        path: "task.json",
        authority: "A1",
        present: true,
        createdBy: "run-directory"
      })
    );
    expect(registry.items).toContainEqual(
      expect.objectContaining({
        id: "changed_files",
        kind: "changed_files",
        value: ["src/fix.ts"],
        present: true
      })
    );
    expect(registry.items).toContainEqual(
      expect.objectContaining({
        id: "verification_runs",
        kind: "verification_runs",
        present: true
      })
    );
    expect(registry.items).toContainEqual(
      expect.objectContaining({
        id: "verification_run_0",
        kind: "verification_run",
        present: true,
        value: expect.objectContaining({
          normalizedCommand: "npm test",
          exitCode: 0
        })
      })
    );
  });

  it("keeps missing known evidence kinds visible in the registry", async () => {
    const registry = await buildEvidenceRegistry(
      inputs({
        verificationCommand: undefined,
        verificationOutput: undefined,
        verificationExitCode: undefined,
        verificationRunsJson: undefined
      })
    );

    expect(registry.items).toContainEqual(
      expect.objectContaining({
        id: "verification_command",
        kind: "verification_command",
        present: false
      })
    );
    expect(registry.items).toContainEqual(
      expect.objectContaining({
        id: "verification_exit_code",
        kind: "verification_exit_code",
        present: false
      })
    );
  });
});
