import { constants as fsConstants } from "node:fs";
import { access, cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { runSidecarCli } from "../../src/adapters/sidecar-file/cli.js";
import { WORKSPACE_CONFIG_PATHS } from "../../src/contracts/base/workspace-config.js";
import {
  COUNTER_EXAMPLES,
  validateCounterExamples,
  validateMutationPath,
  type CounterExample,
  type WorkspaceMutation
} from "./counter-examples.js";

/**
 * Does each obligation in this repository's pack actually have teeth?
 *
 * Sixteen of seventeen obligations report a firing count of zero on the only workspace they were written
 * for. That admits two readings — the repository complies, or the rule could never fail — and a firing
 * count cannot separate them, because both produce a zero. D5 calls firing counts mandatory
 * instrumentation for reading the three-arm experiment; this closes the gap in that instrument, because an
 * experiment where arm C shows no effect is unreadable if the norms could not have fired either way.
 *
 * The method is the negative control the firing count lacks: copy the workspace, apply a declared
 * violation, judge the copy, and require the obligation to notice. An obligation that stays satisfied under
 * its own declared violation is **vacuous**.
 *
 * Two properties make the result trustworthy rather than merely green:
 *
 * - **The baseline is measured first.** An obligation already failing on the unmutated copy cannot be
 *   tested this way, because "failed after mutation" would not have been caused by the mutation. Those are
 *   reported separately rather than counted as passes.
 * - **Only the paths the manifest names are copied.** The judge reads exactly the evidence its manifest
 *   declares, so copying more would slow every run without changing any verdict, and copying the repository
 *   wholesale would drag `node_modules` behind it.
 */

/** Workspace paths the repository's own evidence manifest reads, plus the configuration itself. */
const COPIED_PATHS: readonly string[] = Object.freeze([
  "AGENTS.md",
  "STRUCTURE.md",
  "docs/product-direction/INDEX.md",
  "src",
  "test/guard",
  WORKSPACE_CONFIG_PATHS.judgeInput,
  WORKSPACE_CONFIG_PATHS.evidenceManifest
]);

export type ObligationOutcome = {
  obligationId: string;
  /** Status on the unmutated copy. */
  baseline: string;
  /** Status once the declared violation is applied. */
  mutated: string;
  /**
   * What the mutation established.
   *
   * `has_teeth` — satisfied before, not satisfied after: the rule noticed its own declared violation.
   * `vacuous` — satisfied before and after: no declared workspace state makes it fail.
   * `already_failing` — not satisfied before, so this method cannot attribute the failure to the mutation.
   */
  verdict: "has_teeth" | "vacuous" | "already_failing";
  because: string;
  unreachableOperand?: string;
};

export type VacuityReport = {
  baselineVerdictStatus: string;
  obligationCount: number;
  hasTeeth: number;
  vacuous: number;
  alreadyFailing: number;
  outcomes: readonly ObligationOutcome[];
};

function contained(root: string, candidate: string): boolean {
  const path = relative(resolve(root), resolve(candidate));
  return path !== "" && !path.startsWith(`..${sep}`) && path !== ".." && !path.startsWith(sep);
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, fsConstants.R_OK);
    return true;
  } catch {
    return false;
  }
}

/** Copies the manifest-named paths into a fresh temporary workspace. */
async function copyWorkspace(repositoryRoot: string): Promise<string> {
  const workspaceRoot = await mkdtemp(join(tmpdir(), "normproof-vacuity-"));
  for (const path of COPIED_PATHS) {
    const from = join(repositoryRoot, path);
    if (!(await exists(from))) continue;
    const to = join(workspaceRoot, path);
    await mkdir(dirname(to), { recursive: true });
    await cp(from, to, { recursive: true });
  }
  return workspaceRoot;
}

async function applyMutations(
  workspaceRoot: string,
  mutations: readonly WorkspaceMutation[]
): Promise<void> {
  for (const mutation of mutations) {
    const target = join(workspaceRoot, validateMutationPath(mutation.path));
    // Belt and braces: the declaration was validated, and the resolved path is checked again here so a
    // symlink inside the copy cannot carry a write out of it.
    if (!contained(workspaceRoot, target)) {
      throw new Error(`mutation escaped the copied workspace: ${mutation.path}`);
    }
    if (mutation.kind === "delete") {
      await rm(target, { recursive: true, force: true });
      continue;
    }
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, mutation.content, "utf8");
  }
}

type JudgedWorkspace = {
  verdictStatus: string;
  statusByObligation: Readonly<Record<string, string>>;
};

/** Judges a copied workspace through the same entry a command or a hook uses. */
export async function judgeWorkspace(workspaceRoot: string): Promise<JudgedWorkspace> {
  const outputDir = join(workspaceRoot, "vacuity-out");
  const run = await runSidecarCli({
    cwd: workspaceRoot,
    inputPath: WORKSPACE_CONFIG_PATHS.judgeInput,
    outputDir,
    evidenceManifestPath: WORKSPACE_CONFIG_PATHS.evidenceManifest
  });
  if (run.result.errors.length > 0) {
    throw new Error(`judgement failed: ${JSON.stringify(run.result.errors)}`);
  }

  const verdict = JSON.parse(await readFile(join(outputDir, "verdict.json"), "utf8")) as {
    status: string;
    obligations: { id: string; status: string }[];
  };

  return {
    verdictStatus: verdict.status,
    statusByObligation: Object.fromEntries(verdict.obligations.map((o) => [o.id, o.status]))
  };
}

/**
 * Measures every declared counter-example and returns the report.
 *
 * Each obligation gets its own copy, because mutations must not compound: a deleted `src/runtime` would
 * change what a later layering rule can even see, and the result would measure the accumulation rather than
 * the rule.
 */
export async function measureVacuity(input: {
  repositoryRoot: string;
  declared?: readonly CounterExample[];
}): Promise<VacuityReport> {
  const declared = validateCounterExamples(input.declared ?? COUNTER_EXAMPLES);

  const baselineRoot = await copyWorkspace(input.repositoryRoot);
  let baseline: JudgedWorkspace;
  try {
    baseline = await judgeWorkspace(baselineRoot);
  } finally {
    await rm(baselineRoot, { recursive: true, force: true });
  }

  const outcomes: ObligationOutcome[] = [];
  for (const example of declared) {
    const workspaceRoot = await copyWorkspace(input.repositoryRoot);
    try {
      await applyMutations(workspaceRoot, example.mutations);
      const mutated = await judgeWorkspace(workspaceRoot);

      const before = baseline.statusByObligation[example.obligationId] ?? "absent";
      const after = mutated.statusByObligation[example.obligationId] ?? "absent";
      const verdict: ObligationOutcome["verdict"] = before !== "satisfied"
        ? "already_failing"
        : after === "satisfied" ? "vacuous" : "has_teeth";

      outcomes.push({
        obligationId: example.obligationId,
        baseline: before,
        mutated: after,
        verdict,
        because: example.because,
        ...(example.unreachableOperand !== undefined
          ? { unreachableOperand: example.unreachableOperand }
          : {})
      });
    } finally {
      await rm(workspaceRoot, { recursive: true, force: true });
    }
  }

  return {
    baselineVerdictStatus: baseline.verdictStatus,
    obligationCount: outcomes.length,
    hasTeeth: outcomes.filter((o) => o.verdict === "has_teeth").length,
    vacuous: outcomes.filter((o) => o.verdict === "vacuous").length,
    alreadyFailing: outcomes.filter((o) => o.verdict === "already_failing").length,
    outcomes
  };
}
