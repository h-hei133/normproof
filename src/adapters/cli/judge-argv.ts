import { access } from "node:fs/promises";
import { join, resolve } from "node:path";
import { WORKSPACE_CONFIG_DIR, WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { SIDECAR_VALUE_FLAGS } from "../sidecar-file/cli.js";

/**
 * Turns `normproof judge` into the arguments the sidecar entry expects.
 *
 * The sidecar CLI is a file-in/file-out entry: it takes an input document, an output directory, and a
 * manifest, because that is what a continuous-integration step or another tool supplies. A person who
 * ran `normproof init` has all three already, at paths this project chose, and requiring them to be
 * typed again is the configuration burden Block 6 exists to remove.
 *
 * So defaulting lives here rather than in the sidecar entry. That keeps the low-level contract
 * unchanged for its existing callers, and keeps the convenience where a person is the caller.
 */

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export type JudgeArgvResult =
  | { argv: readonly string[] }
  /** The workspace has no configuration to judge against, and the message says how to make one. */
  | { failure: string };

/**
 * Fills in the generated configuration when the caller supplied no positional arguments.
 *
 * An explicit argument always wins: a caller who names an input document means that document, and
 * silently redirecting to a generated one would judge something other than what was asked for.
 */
export async function resolveJudgeArgv(input: {
  argv: readonly string[];
  cwd: string;
}): Promise<JudgeArgvResult> {
  if (input.argv.includes("--help") || input.argv.includes("-h")) return { argv: input.argv };
  // A flag's value is not a positional. Asking only whether an argument lacks a `--` prefix classified
  // `advisory` in `--fail-on advisory` as an input document, so the generated configuration was not filled
  // in and the sidecar answered with its usage text. The flag vocabulary comes from the entry that owns it.
  const hasPositional = input.argv.some((arg, index) => {
    if (arg.startsWith("--")) return false;
    const previous = index > 0 ? input.argv[index - 1] : undefined;
    return previous === undefined || !SIDECAR_VALUE_FLAGS.has(previous);
  });
  if (hasPositional) return { argv: input.argv };

  const workspaceRoot = resolve(input.cwd);
  const judgeInput = join(workspaceRoot, WORKSPACE_CONFIG_PATHS.judgeInput);
  const evidenceManifest = join(workspaceRoot, WORKSPACE_CONFIG_PATHS.evidenceManifest);

  if (!(await exists(judgeInput))) {
    return {
      failure:
        `No ${WORKSPACE_CONFIG_PATHS.judgeInput} in this workspace.\n` +
        `Run 'normproof init' to generate one, or pass an input document explicitly.`
    };
  }
  if (!(await exists(evidenceManifest))) {
    return {
      failure:
        `Found ${WORKSPACE_CONFIG_PATHS.judgeInput} but no ${WORKSPACE_CONFIG_PATHS.evidenceManifest}.\n` +
        `A judgement needs both: one declares the task, the other declares what evidence to collect.`
    };
  }

  return {
    argv: [
      judgeInput,
      join(workspaceRoot, WORKSPACE_CONFIG_PATHS.outputDir),
      "--evidence-manifest",
      evidenceManifest,
      ...input.argv
    ]
  };
}

/**
 * Where a generated pack lives for this workspace, or null when the workspace names a shipped pack.
 *
 * The profile loader resolves `<root>/norm-packs/<id>/profile.json` and throws when that root has no
 * `norm-packs` directory rather than falling back, so which root applies has to be decided before the
 * call rather than discovered by failing.
 */
export async function workspaceProfileRoot(cwd: string): Promise<string | null> {
  const configDir = join(resolve(cwd), WORKSPACE_CONFIG_DIR);
  return (await exists(join(configDir, "norm-packs"))) ? configDir : null;
}
