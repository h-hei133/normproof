import { access, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { CliIo } from "./dispatch.js";
import { detectWorkspace } from "./detect-workspace.js";
import { generateConfig, renderHookConfig } from "./generate-config.js";
import { renderNormProfileToProse } from "../../engine/norm-prose-compiler.js";
import type { NormProfile } from "../../manifest/norm-profile.js";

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

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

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
    if (await exists(absolutePath)) {
      skipped.push(relativePath);
      continue;
    }
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, contents, "utf8");
    written.push(relativePath);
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
      "normproof init — generate .normproof/ for this workspace\n\n" +
        "Writes an evidence manifest, a norm pack, a judge input, and write-gate rules,\n" +
        "each derived from directories this workspace actually has. Existing files are\n" +
        "never overwritten. Prints the hook configuration to paste into your agent host.\n"
    );
    return 0;
  }

  const result = await runInit({ workspaceRoot: cwd });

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

  if (result.written.length === 0) {
    io.stdout.write("\nNothing to write. Run 'normproof judge' to judge this workspace.\n");
    return 0;
  }

  if (result.profile) {
    io.stdout.write(
      "\nTo guide an agent with prompt instructions, add this to your AGENTS.md, CLAUDE.md, or prompt:\n" +
        renderNormProfileToProse(result.profile) +
        "\n"
    );
  }

  io.stdout.write(
    "\nNext: run 'normproof judge' to judge this workspace (or in CI: 'normproof judge --format sarif' / '--fail-on advisory').\n\n" +
      "To gate an agent, add this to your host's hook configuration:\n\n" +
      renderHookConfig("normproof") +
      "\nThe gates are not wired automatically: a host's configuration file belongs to the\n" +
      "host and may be shared across projects, so this one step stays yours.\n"
  );
  return 0;
}
