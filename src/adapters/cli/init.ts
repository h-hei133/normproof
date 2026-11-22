import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { CliIo } from "./dispatch.js";
import { detectWorkspace } from "./detect-workspace.js";
import { generateConfig, renderHookConfig, type InitHost } from "./generate-config.js";
import type { NormProfile } from "../../manifest/norm-profile.js";
import { assertOrdinaryDirectoryPathContained } from "../../runtime/run-records/record-paths.js";

/**
 * `normproof init` — generate a workspace's configuration from what it observably is.
 *
 * The block this belongs to exists because a user who configures nothing is a user this project
 * claims to serve and did not. Before this command, judging a workspace required hand-writing an
 * evidence manifest, a task input, a norm pack, and a rule set — four files whose shapes are
 * documented only in contract modules.
 *
 * What it will not do: ask questions, or edit the host's configuration file. A generator that
 * interrogates the user is configuration wearing a different hat, and a host's configuration belongs
 * to the host — it may be shared across projects, and silently rewriting it is precisely the class of
 * action `AGENTS.md` requires confirmation for. So the hook wiring is printed for the user to paste.
 */

export type InitResult = {
  written: readonly string[];
  skipped: readonly string[];
  notes: readonly string[];
  /** True when detection found nothing to write obligations about, so no configuration was produced. */
  declined: boolean;
  profile?: NormProfile;
};

/**
 * Generates the configuration and writes what is not already there.
 *
 * Never overwrites. A user who has edited their manifest has said something about their project that
 * a generator cannot know, and silently replacing it would discard exactly the information this
 * command exists to elicit. An existing file is reported as skipped and the run still succeeds, so
 * re-running after adding one tier is useful rather than destructive.
 */
export async function runInit(input: { workspaceRoot: string }): Promise<InitResult> {
  const workspaceRoot = resolve(input.workspaceRoot);
  const detected = await detectWorkspace(workspaceRoot);
  const generated = generateConfig({ detected, taskId: "generated-structure-judge" });

  const written: string[] = [];
  const skipped: string[] = [];

  for (const [relativePath, contents] of Object.entries(generated.files)) {
    const absolutePath = join(workspaceRoot, relativePath);
    const directory = dirname(absolutePath);
    await assertOrdinaryDirectoryPathContained(workspaceRoot, directory);
    await mkdir(directory, { recursive: true });
    try {
      await writeFile(absolutePath, contents, { encoding: "utf8", flag: "wx" });
      written.push(relativePath);
    } catch (error) {
      if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "EEXIST") throw error;
      skipped.push(relativePath);
    }
  }

  return { written, skipped, notes: generated.notes, declined: Object.keys(generated.files).length === 0, profile: generated.profile };
}

export async function runInitCommand(
  argv: readonly string[],
  io: CliIo,
  cwd: string
): Promise<number> {
  if (argv.includes("--help") || argv.includes("-h")) {
    io.stdout.write(
      "normproof init [--host codex|claude|cheers] [--ci github]\n\n" +
        "Writes an evidence manifest, a norm pack, a judge input, and write-gate rules,\n" +
        "each derived from directories this workspace actually has. Existing files are\n" +
        "never overwritten. Prints the hook configuration to paste into your agent host.\n"
    );
    return 0;
  }

  let host: InitHost | undefined;
  let github = false;
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (flag === "--host" && host === undefined && (value === "codex" || value === "claude" || value === "cheers")) {
      host = value;
    } else if (flag === "--ci" && !github && value === "github") {
      github = true;
    } else {
      io.stderr.write("Usage: normproof init [--host codex|claude|cheers] [--ci github]\n");
      return 1;
    }
  }
  let artifactSha256: string | undefined;
  if (host === "cheers") {
    try {
      const artifact = await readFile(new URL("./normproof.js", import.meta.url));
      artifactSha256 = createHash("sha256").update(artifact).digest("hex");
    } catch {
      io.stderr.write("Run the installed NormProof command to generate the pinned hook configuration.\n");
      return 1;
    }
  }
  let result: InitResult;
  try { result = await runInit({ workspaceRoot: cwd }); }
  catch {
    io.stderr.write("Could not create workspace configuration in .normproof/.\n");
    return 1;
  }

  for (const path of result.written) io.stdout.write(`created  ${path}\n`);
  for (const path of result.skipped) io.stdout.write(`kept     ${path} (already present)\n`);

  if (result.notes.length > 0) {
    io.stdout.write("\n");
    for (const note of result.notes) io.stdout.write(`note: ${note}\n`);
  }

  // Declining and having-nothing-left-to-write are different outcomes and must not read alike. The
  // notes above already name what was not found; a non-zero exit is what stops a script from
  // proceeding to `judge` against a configuration that was never written.
  if (result.declined) {
    io.stderr.write(
      "\nNo configuration was generated: nothing was detected to write obligations about.\n" +
        "Point normproof at the directory holding your sources, or write .normproof/ by hand.\n"
    );
    return 1;
  }

  if (result.written.length === 0) io.stdout.write("\nNothing to write.\n");
  const baseline = result.profile?.obligationTemplates.some(rule =>
    rule.requiredEvidence.includes("structure_baseline"));
  const next = [
    ...(baseline ? ["normproof baseline accept"] : []),
    "normproof prose --sync",
    "normproof judge"
  ];
  io.stdout.write(
    `\nRun these commands in order:\n${next.map(command => `  ${command}`).join("\n")}\n`
  );
  if (host || !github) {
    const destination = host === "cheers" ? ".agents/hooks.json" :
      host === "claude" ? ".claude/settings.json" : host === "codex" ? ".codex/config.toml" : "your host's hook configuration";
    if (host === "cheers") io.stdout.write("\nInstall the same NormProof version as a local workspace dependency before wiring these hooks.\n");
    io.stdout.write(`\nPaste this hook configuration into ${destination}:\n\n${renderHookConfig("normproof", host, artifactSha256)}`);
  }
  if (github) {
    io.stdout.write("\nAdd this step to the workflow after installing NormProof:\n\n" +
      "- name: Judge workspace structure\n" +
      "  run: normproof judge --format sarif\n");
  }
  return 0;
}
