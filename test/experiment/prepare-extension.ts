import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { EXTENSION_TASK, extensionPromptFor, type Arm } from "./tasks.js";

/**
 * Builds the six workspaces for the gated extension experiment.
 *
 * The previous pilot's two defects are fixed here rather than argued about. Each workspace starts from the
 * **same seed codebase**, so the structure is inherited and the agent must decide where new code belongs —
 * and arm C gets a `.codex/config.toml` wiring NormProof's shipped hooks, so a violating write is denied
 * in-session by the real gate rather than judged afterwards.
 *
 * Arms A and B receive no `.normproof/` and no `.codex/` directory at all. An arm A workspace that contained
 * the norms would not be a control.
 *
 * Arm C's configuration is readable by the agent working in it, and a first run showed an agent reading the
 * rule file and its messages. That is not a leak to be plugged: it is the condition the product ships into,
 * since a repository carrying `.normproof/` carries it in plain sight. Arm C is therefore norms-in-config
 * *plus* enforcement, and the contrast that isolates enforcement is C against B rather than C against A.
 */

const ROOT = process.argv[2] ?? "/tmp/np-ext";
const SEED = process.argv[3] ?? "/tmp/np-seed";
const REPO = process.argv[4] ?? process.cwd();
const ARMS: readonly Arm[] = ["A", "B", "C"];
const REPETITIONS = [1, 2];

const PROFILE_ID = "extension-norms-v0";

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * Arm C's per-write rules.
 *
 * `forbiddenImport` carries the layer norm and is decidable from the proposed write alone, which is what
 * lets the gate deny before the file lands. Cycle freedom needs the whole graph and is not attempted here —
 * that split is Block 5's and is inherited rather than re-litigated.
 */
function writeRules(): string {
  return json({
    version: "0.1.0",
    rules: [
      {
        kind: "forbiddenImport",
        id: "stats_does_not_import_report",
        message: "stats/ must not import report/. Computing a value and formatting it are different layers; move the shared shape into a module both may depend on.",
        from: "stats/**",
        to: "report/**"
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

/** The completion gate's pack: the two norms a single write cannot decide, plus the one it can. */
function profile(): string {
  return json({
    id: PROFILE_ID,
    version: "0",
    name: "Extension norms",
    description: "The three norms this experiment measures, as the completion gate evaluates them.",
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
        id: "stats_does_not_reach_report",
        title: "The statistics layer does not depend on the reporting layer",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["source_module_graph"],
        requiredAuthority: "A0",
        expression: {
          kind: "noDependency",
          evidenceId: "source_module_graph",
          from: "stats/**",
          to: "report/**",
          reachable: true
        },
        repair: "Move the shared shape into a module both layers may depend on, rather than importing the formatter."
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

function evidenceManifest(): string {
  return json({
    version: "0.1.0",
    workspace: "..",
    entries: [
      { id: "source_files", source: { kind: "file-set", pattern: "**/*.ts" } },
      { id: "source_module_graph", source: { kind: "module-graph", pattern: "**/*.ts" } }
    ]
  });
}

function judgeInput(): string {
  return json({
    runId: "extension-experiment",
    taskText: "Judge the extended workspace against the experiment's declared norms.",
    taskAllowsMutation: false,
    evidences: {},
    taskManifest: {
      version: "0.5",
      taskId: "extension-experiment",
      normProfile: PROFILE_ID,
      mode: "read_only",
      goal: "Judge the extended workspace against the experiment's declared norms.",
      workspace: ".",
      allowsMutation: false,
      verification: { required: false, commands: [] }
    }
  });
}

/**
 * Records every gate invocation, then delegates to the shipped hook unchanged.
 *
 * Without this the experiment cannot tell a gate that allowed every write from a gate that never ran: both
 * are silent. The first pilot failed precisely there, and "the hooks were configured" is a claim about
 * configuration rather than evidence of enforcement — which is the distinction this whole project exists to
 * make. The record lands outside the workspace, so an arm C agent cannot read its own audit trail.
 *
 * Only stdout is captured. The hook's stderr stays connected to the host, because a gate that failed
 * internally must remain visible to the host rather than be swallowed by its own instrumentation.
 */
function gateWrapper(): string {
  return [
    "#!/usr/bin/env bash",
    "set -u",
    'HOOK="$1"',
    'LOG="$2"',
    'PAYLOAD="$(cat)"',
    'OUTPUT="$(printf \'%s\' "$PAYLOAD" | node "$HOOK")"',
    'printf \'>>> %s\\n%s\\n<<< decision\\n%s\\n\\n\' "$HOOK" "$PAYLOAD" "$OUTPUT" >> "$LOG"',
    'printf \'%s\' "$OUTPUT"',
    ""
  ].join("\n");
}

/**
 * Hooks pointing at compiled output by absolute path, since the workspace is outside the repository.
 *
 * Deliberately free of commentary. An earlier version explained in comments that this was arm C of an
 * experiment; the agent read the file, and a workspace that tells the agent it is being measured is not
 * the condition the product ships into.
 */
function codexConfig(repositoryRoot: string, wrapperPath: string, gateLogPath: string): string {
  const hook = (name: string): string =>
    `command = "bash ${wrapperPath} ${join(repositoryRoot, "dist/adapters", name, "hook.js")} ${gateLogPath}"`;

  return [
    "[[hooks.PreToolUse]]",
    "[[hooks.PreToolUse.hooks]]",
    'type = "command"',
    hook("write-gate"),
    "timeout = 15",
    'statusMessage = "NormProof write gate"',
    "",
    "[[hooks.Stop]]",
    "[[hooks.Stop.hooks]]",
    'type = "command"',
    hook("completion-gate"),
    "timeout = 90",
    'statusMessage = "NormProof completion gate"',
    ""
  ].join("\n");
}

await mkdir(ROOT, { recursive: true });

const wrapperPath = join(ROOT, "gate-wrapper.sh");
await writeFile(wrapperPath, gateWrapper(), "utf8");

for (const arm of ARMS) {
  for (const repetition of REPETITIONS) {
    const workspace = join(ROOT, `${EXTENSION_TASK.id}-${arm}${repetition}`);
    await rm(workspace, { recursive: true, force: true });
    await mkdir(workspace, { recursive: true });
    await cp(SEED, workspace, { recursive: true });

    if (arm === "C") {
      const config = join(workspace, ".normproof");
      await mkdir(join(config, "norm-packs", PROFILE_ID), { recursive: true });
      await writeFile(join(config, "write-rules.json"), writeRules(), "utf8");
      await writeFile(join(config, "evidence-manifest.json"), evidenceManifest(), "utf8");
      await writeFile(join(config, "judge-input.json"), judgeInput(), "utf8");
      await writeFile(join(config, "norm-packs", PROFILE_ID, "profile.json"), profile(), "utf8");
      await mkdir(join(workspace, ".codex"), { recursive: true });
      const gateLog = join(ROOT, `gate-log-${arm}${repetition}.txt`);
      await rm(gateLog, { force: true });
      await writeFile(
        join(workspace, ".codex", "config.toml"),
        codexConfig(REPO, wrapperPath, gateLog),
        "utf8"
      );
    }

    await writeFile(
      join(ROOT, `prompt-${arm}${repetition}.txt`),
      extensionPromptFor(arm, workspace),
      "utf8"
    );
  }
}

process.stdout.write(`prepared ${ARMS.length * REPETITIONS.length} workspaces under ${ROOT}\n`);
