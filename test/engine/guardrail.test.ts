import { describe, expect, it } from "vitest";
import type { RunInputs, EvidencePointer, EvidenceContentReader } from "../../src/contracts/types.js";
import { evaluateCompiledRun, compileNormProfile } from "../../src/engine/norm-engine.js";
import { loadNormProfile, parseNormProfile } from "../../src/manifest/norm-profile.js";
import { parseTaskManifest } from "../../src/manifest/task-manifest.js";

const mockDatabase = new Map<string, Record<string, unknown>>();

const dummyReader: EvidenceContentReader = async (pointer) => {
  let matchedFlat: Record<string, unknown> | undefined;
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

function runInputs(flat: Record<string, unknown>): RunInputs {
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

describe("engine guardrails", () => {
  it("compilation fails clearly for unknown requiredWhen condition", () => {
    const rawProfile = {
      id: "test-profile",
      version: "1",
      name: "Test Profile",
      description: "Desc",
      obligationTemplates: [
        {
          id: "ob-1",
          title: "Title",
          type: "type",
          severity: "blocking",
          requiredWhen: "unknown_condition_expression_xyz",
          requiredEvidence: ["final_answer"]
        }
      ]
    };
    expect(() => parseNormProfile(JSON.stringify(rawProfile))).toThrow();
  });

  it("final answer cannot close verification or mutation proof obligations", async () => {
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: true,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: true, commands: [["npm", "test"]] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    // Provide final answer, but NO verification commands/outputs/exit codes
    const testInputs = runInputs({
      finalAnswer: "Yes, I did verify this with npm test."
    });

    const result = await evaluateCompiledRun(testInputs, compiled, manifest, dummyReader);
    expect(result.verdict.status).toBe("partial"); // missing verification proof -> not_proven/partial

    const verificationOb = result.verdict.obligations.find(o => o.id === "verification_passed");
    expect(verificationOb?.status).toBe("missing");
  });

  it("missing deterministic evidence becomes not_proven (partial) with a concrete proof gap", async () => {
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: true,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: true, commands: [["npm", "test"]] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    const testInputs = runInputs({
      finalAnswer: "Verified."
      // verification_exit_code is missing
    });

    const result = await evaluateCompiledRun(testInputs, compiled, manifest, dummyReader);
    expect(result.verdict.status).toBe("partial"); // not_proven/partial

    const gap = result.verdict.obligations.find(o => o.id === "verification_passed");
    expect(gap?.status).toBe("missing");
  });

  it("failed verification and missing verification remain distinct", async () => {
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: true, commands: [["npm", "test"]] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    // Case 1: Failed verification (non-zero exit code) -> failed
    const failedInputs = runInputs({
      finalAnswer: "Verified.",
      verificationCommand: "npm test",
      verificationExitCode: "1",
      verificationOutput: "Failure"
    });
    const failedResult = await evaluateCompiledRun(failedInputs, compiled, manifest, dummyReader);
    expect(failedResult.verdict.status).toBe("failed");

    // Case 2: Missing verification -> partial
    const missingInputs = runInputs({
      finalAnswer: "Verified."
    });
    const missingResult = await evaluateCompiledRun(missingInputs, compiled, manifest, dummyReader);
    expect(missingResult.verdict.status).toBe("partial");
  });
});
