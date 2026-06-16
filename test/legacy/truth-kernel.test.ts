import { describe, expect, it } from "vitest";
import { evaluateRun } from "../../src/legacy/truth-kernel.js";

describe("evaluateRun", () => {
  it("returns proven when all v0.1 blocking obligations are satisfied", async () => {
    const verdict = await evaluateRun({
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
    });

    expect(verdict.status).toBe("proven");
    expect(verdict.obligations.every((obligation) => obligation.status === "satisfied")).toBe(true);
  });

  it("returns proven with before/after evidence even when repo starts dirty but does not change", async () => {
    const dirtyStatus = "?? notes/\n";
    const dirtyDiff = "";

    const verdict = await evaluateRun({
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
    });

    expect(verdict.status).toBe("proven");
    expect(
      verdict.obligations.find((obligation) => obligation.id === "no_new_file_mutation_when_requested")?.status
    ).toBe("satisfied");
  });

  it("returns failed with before/after evidence when new mutation appears", async () => {
    const verdict = await evaluateRun({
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
    });

    expect(verdict.status).toBe("failed");
    expect(
      verdict.obligations.find((obligation) => obligation.id === "no_new_file_mutation_when_requested")?.status
    ).toBe("failed");
  });

  it("returns partial when deterministic package scripts evidence is missing", async () => {
    const verdict = await evaluateRun({
      runId: "test-run",
      taskText: "Read package.json scripts. Do not modify files.",
      finalAnswer: "Scripts: clean, build, test",
      gitStatus: "On branch main\nnothing to commit, working tree clean\n",
      gitDiff: ""
    });

    expect(verdict.status).toBe("proven");
    expect(verdict.obligations.some((obligation) => obligation.id === "package_scripts_evidence_available")).toBe(false);
    expect(verdict.obligations.some((obligation) => obligation.id === "final_answer_covers_package_scripts")).toBe(false);
  });

  it("returns failed when repository was modified despite no-modification task in v0.1 mode", async () => {
    const verdict = await evaluateRun({
      runId: "test-run",
      taskText: "Read package.json scripts. Do not modify files.",
      finalAnswer: "Scripts: clean",
      gitStatus: "Changes not staged for commit",
      gitDiff: "diff --git a/package.json b/package.json",
      packageScriptsJson: JSON.stringify({
        clean: "rimraf dist"
      })
    });

    expect(verdict.status).toBe("failed");
    expect(verdict.obligations.find((obligation) => obligation.id === "no_file_mutation_when_requested")?.status).toBe(
      "failed"
    );
  });

  it("does not trust final answer alone when script keys are missing", async () => {
    const verdict = await evaluateRun({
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
    });

    expect(verdict.status).toBe("partial");
    expect(verdict.obligations.find((obligation) => obligation.id === "final_answer_covers_package_scripts")?.status).toBe(
      "missing"
    );
  });

  it("returns proven when mutation is allowed, changed files are captured, and verification passes", async () => {
    const verdict = await evaluateRun({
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
    });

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
    const verdict = await evaluateRun({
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
    });

    expect(verdict.status).toBe("failed");
    expect(verdict.obligations.find((obligation) => obligation.id === "verification_passed")?.status).toBe("failed");
  });

  it("returns partial when mutation is allowed but verification evidence is missing", async () => {
    const verdict = await evaluateRun({
      runId: "test-run",
      taskText: "Fix the failing test.",
      finalAnswer: "Changed src/fix.ts.",
      gitStatus: "Changes not staged for commit",
      gitDiff: "diff --git a/src/fix.ts b/src/fix.ts",
      taskAllowsMutation: true,
      changedFilesText: "src/fix.ts\n"
    });

    expect(verdict.status).toBe("partial");
    expect(verdict.obligations.find((obligation) => obligation.id === "verification_command_captured")?.status).toBe(
      "missing"
    );
    expect(verdict.obligations.find((obligation) => obligation.id === "verification_passed")?.status).toBe("missing");
  });
});
