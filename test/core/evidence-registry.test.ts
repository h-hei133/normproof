import type { RunInputs, EvidencePointer, EvidenceContentReader } from "../../src/contracts/types.js";

const mockDatabase = new Map<string, Record<string, any>>();

const dummyReader: EvidenceContentReader = async (pointer) => {
  let matchedFlat: Record<string, any> | undefined;
  for (const [runId, flat] of mockDatabase.entries()) {
    if (pointer.path.includes(runId)) {
      matchedFlat = flat;
      break;
    }
  }
  if (!matchedFlat) {
    const nextVal = mockDatabase.values().next().value;
    if (nextVal) {
      matchedFlat = nextVal;
    }
  }
  if (!matchedFlat) {
    return { content: null };
  }
  let key = pointer.id;
  if (key === "host_final_answer" || key === "final_answer") {
    key = "finalAnswer";
  } else if (key === "git_status") {
    key = "gitStatus";
  } else if (key === "git_diff") {
    key = "gitDiff";
  } else if (key === "git_status_before") {
    key = "gitStatusBeforePorcelain";
  } else if (key === "git_status_after") {
    key = "gitStatusAfterPorcelain";
  } else if (key === "git_diff_before") {
    key = "gitDiffBefore";
  } else if (key === "git_diff_after") {
    key = "gitDiffAfter";
  } else if (key === "changed_files") {
    key = "changedFilesText";
  } else if (key === "verification_command") {
    key = "verificationCommand";
  } else if (key === "verification_output") {
    key = "verificationOutput";
  } else if (key === "verification_exit_code") {
    key = "verificationExitCode";
  } else if (key === "verification_runs") {
    key = "verificationRunsJson";
  } else if (key === "package_scripts") {
    key = "packageScriptsJson";
  } else if (key === "data_analysis_assertions") {
    key = "dataAnalysisAssertionsJson";
  } else if (key === "claim_map") {
    key = "claimMapJson";
  } else if (key === "task_manifest") {
    key = "taskManifestText";
  } else if (key === "run_metadata") {
    key = "runMetadataJson";
  }
  const content = matchedFlat[key];
  return { content: typeof content === "string" ? content : null };
};

function mockInputs(flat: Record<string, any>): RunInputs {
  const runId = typeof flat.runId === "string" ? flat.runId : "mock-run";
  mockDatabase.set(runId, flat);

  const evidences: Record<string, EvidencePointer> = {};
  const add = (key: string, content: unknown, extension: string) => {
    if (typeof content === "string") {
      evidences[key] = {
        id: key,
        path: `evidence/${runId}/${key.replace(/_/g, "-")}.${extension}`,
        present: true,
        byteSize: Buffer.byteLength(content, "utf8"),
        contentLoaded: false
      };
    }
  };
  add("host_final_answer", flat.finalAnswer, "md");
  add("git_status", flat.gitStatus, "txt");
  add("git_diff", flat.gitDiff, "patch");
  add("git_status_before", flat.gitStatusBeforePorcelain, "porcelain");
  add("git_status_after", flat.gitStatusAfterPorcelain, "porcelain");
  add("git_diff_before", flat.gitDiffBefore, "patch");
  add("git_diff_after", flat.gitDiffAfter, "patch");
  add("changed_files", flat.changedFilesText, "txt");
  add("verification_command", flat.verificationCommand, "txt");
  add("verification_output", flat.verificationOutput, "txt");
  add("verification_exit_code", flat.verificationExitCode, "txt");
  add("verification_runs", flat.verificationRunsJson, "json");
  add("package_scripts", flat.packageScriptsJson, "json");
  add("data_analysis_assertions", flat.dataAnalysisAssertionsJson, "json");
  add("claim_map", flat.claimMapJson, "json");
  add("task_manifest", flat.taskManifestText, "json");
  add("run_metadata", flat.runMetadataJson, "json");

  return {
    runId,
    taskText: typeof flat.taskText === "string" ? flat.taskText : "mock task",
    taskAllowsMutation: typeof flat.taskAllowsMutation === "boolean" ? flat.taskAllowsMutation : undefined,
    evidences
  };
}

import { describe, expect, it } from "vitest";
import { buildEvidenceRegistry } from "../../src/core/evidence-registry.js";
;

function inputs(overrides: Partial<Record<string, any>> = {}): RunInputs {
  const raw = {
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
  return mockInputs(raw);
}

describe("evidence registry", () => {
  it("records typed evidence items with presence, authority, producer, and safe parsed values", async () => {
    const registry = await buildEvidenceRegistry(inputs(), dummyReader);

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
    , dummyReader);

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

  it("gracefully handles missing evidence content in lazy reader", async () => {
    const reader: EvidenceContentReader = async () => ({ content: null });
    const registry = await buildEvidenceRegistry(
      inputs({
        verificationCommand: "npm test\n"
      }), reader
    );

    const cmdItem = registry.items.find((item) => item.id === "verification_command");
    expect(cmdItem).toBeDefined();
    expect(cmdItem!.present).toBe(true);
    // Value is empty string when reader returns null but evidence is present
    expect(cmdItem!.value).toBe("");
  });

  it("registers evidence as present from metadata without requiring content loading", async () => {
    let readCallCount = 0;
    const reader: EvidenceContentReader = async (_pointer) => {
      readCallCount++;
      return { content: "test answer\n" };
    };

    const registry = await buildEvidenceRegistry(
      inputs({
        finalAnswer: "test answer\n",
        gitStatus: "clean\n"
      }), reader
    );

    // Evidence should be registered as present from metadata alone
    const finalAnswerItem = registry.items.find((item) => item.id === "host_final_answer");
    expect(finalAnswerItem).toBeDefined();
    expect(finalAnswerItem!.present).toBe(true);
  });

  it("creates placeholders with missing summary for absent known evidence kinds", async () => {
    const registry = await buildEvidenceRegistry(
      inputs({}), dummyReader
    );

    expect(registry.summary.missingCount).toBeGreaterThan(0);
    const missingEvidenceItems = registry.items.filter(
      (item) => !item.present && item.summary.includes("Missing")
    );
    expect(missingEvidenceItems.length).toBeGreaterThan(0);
  });
});
