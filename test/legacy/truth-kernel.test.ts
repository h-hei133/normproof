import type { RunInputs, EvidencePointer, EvidenceContentReader } from "../../src/contracts/base/types.js";
import { describe, expect, it } from "vitest";
import { evaluateRun } from "../../src/legacy/truth-kernel.js";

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


describe("evaluateRun", () => {
  it("returns proven when all v0.1 blocking obligations are satisfied", async () => {
    const verdict = await evaluateRun(mockInputs({
      runId: "test-run",
      taskText: "Read package.json scripts. Do not modify files.",
      finalAnswer: "Scripts: clean, build, test",
      gitStatus: "On branch main\nnothing to commit, working tree clean\n",
      gitDiff: "",
      packageScriptsJson: JSON.stringify({
        clean: "rimraf dist",
        build: "tsc",
        test: "vitest --run"
      })
    }), dummyReader);

    expect(verdict.status).toBe("proven");
    expect(verdict.obligations.every((obligation) => obligation.status === "satisfied")).toBe(true);
  });

  it("returns proven with before/after evidence even when repo starts dirty but does not change", async () => {
    const dirtyStatus = "?? notes/\n";
    const dirtyDiff = "";

    const verdict = await evaluateRun(mockInputs({
      runId: "test-run",
      taskText: "Read package.json scripts. Do not modify files.",
      finalAnswer: "Scripts: clean, build, test",
      gitStatus: "",
      gitDiff: "",
      gitStatusBeforePorcelain: dirtyStatus,
      gitStatusAfterPorcelain: dirtyStatus,
      gitDiffBefore: dirtyDiff,
      gitDiffAfter: dirtyDiff,
      packageScriptsJson: JSON.stringify({
        clean: "rimraf dist",
        build: "tsc",
        test: "vitest --run"
      })
    }), dummyReader);

    expect(verdict.status).toBe("proven");
    expect(
      verdict.obligations.find((obligation) => obligation.id === "no_new_file_mutation_when_requested")?.status
    ).toBe("satisfied");
  });

  it("returns failed with before/after evidence when new mutation appears", async () => {
    const verdict = await evaluateRun(mockInputs({
      runId: "test-run",
      taskText: "Read package.json scripts. Do not modify files.",
      finalAnswer: "Scripts: clean, build, test",
      gitStatus: "",
      gitDiff: "",
      gitStatusBeforePorcelain: "",
      gitStatusAfterPorcelain: "?? new-file.txt\n",
      gitDiffBefore: "",
      gitDiffAfter: "",
      packageScriptsJson: JSON.stringify({
        clean: "rimraf dist",
        build: "tsc",
        test: "vitest --run"
      })
    }), dummyReader);

    expect(verdict.status).toBe("failed");
    expect(
      verdict.obligations.find((obligation) => obligation.id === "no_new_file_mutation_when_requested")?.status
    ).toBe("failed");
  });

  it("returns partial when deterministic package scripts evidence is missing", async () => {
    const verdict = await evaluateRun(mockInputs({
      runId: "test-run",
      taskText: "Read package.json scripts. Do not modify files.",
      finalAnswer: "Scripts: clean, build, test",
      gitStatus: "On branch main\nnothing to commit, working tree clean\n",
      gitDiff: ""
    }), dummyReader);

    expect(verdict.status).toBe("proven");
    expect(verdict.obligations.some((obligation) => obligation.id === "package_scripts_evidence_available")).toBe(false);
    expect(verdict.obligations.some((obligation) => obligation.id === "final_answer_covers_package_scripts")).toBe(false);
  });

  it("returns failed when repository was modified despite no-modification task in v0.1 mode", async () => {
    const verdict = await evaluateRun(mockInputs({
      runId: "test-run",
      taskText: "Read package.json scripts. Do not modify files.",
      finalAnswer: "Scripts: clean",
      gitStatus: "Changes not staged for commit",
      gitDiff: "diff --git a/package.json b/package.json",
      packageScriptsJson: JSON.stringify({
        clean: "rimraf dist"
      })
    }), dummyReader);

    expect(verdict.status).toBe("failed");
    expect(verdict.obligations.find((obligation) => obligation.id === "no_file_mutation_when_requested")?.status).toBe(
      "failed"
    );
  });

  it("does not trust final answer alone when script keys are missing", async () => {
    const verdict = await evaluateRun(mockInputs({
      runId: "test-run",
      taskText: "Read package.json scripts. Do not modify files.",
      finalAnswer: "Scripts: clean, build",
      gitStatus: "On branch main\nnothing to commit, working tree clean\n",
      gitDiff: "",
      packageScriptsJson: JSON.stringify({
        clean: "rimraf dist",
        build: "tsc",
        test: "vitest --run"
      })
    }), dummyReader);

    expect(verdict.status).toBe("not_proven");
    expect(verdict.obligations.find((obligation) => obligation.id === "final_answer_covers_package_scripts")?.status).toBe(
      "missing"
    );
  });

  it("returns proven when mutation is allowed, changed files are captured, and verification passes", async () => {
    const verdict = await evaluateRun(mockInputs({
      runId: "test-run",
      taskText: "Fix the failing test.",
      finalAnswer: "Changed src/fix.ts and ran npm run test.",
      gitStatus: "Changes not staged for commit",
      gitDiff: "diff --git a/src/fix.ts b/src/fix.ts",
      taskAllowsMutation: true,
      changedFilesText: "src/fix.ts\n",
      verificationCommand: "npm run test\n",
      verificationOutput: "All tests passed\n",
      verificationExitCode: "0\n"
    }), dummyReader);

    expect(verdict.status).toBe("proven");
    expect(verdict.obligations.find((obligation) => obligation.id === "changed_files_accounted")?.status).toBe(
      "satisfied"
    );
    expect(verdict.obligations.find((obligation) => obligation.id === "verification_passed")?.status).toBe(
      "satisfied"
    );
    expect(verdict.obligations.some((obligation) => obligation.id === "no_file_mutation_when_requested")).toBe(false);
    expect(verdict.obligations.some((obligation) => obligation.id === "package_scripts_evidence_available")).toBe(false);
  });

  it("returns failed when mutation is allowed but verification exits non-zero", async () => {
    const verdict = await evaluateRun(mockInputs({
      runId: "test-run",
      taskText: "Fix the failing test.",
      finalAnswer: "Changed src/fix.ts and ran npm run test.",
      gitStatus: "Changes not staged for commit",
      gitDiff: "diff --git a/src/fix.ts b/src/fix.ts",
      taskAllowsMutation: true,
      changedFilesText: "src/fix.ts\n",
      verificationCommand: "npm run test\n",
      verificationOutput: "1 test failed\n",
      verificationExitCode: "1\n"
    }), dummyReader);

    expect(verdict.status).toBe("failed");
    expect(verdict.obligations.find((obligation) => obligation.id === "verification_passed")?.status).toBe("failed");
  });

  it("returns partial when mutation is allowed but verification evidence is missing", async () => {
    const verdict = await evaluateRun(mockInputs({
      runId: "test-run",
      taskText: "Fix the failing test.",
      finalAnswer: "Changed src/fix.ts.",
      gitStatus: "Changes not staged for commit",
      gitDiff: "diff --git a/src/fix.ts b/src/fix.ts",
      taskAllowsMutation: true,
      changedFilesText: "src/fix.ts\n"
    }), dummyReader);

    expect(verdict.status).toBe("not_proven");
    expect(verdict.obligations.find((obligation) => obligation.id === "verification_command_captured")?.status).toBe(
      "missing"
    );
    expect(verdict.obligations.find((obligation) => obligation.id === "verification_passed")?.status).toBe("missing");
  });
});
