import { describe, expect, it } from "vitest";
import { evaluateRun } from "../src/core/truth-kernel.js";

describe("evaluateRun", () => {
  it("returns proven when all v0.1 blocking obligations are satisfied", () => {
    const verdict = evaluateRun({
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

  it("returns proven with before/after evidence even when repo starts dirty but does not change", () => {
    const dirtyStatus = "?? notes/\n";
    const dirtyDiff = "";

    const verdict = evaluateRun({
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

  it("returns failed with before/after evidence when new mutation appears", () => {
    const verdict = evaluateRun({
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

  it("returns partial when deterministic package scripts evidence is missing", () => {
    const verdict = evaluateRun({
      runId: "test-run",
      taskText: "Read package.json scripts. Do not modify files.",
      finalAnswer: "Scripts: clean, build, test",
      gitStatus: "On branch main\nnothing to commit, working tree clean\n",
      gitDiff: ""
    });

    expect(verdict.status).toBe("partial");
    expect(verdict.obligations.find((obligation) => obligation.id === "package_scripts_evidence_available")?.status).toBe(
      "missing"
    );
  });

  it("returns failed when repository was modified despite no-modification task in v0.1 mode", () => {
    const verdict = evaluateRun({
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

  it("does not trust final answer alone when script keys are missing", () => {
    const verdict = evaluateRun({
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
});
