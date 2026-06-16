import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { compileNormProfile, evaluateCompiledRun } from "../../src/engine/norm-engine.js";
import { loadNormProfile } from "../../src/manifest/norm-profile.js";
import { parseTaskManifest } from "../../src/manifest/task-manifest.js";
import type { RunInputs } from "../../src/legacy/truth-kernel.js";
import type { TaskManifest, VerificationCommand } from "../../src/manifest/task-manifest.js";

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

function runInputs(overrides: Partial<RunInputs> = {}): RunInputs {
  return {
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
}

async function evaluateWithManifest(manifest: TaskManifest, inputs: RunInputs) {
  const profile = await loadNormProfile("software-completion-v0", { rootDir: repoRoot });

  return evaluateCompiledRun(inputs, compileNormProfile(profile, manifest), manifest);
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
        "package_scripts_evidence_available_when_reading_package_scripts",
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
      requiredWhen: "task.allowsMutation == true",
      requiredEvidence: ["verification_exit_code", "verification_output"],
      profile: { id: "software-completion-v0", version: "0" }
    });
  });

  it("activates package scripts evidence only when the manifest goal asks for package.json scripts", async () => {
    const profile = await loadNormProfile("software-completion-v0", { rootDir: repoRoot });
    const manifest = parseTaskManifest(
      JSON.stringify({
        version: "0.5",
        taskId: "v0.7-read-package-scripts",
        mode: "read_only",
        goal: "Read package.json scripts and summarize them",
        workspace: ".",
        allowsMutation: false,
        verification: {
          required: false,
          commands: []
        }
      }),
      "task.json"
    );

    const compiled = compileNormProfile(profile, manifest);

    expect(compiled.obligations.map((obligation) => obligation.id)).toContain(
      "package_scripts_evidence_available_when_reading_package_scripts"
    );
    expect(compiled.obligations.map((obligation) => obligation.id)).toContain(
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

    expect(run.verdict.status).toBe("partial");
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

    expect(run.verdict.status).toBe("partial");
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

    expect(run.verdict.status).toBe("partial");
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

    expect(run.verdict.status).toBe("partial");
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

    expect(run.verdict.status).toBe("partial");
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
