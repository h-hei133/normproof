import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { compileNormProfile } from "../src/core/norm-engine.js";
import { loadNormProfile } from "../src/core/norm-profile.js";
import { parseTaskManifest } from "../src/core/task-manifest.js";

const repoRoot = resolve(".");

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
});
