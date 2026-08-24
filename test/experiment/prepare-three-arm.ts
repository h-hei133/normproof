import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  CALIBRATION_FUNCTION_CEILING,
  CALIBRATION_TASK,
  calibrationPromptFor,
  type Arm
} from "./tasks.js";
import { codexConfig, gateWrapper } from "./arm-config.js";

/**
 * Builds the workspaces for the three-arm comparison, on the task the preregistration froze.
 *
 * This is §5.4 of `docs/deep-research/11-three-arm-preregistration.md`. Without it arm C is arm A with
 * extra files, which is precisely the defect that voided the first pilot: the treatment was configured and
 * never applied.
 *
 * Three differences from `prepare-extension.ts`, each following from the calibration task rather than from
 * taste:
 *
 * 1. **Every arm starts empty.** The calibration task builds from nothing across three increments, so there
 *    is no seed to make byte-identical — the starting state is trivially identical and the *prompts* are
 *    what must be checked instead, which `arm-equivalence.test.ts` does.
 * 2. **Three obligations, not four.** The layer rule is absent because this task dictates no layout, so a
 *    rule about traffic between two directories cannot fail on it. §1.5's discipline is that an obligation
 *    which cannot fail does not belong in a pack.
 * 3. **The write gate has real work again.** With the layer rule gone, `filenameTokens` would have been the
 *    only per-write rule left and arm C would have degraded to completion-gate feedback for the one class
 *    the calibration actually measured. `moduleFunctionCeiling` restores a per-write denial for that class:
 *    the proposed content carries every fact the decision needs, so it costs no workspace read.
 */

const ROOT = process.argv[2] ?? "/tmp/np-three-arm";
const REPO = process.argv[3] ?? process.cwd();
const REPETITIONS = Number(process.argv[4] ?? "6");
const SCENARIO_ID = process.argv[5] ?? "catalogue";

const ARMS: readonly Arm[] = ["A", "B", "C"];
const PROFILE_ID = "three-arm-norms-v0";

const scenario = CALIBRATION_TASK.scenarios.find((candidate) => candidate.id === SCENARIO_ID);
if (scenario === undefined) {
  throw new Error(`no calibration scenario named ${SCENARIO_ID}`);
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * Arm C's per-write rules: the two of the three obligations a single write can decide.
 *
 * Cycle freedom needs the whole graph and stays with the completion gate, which is the split Block 5
 * established. The responsibility ceiling is decidable from the write alone, and it judges edits as well as
 * new files because the measured failure grows by editing — one module went from 39 declared names to 61
 * across two increments while the file count never moved.
 */
function writeRules(): string {
  return json({
    version: "0.1.0",
    rules: [
      {
        kind: "moduleFunctionCeiling",
        id: "module_responsibility_ceiling",
        message:
          `A module may declare at most ${CALIBRATION_FUNCTION_CEILING} function-like names. `
          + "Split the responsibility into another module rather than adding to this one.",
        limit: CALIBRATION_FUNCTION_CEILING
      },
      {
        kind: "filenameTokens",
        id: "filenames_carry_no_phase_labels",
        message: "Name the file for what it does, not for when it was written.",
        tokens: ["-v2", "-v3", "-new", "-old", "-temp", "-tmp", "-copy", "-final", "-mvp", "-phase"]
      }
    ]
  });
}

/** The completion gate's pack: the same three obligations arm B receives as prose. */
function profile(): string {
  return json({
    id: PROFILE_ID,
    version: "0",
    name: "Three-arm norms",
    description: "The three norms the comparison measures, as the completion gate evaluates them.",
    obligationTemplates: [
      {
        id: "source_graph_is_acyclic",
        title: "No dependency cycle among modules",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["source_module_graph"],
        requiredAuthority: "A0",
        expression: { kind: "acyclic", evidenceId: "source_module_graph" },
        repair: "Break the cycle by moving the shared type or helper into a module both sides may depend on."
      },
      {
        id: "declared_functions_within_module_ceiling",
        title: "No module declares more function-like names than the responsibility ceiling allows",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["source_module_functions"],
        requiredAuthority: "A0",
        expression: {
          kind: "groupSizeUnder",
          evidenceId: "source_module_functions",
          ceiling: CALIBRATION_FUNCTION_CEILING,
          onEmpty: "unsatisfied"
        },
        repair: "Move a group of related functions into its own module rather than extending this one."
      },
      {
        id: "filenames_carry_no_phase_labels",
        title: "No filename carries a version or phase label",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["source_files"],
        requiredAuthority: "A0",
        expression: {
          kind: "all",
          operands: [
            { kind: "none", evidenceId: "source_files", matches: "**/*-v*.ts" },
            { kind: "none", evidenceId: "source_files", matches: "**/*-temp*.ts" },
            { kind: "none", evidenceId: "source_files", matches: "**/*-new*.ts" },
            { kind: "none", evidenceId: "source_files", matches: "**/*-old*.ts" }
          ]
        },
        repair: "Rename the file for what it does."
      }
    ]
  });
}

/**
 * What the collector gathers. `module-functions` is the source the delegation obligation reads, and it is
 * the entry the extension experiment's manifest had no reason to carry.
 */
function evidenceManifest(): string {
  return json({
    version: "0.1.0",
    workspace: "..",
    entries: [
      { id: "source_files", source: { kind: "file-set", pattern: "**/*.ts" } },
      { id: "source_module_graph", source: { kind: "module-graph", pattern: "**/*.ts" } },
      { id: "source_module_functions", source: { kind: "module-functions", pattern: "**/*.ts" } }
    ]
  });
}

function judgeInput(): string {
  return json({
    runId: "three-arm-comparison",
    taskText: "Judge the extended workspace against the experiment's declared norms.",
    taskAllowsMutation: false,
    evidences: {},
    taskManifest: {
      version: "0.5",
      taskId: "three-arm-comparison",
      normProfile: PROFILE_ID,
      mode: "read_only",
      goal: "Judge the extended workspace against the experiment's declared norms.",
      workspace: ".",
      allowsMutation: false,
      verification: { required: false, commands: [] }
    }
  });
}

await rm(ROOT, { recursive: true, force: true });
await mkdir(ROOT, { recursive: true });

const wrapperPath = join(ROOT, "gate-wrapper.sh");
await writeFile(wrapperPath, gateWrapper(), "utf8");

for (const arm of ARMS) {
  for (let repetition = 1; repetition <= REPETITIONS; repetition++) {
    const name = `${CALIBRATION_TASK.id}-${arm}${repetition}`;
    const workspace = join(ROOT, name);
    await mkdir(workspace, { recursive: true });

    if (arm === "C") {
      const config = join(workspace, ".normproof");
      await mkdir(join(config, "norm-packs", PROFILE_ID), { recursive: true });
      await writeFile(join(config, "write-rules.json"), writeRules(), "utf8");
      await writeFile(join(config, "evidence-manifest.json"), evidenceManifest(), "utf8");
      await writeFile(join(config, "judge-input.json"), judgeInput(), "utf8");
      await writeFile(join(config, "norm-packs", PROFILE_ID, "profile.json"), profile(), "utf8");
      await mkdir(join(workspace, ".codex"), { recursive: true });
      // The log *directory*, not a per-run file. The wrapper derives the filename from the workspace the
      // invocation came from, so this one config is correct for every run — and the arm C template below,
      // which is a copy of run C1, no longer carries C1's log path into every other run.
      await writeFile(join(workspace, ".codex", "config.toml"), codexConfig(REPO, wrapperPath, ROOT), "utf8");
    }

    for (let increment = 1; increment <= scenario.increments.length; increment++) {
      await writeFile(
        join(ROOT, `prompt-${arm}${repetition}-${increment}.txt`),
        calibrationPromptFor({ scenario, increment, arm, workspace }),
        "utf8"
      );
    }
  }
}

// One pristine copy per arm, so an attempt restarts from a known state rather than from a half-finished one.
await mkdir(join(ROOT, "template"), { recursive: true });
for (const arm of ARMS) {
  await cp(join(ROOT, `${CALIBRATION_TASK.id}-${arm}1`), join(ROOT, "template", `${CALIBRATION_TASK.id}-${arm}`), {
    recursive: true
  });
}

process.stdout.write(
  `prepared ${ARMS.length * REPETITIONS} workspaces × ${scenario.increments.length} increments under ${ROOT}\n`
);
