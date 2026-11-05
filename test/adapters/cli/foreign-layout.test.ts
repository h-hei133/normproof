import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { WORKSPACE_CONFIG_PATHS } from "../../../src/contracts/base/workspace-config.js";
import { runSidecarCli } from "../../../src/adapters/sidecar-file/cli.js";
import { runInit } from "../../../src/adapters/cli/init.js";
import { runBaselineAccept } from "../../../src/adapters/cli/baseline-accept.js";

/**
 * `init` then `judge`, on a workspace whose layout is not this repository's.
 *
 * This is the whole non-expert path in two calls, and the reason it is asserted end to end rather than
 * per unit: the failure it guards against is a generated configuration that each validator accepts and
 * the judge cannot use. Nothing short of running the judge over the generated files would catch that.
 *
 * The fixture also carries a real dependency cycle, because a verdict that merely reaches `not_proven`
 * proves very little. What has to hold is that the failure names the cycle — the paths in *this*
 * workspace — and reports it as a rule that was refuted rather than as evidence that is missing.
 */

type Verdict = {
  status: string;
  obligations: { id: string; status: string; reason: string }[];
};

/** The artifact the completion gate reads. With the cycle rule now advisory, refuted cycles surface in the ledger's proof gaps rather than the blocking list — asserted there instead. */
type LedgerGaps = {
  proofGaps: { obligationId: string; kind: string; reason: string }[];
};

const workspaces = new Set<string>();

afterEach(async () => {
  await Promise.all([...workspaces].map((root) => rm(root, { recursive: true, force: true })));
  workspaces.clear();
});

async function workspace(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "normproof-foreign-"));
  workspaces.add(root);
  for (const [relativePath, contents] of Object.entries(files)) {
    const absolutePath = join(root, relativePath);
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, contents, "utf8");
  }
  return root;
}

/** Runs the judge exactly as the `judge` subcommand does: generated input, manifest, and pack root. */
async function judge(root: string): Promise<{
  exitCode: number;
  verdict: Verdict;
  ledger: LedgerGaps;
}> {
  const outputDir = join(root, WORKSPACE_CONFIG_PATHS.outputDir);
  const run = await runSidecarCli({
    cwd: root,
    inputPath: WORKSPACE_CONFIG_PATHS.judgeInput,
    outputDir,
    evidenceManifestPath: WORKSPACE_CONFIG_PATHS.evidenceManifest,
    profileRootDir: ".normproof"
  });

  expect(run.result.errors, JSON.stringify(run.result.errors)).toEqual([]);
  const [verdict, ledgerRaw] = await Promise.all([
    readFile(join(outputDir, "verdict.json"), "utf8"),
    readFile(join(outputDir, "ledger.json"), "utf8")
  ]);
  return {
    exitCode: run.exitCode,
    verdict: JSON.parse(verdict) as Verdict,
    ledger: JSON.parse(ledgerRaw) as LedgerGaps
  };
}

describe("generated configuration on a foreign layout", () => {
  it("judges a project whose directories are not this repository's", async () => {
    const root = await workspace({
      "lib/api/handler.ts": "import { format } from '../shared/format.js';\nexport const handle = format;\n",
      "lib/shared/format.ts": "export const format = (value: string): string => value;\n",
      "package.json": "{\"name\":\"foreign\"}\n"
    });

    await runInit({ workspaceRoot: root });
    // The lifecycle's second step. A generated ceiling compares against what the workspace accepted,
    // so a workspace with no accepted state reports a read failure rather than guessing — which is a
    // judgement, but not the one this test is about.
    await runBaselineAccept({ workspaceRoot: root });
    const { exitCode, verdict } = await judge(root);

    // A verdict, not an error. Exit 0 is proven or advisory-only; either is a judgement.
    expect(exitCode).toBe(0);
    expect(verdict.status === "proven" || verdict.status === "partial").toBe(true);
    expect(verdict.obligations.length).toBeGreaterThan(0);
    for (const obligation of verdict.obligations) {
      expect(obligation.status, obligation.id).toBe("satisfied");
    }
  });

  it("reports a refuted rule as refuted, naming the paths in this workspace", async () => {
    const root = await workspace({
      "lib/api/handler.ts": "import { shared } from '../shared/format.js';\nexport const handle = shared;\n",
      "lib/shared/format.ts": "import { handle } from '../api/handler.js';\nexport const shared = handle;\n",
      "package.json": "{\"name\":\"cyclic\"}\n"
    });

    await runInit({ workspaceRoot: root });
    const { verdict, ledger } = await judge(root);

    const cycle = verdict.obligations.find((obligation) => obligation.id === "source_graph_is_acyclic");
    expect(cycle, JSON.stringify(verdict.obligations.map((o) => o.id))).toBeDefined();
    expect(cycle?.status).toBe("failed");

    // Refuted, not undecidable. The module graph was collected, so asking for it again is not a repair
    // path. With the cycle rule advisory, the refutation surfaces as a proof gap in the ledger — the
    // artifact CI reads — rather than in the blocking list.
    const gap = (ledger.proofGaps ?? []).find(
      (candidate) => candidate.obligationId === "source_graph_is_acyclic"
    );
    expect(gap).toBeDefined();
    expect(gap?.kind).toBe("contradictory_evidence");

    // The reason names real files in this fixture, which is what makes the denial actionable.
    for (const named of [gap?.reason ?? "", cycle?.reason ?? ""]) {
      expect(named).toContain("lib/api/handler.ts");
      expect(named).toContain("lib/shared/format.ts");
    }
  });

  it("reports absent evidence as undecidable rather than refuted", async () => {
    const root = await workspace({
      "lib/one.ts": "export const one = 1;\n",
      "lib/two.ts": "export const two = 2;\n",
      "package.json": "{\"name\":\"vanishing\"}\n"
    });
    await runInit({ workspaceRoot: root });

    // The manifest keeps naming a source set the workspace no longer has. That is the other outcome —
    // the rule could not be decided at all — and it must name what to produce.
    await rm(join(root, "lib"), { recursive: true, force: true });
    await mkdir(join(root, "lib"), { recursive: true });

    const { exitCode, verdict } = await judge(root);
    const ceiling = verdict.obligations.find(
      (obligation) => obligation.id === "declared_functions_within_module_ceiling"
    );

    expect(exitCode).toBe(0);
    // The accepted baseline was never supplied. Vanishing source must not turn it into a success.
    expect(ceiling?.status).toBe("missing");
    expect(ceiling?.reason).toMatch(/missing|not present|could not be read/i);
    expect(verdict.obligations.map((obligation) => obligation.id)).not.toContain("source_volume_within_ceiling");
    expect(verdict.status === "proven" || verdict.status === "partial").toBe(true);
  });
});
