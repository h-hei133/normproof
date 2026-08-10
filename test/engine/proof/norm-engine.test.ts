import type { RunInputs, EvidencePointer, EvidenceContentReader } from "../../../src/contracts/base/types.js";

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

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { compileNormProfile, evaluateCompiledRun } from "../../../src/engine/proof/norm-engine.js";
import { loadNormProfile } from "../../../src/manifest/norm-profile.js";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";
;
import type { TaskManifest, VerificationCommand } from "../../../src/manifest/task-manifest.js";

const repoRoot = resolve(".");

function manifestWithCommands(commands: VerificationCommand[]): TaskManifest {
  return parseTaskManifest(
    JSON.stringify({
      version: "0.5",
      taskId: "v0.7.1-command-match",
      normProfile: "software-completion-v0",
      mode: "controlled_mutation",
      goal: "Fix a bug and verify with npm test",
      workspace: ".",
      allowsMutation: true,
      verification: {
        required: commands.length > 0,
        commands
      }
    }),
    "task.json"
  );
}

function runInputs(overrides: Partial<Record<string, any>> = {}): RunInputs {
  const raw = {
    runId: "v0.7.1-command-match",
    taskText: "Fix a bug and verify with npm test.",
    finalAnswer: "Changed src/fix.ts and ran npm test.",
    gitStatus: "Changes not staged for commit\n",
    gitDiff: "diff --git a/src/fix.ts b/src/fix.ts\n",
    taskAllowsMutation: true,
    changedFilesText: "src/fix.ts\n",
    verificationCommand: "npm test\n",
    verificationOutput: "All tests passed\n",
    verificationExitCode: "0\n",
    ...overrides
  };
  return mockInputs(raw);
}

async function evaluateWithManifest(manifest: TaskManifest, inputs: RunInputs) {
  const profile = await loadNormProfile("software-completion-v0", { rootDir: repoRoot });

  return evaluateCompiledRun(inputs, compileNormProfile(profile, manifest), manifest, dummyReader);
}

describe("norm engine", () => {
  it("loads the software-completion-v0 profile", async () => {
    const profile = await loadNormProfile("software-completion-v0", { rootDir: repoRoot });

    expect(profile.id).toBe("software-completion-v0");
    expect(profile.version).toBe("0");
    expect(profile.obligationTemplates.map((template) => template.id)).toEqual(
      expect.arrayContaining([
        "final_answer_exists",
        "mutation_policy_respected",
        "changed_files_accounted",
        "verification_command_captured",
        "verification_passed_if_required",
        "final_answer_mentions_verification_if_required",
        "no_new_file_mutation_when_mutation_forbidden",
        "controlled_mutation_evidence_present_when_mutation_allowed",
        "manifest_verification_executed_when_manifest_declares_commands"
      ])
    );

    const rawProfile = JSON.parse(
      await readFile(resolve(repoRoot, "norm-packs/software-completion-v0/profile.json"), "utf8")
    ) as { id: string };
    expect(rawProfile.id).toBe("software-completion-v0");
  });

  it("compiles active controlled mutation obligations from task.json", async () => {
    const profile = await loadNormProfile("software-completion-v0", { rootDir: repoRoot });
    const manifest = parseTaskManifest(
      JSON.stringify({
        version: "0.5",
        taskId: "v0.7-controlled",
        normProfile: "software-completion-v0",
        mode: "controlled_mutation",
        goal: "Fix a bug and verify with npm test",
        workspace: ".",
        allowsMutation: true,
        verification: {
          required: true,
          commands: [["npm", "test"]]
        }
      }),
      "task.json"
    );

    const compiled = compileNormProfile(profile, manifest);
    const activeIds = compiled.obligations.map((obligation) => obligation.id);

    expect(compiled.profile).toEqual({ id: "software-completion-v0", version: "0" });
    expect(activeIds).toEqual(
      expect.arrayContaining([
        "final_answer_exists",
        "changed_files_accounted",
        "verification_command_captured",
        "verification_passed_if_required",
        "final_answer_mentions_verification_if_required",
        "controlled_mutation_evidence_present_when_mutation_allowed",
        "manifest_verification_executed_when_manifest_declares_commands"
      ])
    );
    expect(activeIds).not.toContain("no_new_file_mutation_when_mutation_forbidden");
    expect(
      compiled.obligations.find((obligation) => obligation.id === "verification_passed_if_required")
    ).toMatchObject({
      templateId: "verification_passed_if_required",
      source: "norm-profile",
      severity: "blocking",
      status: "missing",
      requiredWhen: {
        kind: "compare",
        left: { kind: "task", fact: "allowsMutation" },
        operator: "==",
        right: { kind: "literal", value: true }
      },
      requiredEvidence: ["verification_exit_code", "verification_output"],
      profile: { id: "software-completion-v0", version: "0" }
    });
  });

  it("never decides applicability from the goal text", async () => {
    // Applicability once had a literal meaning "the goal mentions package.json scripts", which made
    // a norm fire on prose the party being judged writes. Block 3 removed it: applicability now
    // reads declared task facts only, so wording the goal differently cannot change which
    // obligations apply.
    const profile = await loadNormProfile("software-completion-v0", { rootDir: repoRoot });
    const manifestWith = (goal: string): string =>
      JSON.stringify({
        version: "0.5",
        taskId: "v0.7-read-package-scripts",
        mode: "read_only",
        goal,
        workspace: ".",
        allowsMutation: false,
        verification: { required: false, commands: [] }
      });

    const mentions = compileNormProfile(
      profile,
      parseTaskManifest(manifestWith("Read package.json scripts and summarize them"), "task.json")
    );
    const silent = compileNormProfile(
      profile,
      parseTaskManifest(manifestWith("Summarize what this repository builds"), "task.json")
    );

    expect(mentions.obligations.map((obligation) => obligation.id)).toEqual(
      silent.obligations.map((obligation) => obligation.id)
    );
    expect(silent.obligations.map((obligation) => obligation.id)).toContain(
      "no_new_file_mutation_when_mutation_forbidden"
    );
  });

  it("proves a declared verification command when normalized captured command matches", async () => {
    const run = await evaluateWithManifest(
      manifestWithCommands([["npm", "test"]]),
      runInputs({
        verificationCommand: "  npm    test  \n"
      })
    );

    expect(run.verdict.status).toBe("proven");
    expect(
      run.verdict.obligations.find(
        (obligation) => obligation.id === "manifest_verification_executed_when_manifest_declares_commands"
      )?.status
    ).toBe("satisfied");
    expect(run.compiledObligations.verificationCommandMatch).toMatchObject({
      declaredCommands: ["npm test"],
      capturedCommand: "npm    test",
      matched: true,
      matchedDeclaredCommand: "npm test"
    });
  });


  it("does not prove a declared verification command when captured command differs", async () => {
    const run = await evaluateWithManifest(
      manifestWithCommands([["npm", "test"]]),
      runInputs({
        verificationCommand: "npm run test\n"
      })
    );

    expect(run.verdict.status).toBe("not_proven");
    expect(run.verdict.obligations.find((obligation) => obligation.id === "verification_passed")?.status).toBe(
      "missing"
    );
    expect(
      run.verdict.obligations.find(
        (obligation) => obligation.id === "manifest_verification_executed_when_manifest_declares_commands"
      )?.status
    ).toBe("missing");
    expect(run.compiledObligations.verificationCommandMatch).toMatchObject({
      declaredCommands: ["npm test"],
      capturedCommand: "npm run test",
      matched: false,
      proofGap: {
        kind: "captured_command_mismatch"
      }
    });
  });

  it("does not prove a declared verification command when captured command is missing", async () => {
    const run = await evaluateWithManifest(
      manifestWithCommands([["npm", "test"]]),
      runInputs({
        verificationCommand: undefined
      })
    );

    expect(run.verdict.status).toBe("not_proven");
    expect(
      run.verdict.obligations.find(
        (obligation) => obligation.id === "manifest_verification_executed_when_manifest_declares_commands"
      )?.status
    ).toBe("missing");
    expect(run.compiledObligations.verificationCommandMatch).toMatchObject({
      declaredCommands: ["npm test"],
      matched: false,
      proofGap: {
        kind: "missing_verification_command"
      }
    });
  });

  it("does not prove a declared verification command when verification output is missing", async () => {
    const run = await evaluateWithManifest(
      manifestWithCommands([["npm", "test"]]),
      runInputs({
        verificationOutput: undefined
      })
    );

    expect(run.verdict.status).toBe("not_proven");
    expect(run.compiledObligations.verificationCommandMatch).toMatchObject({
      declaredCommands: ["npm test"],
      matched: true,
      proofGap: {
        kind: "missing_verification_output"
      }
    });
  });

  it("does not prove a declared verification command when verification exit code is missing", async () => {
    const run = await evaluateWithManifest(
      manifestWithCommands([["npm", "test"]]),
      runInputs({
        verificationExitCode: undefined
      })
    );

    expect(run.verdict.status).toBe("not_proven");
    expect(run.compiledObligations.verificationCommandMatch).toMatchObject({
      declaredCommands: ["npm test"],
      matched: true,
      proofGap: {
        kind: "missing_verification_exit_code"
      }
    });
  });

  it("keeps failed behavior when declared command matches but exit code is nonzero", async () => {
    const run = await evaluateWithManifest(
      manifestWithCommands([["npm", "test"]]),
      runInputs({
        verificationExitCode: "1\n"
      })
    );

    expect(run.verdict.status).toBe("failed");
    expect(run.verdict.obligations.find((obligation) => obligation.id === "verification_passed")?.status).toBe(
      "failed"
    );
    expect(run.compiledObligations.verificationCommandMatch).toMatchObject({
      matched: true,
      proofGap: {
        kind: "verification_failed"
      }
    });
  });

  it("keeps prior behavior when task.json declares no verification command", async () => {
    const run = await evaluateWithManifest(
      manifestWithCommands([]),
      runInputs({
        verificationCommand: "npm run something-else\n"
      })
    );

    expect(run.verdict.status).toBe("proven");
    expect(
      run.verdict.obligations.some(
        (obligation) => obligation.id === "manifest_verification_executed_when_manifest_declares_commands"
      )
    ).toBe(false);
    expect(run.compiledObligations.verificationCommandMatch).toBeUndefined();
  });

  it("proves manifest verification only when every declared command executed and passed", async () => {
    const run = await evaluateWithManifest(
      manifestWithCommands([
        ["npm", "run", "typecheck"],
        ["npm", "test"]
      ]),
      runInputs({
        verificationRunsJson: JSON.stringify({
          version: "0.8",
          runs: [
            {
              command: ["npm", "run", "typecheck"],
              commandText: "npm run typecheck",
              output: "typecheck passed\n",
              exitCode: 0
            },
            {
              command: ["npm", "test"],
              commandText: "npm test",
              output: "tests passed\n",
              exitCode: 0
            }
          ]
        })
      })
    );

    expect(run.verdict.status).toBe("proven");
    expect(run.compiledObligations.verificationCommandMatch).toMatchObject({
      declaredCommands: ["npm run typecheck", "npm test"],
      matched: true,
      allDeclaredCommandsPassed: true,
      commandBindings: [
        expect.objectContaining({
          declaredCommand: "npm run typecheck",
          bindingStatus: "bound",
          evidenceId: "verification_run_0"
        }),
        expect.objectContaining({
          declaredCommand: "npm test",
          bindingStatus: "bound",
          evidenceId: "verification_run_1"
        })
      ]
    });
  });

  it("does not prove manifest verification when one declared command is missing", async () => {
    const run = await evaluateWithManifest(
      manifestWithCommands([
        ["npm", "run", "typecheck"],
        ["npm", "test"]
      ]),
      runInputs({
        verificationRunsJson: JSON.stringify({
          version: "0.8",
          runs: [
            {
              command: ["npm", "run", "typecheck"],
              commandText: "npm run typecheck",
              output: "typecheck passed\n",
              exitCode: 0
            }
          ]
        })
      })
    );

    expect(run.verdict.status).toBe("not_proven");
    expect(
      run.verdict.obligations.find(
        (obligation) => obligation.id === "manifest_verification_executed_when_manifest_declares_commands"
      )?.status
    ).toBe("missing");
    expect(run.compiledObligations.verificationCommandMatch).toMatchObject({
      matched: false,
      allDeclaredCommandsPassed: false,
      proofGap: {
        kind: "declared_command_not_executed"
      },
      commandBindings: [
        expect.objectContaining({
          declaredCommand: "npm run typecheck",
          bindingStatus: "bound"
        }),
        expect.objectContaining({
          declaredCommand: "npm test",
          bindingStatus: "missing",
          proofGap: expect.objectContaining({
            kind: "declared_command_not_executed"
          })
        })
      ]
    });
  });

  it("fails manifest verification when one declared command failed", async () => {
    const run = await evaluateWithManifest(
      manifestWithCommands([
        ["npm", "run", "typecheck"],
        ["npm", "test"]
      ]),
      runInputs({
        verificationRunsJson: JSON.stringify({
          version: "0.8",
          runs: [
            {
              command: ["npm", "run", "typecheck"],
              commandText: "npm run typecheck",
              output: "typecheck passed\n",
              exitCode: 0
            },
            {
              command: ["npm", "test"],
              commandText: "npm test",
              output: "tests failed\n",
              exitCode: 1
            }
          ]
        })
      })
    );

    expect(run.verdict.status).toBe("failed");
    expect(run.compiledObligations.verificationCommandMatch).toMatchObject({
      matched: true,
      allDeclaredCommandsPassed: false,
      proofGap: {
        kind: "verification_failed"
      },
      commandBindings: [
        expect.objectContaining({
          declaredCommand: "npm run typecheck",
          bindingStatus: "bound"
        }),
        expect.objectContaining({
          declaredCommand: "npm test",
          bindingStatus: "failed",
          proofGap: expect.objectContaining({
            kind: "verification_failed"
          })
        })
      ]
    });
  });
});
