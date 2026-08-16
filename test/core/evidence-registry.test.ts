import type { RunInputs, EvidencePointer, EvidenceContentReader } from "../../src/contracts/base/types.js";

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

function inputs(overrides: Partial<Record<string, unknown>> = {}): RunInputs {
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
  });

  it("keeps missing known evidence kinds visible in the registry", async () => {
    const registry = await buildEvidenceRegistry(
      inputs({
        verificationCommand: undefined,
        verificationOutput: undefined,
        verificationExitCode: undefined,
        verificationRunsJson: undefined
      }),
      { knownKinds: ["verification_command", "verification_output", "verification_exit_code"] }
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

  it("gracefully handles missing evidence content in lazy reader", async () => {
    const registry = await buildEvidenceRegistry(
      inputs({
        verificationCommand: "npm test\n"
      })
    );

    const cmdItem = registry.items.find((item) => item.id === "verification_command");
    expect(cmdItem).toBeDefined();
    expect(cmdItem!.present).toBe(true);
    // Registry is metadata-only: value field no longer exists
    expect(cmdItem! as Record<string, unknown>).not.toHaveProperty("value");
  });

  it("registers evidence as present from metadata without requiring content loading", async () => {
    const registry = await buildEvidenceRegistry(
      inputs({
        finalAnswer: "test answer\n",
        gitStatus: "clean\n"
      })
    );

    const finalAnswerItem = registry.items.find((item) => item.id === "host_final_answer");
    expect(finalAnswerItem).toBeDefined();
    expect(finalAnswerItem!.present).toBe(true);
    // Metadata-only scan: reader is never called during registry build
  });

  it("registers no placeholder for an evidence kind nothing declared", async () => {
    const emptyInputs = inputs({
      finalAnswer: undefined,
      gitStatus: undefined,
      gitDiff: undefined,
      gitStatusBeforePorcelain: undefined,
      gitStatusAfterPorcelain: undefined,
      gitDiffBefore: undefined,
      gitDiffAfter: undefined,
      changedFilesText: undefined,
      verificationCommand: undefined,
      verificationOutput: undefined,
      verificationExitCode: undefined,
      verificationRunsJson: undefined,
      packageScriptsJson: undefined,
      dataAnalysisAssertionsJson: undefined,
      claimMapJson: undefined,
      taskManifestText: undefined,
      runMetadataJson: undefined
    });
    const registry = await buildEvidenceRegistry(
      emptyInputs
    );

    // A placeholder appears only for a kind that compiledObligations or knownKinds declared, so an
    // undeclared run registers just task, task_manifest and run_metadata.
    expect(registry.items.length).toBe(3);
    expect(registry.items.some(item => item.summary.includes("Missing"))).toBe(false);
  });

  it("does not depend on domain specific keys for placeholder generation", async () => {
    const customKnown = ["arbitrary_domain_evidence_key_123", "custom_verify_key"];
    const registry = await buildEvidenceRegistry(
      inputs({}),
      { knownKinds: customKnown }
    );

    expect(registry.items).toContainEqual(
      expect.objectContaining({
        id: "arbitrary_domain_evidence_key_123",
        present: false,
        summary: "Missing arbitrary_domain_evidence_key_123 evidence."
      })
    );
    expect(registry.items).toContainEqual(
      expect.objectContaining({
        id: "custom_verify_key",
        present: false,
        summary: "Missing custom_verify_key evidence."
      })
    );
  });

  it("evaluates final_answer_exists as missing when the final answer file is empty or blank", async () => {
    const { evaluateCompiledRun, compileNormProfile } = await import("../../src/engine/proof/norm-engine.js");
    const { loadNormProfile } = await import("../../src/manifest/norm-profile.js");
    const { parseTaskManifest } = await import("../../src/manifest/task-manifest.js");

    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    // A file of length zero.
    const emptyInputs = inputs({ finalAnswer: "" });
    emptyInputs.evidences!["host_final_answer"].byteSize = 0;
    const emptyVerdict = (
      await evaluateCompiledRun(emptyInputs, compiled, manifest, async () => ({ content: "" }))
    ).verdict;
    expect(emptyVerdict.obligations.find((o) => o.id === "final_answer_exists")?.status).toBe("missing");

    // A file with bytes in it, all of them whitespace. Present on disk is not the same as answered.
    const blankInputs = inputs({ finalAnswer: "   \n\n  " });
    blankInputs.evidences!["host_final_answer"].byteSize = 10;
    const blankVerdict = (
      await evaluateCompiledRun(blankInputs, compiled, manifest, async () => ({ content: "   \n\n  " }))
    ).verdict;
    expect(blankVerdict.obligations.find((o) => o.id === "final_answer_exists")?.status).toBe("missing");
  });

  it("enforces path containment inside reader for check-run fsEvidenceReader", async () => {
    const { fsEvidenceReader } = await import("../../src/adapters/pi-shadow/check/check-run.js");
    const reader = fsEvidenceReader("/tmp/run");

    // 1. Normal allowed read (inside directory) -> should NOT get Access Denied (should get file not found ENOENT or read error)
    const resNormal = await reader({
      id: "test",
      path: "evidence/file.txt",
      present: true,
      byteSize: 0,
      contentLoaded: false
    });
    expect(resNormal.error).toBeDefined();
    expect(resNormal.error).not.toContain("Access denied");

    // 2. Upward traversal -> Access Denied
    const resUpward = await reader({
      id: "test",
      path: "../outside.txt",
      present: true,
      byteSize: 0,
      contentLoaded: false
    });
    expect(resUpward.content).toBeNull();
    expect(resUpward.error).toContain("Access denied");

    // 3. Sibling directory escape -> Access Denied
    const resSibling = await reader({
      id: "test",
      path: "../sibling/outside.txt",
      present: true,
      byteSize: 0,
      contentLoaded: false
    });
    expect(resSibling.content).toBeNull();
    expect(resSibling.error).toContain("Access denied");

    // 4. Absolute path escape -> Access Denied
    const resAbsolute = await reader({
      id: "test",
      path: "/etc/passwd",
      present: true,
      byteSize: 0,
      contentLoaded: false
    });
    expect(resAbsolute.content).toBeNull();
    expect(resAbsolute.error).toContain("Access denied");
  });

  it("ensures oversized evidence results in oversized_file proof gap", async () => {
    const { evaluateCompiledRun } = await import("../../src/engine/proof/norm-engine.js");
    const { compileNormProfile } = await import("../../src/engine/proof/norm-engine.js");
    const { loadNormProfile } = await import("../../src/manifest/norm-profile.js");
    const { parseTaskManifest } = await import("../../src/manifest/task-manifest.js");

    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    // Set host_final_answer byteSize > 10MB
    const testInputs = inputs({});
    testInputs.evidences!["host_final_answer"] = {
      id: "host_final_answer",
      path: "evidence/pi-final-answer.md",
      present: true,
      byteSize: 11 * 1024 * 1024, // 11MB
      contentLoaded: false
    };

    const result = await evaluateCompiledRun(testInputs, compiled, manifest, async () => ({ content: "some text" }));

    const finalAnswerOb = result.verdict.obligations.find(o => o.id === "final_answer_exists");
    expect(finalAnswerOb?.status).toBe("missing");
    expect(finalAnswerOb?.reason).toContain("oversized");
  });

  it("ensures unreadable evidence results in unreadable_file proof gap", async () => {
    const { evaluateCompiledRun } = await import("../../src/engine/proof/norm-engine.js");
    const { compileNormProfile } = await import("../../src/engine/proof/norm-engine.js");
    const { loadNormProfile } = await import("../../src/manifest/norm-profile.js");
    const { parseTaskManifest } = await import("../../src/manifest/task-manifest.js");

    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    const testInputs = inputs({});
    testInputs.evidences!["host_final_answer"] = {
      id: "host_final_answer",
      path: "evidence/pi-final-answer.md",
      present: true,
      byteSize: 100,
      contentLoaded: false
    };

    // Reader returns a read error
    const reader: EvidenceContentReader = async () => ({ content: null, error: "Disk read error occurred" });
    const result = await evaluateCompiledRun(testInputs, compiled, manifest, reader);

    const finalAnswerOb = result.verdict.obligations.find(o => o.id === "final_answer_exists");
    expect(finalAnswerOb?.status).toBe("missing");
    expect(finalAnswerOb?.reason).toContain("Disk read error occurred");
  });

  it("detects evidence key and pointer id mismatch and reports error", async () => {
    const testInputs = inputs({});
    testInputs.evidences!["mismatched_key"] = {
      id: "different_id",
      path: "evidence/pi-final-answer.md",
      present: true,
      byteSize: 100,
      contentLoaded: false
    };

    const registry = await buildEvidenceRegistry(testInputs);
    const mismatchedItem = registry.items.find(item => item.id === "mismatched_key");
    expect(mismatchedItem).toBeDefined();
    expect(mismatchedItem!.present).toBe(false);
    expect(mismatchedItem!.error).toBe("contract_error");
    expect(mismatchedItem!.summary).toContain("do not agree after normalization");
  });
});
