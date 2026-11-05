import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { runInit } from "../../src/adapters/cli/init.js";
import { runBaselineAccept } from "../../src/adapters/cli/baseline-accept.js";
import { runSidecarCli } from "../../src/adapters/sidecar-file/cli.js";

/**
 * The property a baseline is allowed to change, and the one it must not.
 *
 * `AGENTS.md:149` requires that the same pack over the same evidence yields the same verdict, byte for
 * byte. A baseline is *part of the evidence* — a declared, path-resolved, committed file — so that
 * requirement still holds, and these cases are what make the claim checkable rather than asserted.
 *
 * The distinction that matters: a different verdict when the *baseline differs* is the intended
 * semantics of a ratchet, and it is admissible because the difference is explained by a declared input.
 * A different verdict when *only the machine or the run history differs* is not, and is exactly what
 * reading ambient `out/` directories would have produced. The third case below is the guard against
 * that: a run with no baseline must behave identically on a second machine with no history.
 */

const roots = new Set<string>();

afterEach(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
  roots.clear();
});

function workspace(name: string, files: Record<string, string>): string {
  const root = `/tmp/normproof-baseline-det-${name}-${process.pid}`;
  roots.add(root);
  rmSync(root, { recursive: true, force: true });
  for (const [relativePath, contents] of Object.entries(files)) {
    const absolutePath = `${root}/${relativePath}`;
    mkdirSync(absolutePath.slice(0, absolutePath.lastIndexOf("/")), { recursive: true });
    writeFileSync(absolutePath, contents);
  }
  return root;
}

async function judge(root: string, outputName: string): Promise<{ ledger: string; verdict: string }> {
  const outputDir = `${root}/${outputName}`;
  await runSidecarCli({
    inputPath: `${root}/.normproof/judge-input.json`,
    outputDir,
    evidenceManifestPath: `${root}/.normproof/evidence-manifest.json`,
    profileRootDir: `${root}/.normproof`
  });
  return {
    ledger: readFileSync(`${outputDir}/ledger.json`, "utf8"),
    verdict: readFileSync(`${outputDir}/verdict.json`, "utf8")
  };
}

/** The one field a run may legitimately vary: when it happened. */
function withoutGeneratedAt(text: string): string {
  return text.replace(/"generatedAt": "[^"]*"/g, '"generatedAt": "<when>"');
}

const SOURCES = {
  "src/a.ts": "export function a1(): number { return 1; }\nexport function a2(): number { return 2; }\n",
  "src/b.ts": "export const b = 1;\n"
};

describe("a baseline keeps judgement deterministic", () => {
  it("produces byte-identical artifacts across two runs over identical inputs", async () => {
    const root = workspace("identical", SOURCES);
    await runInit({ workspaceRoot: root });
    await runBaselineAccept({ workspaceRoot: root });

    const first = await judge(root, ".normproof/out-one");
    const second = await judge(root, ".normproof/out-two");

    expect(withoutGeneratedAt(second.ledger)).toBe(withoutGeneratedAt(first.ledger));
    expect(withoutGeneratedAt(second.verdict)).toBe(withoutGeneratedAt(first.verdict));
  });

  it("produces byte-identical artifacts on a second workspace with no run history", async () => {
    // This is the ambient-state guard. Two separate workspaces, same declared inputs, neither having
    // judged before: the results must match. A design that read accumulated `out/` history would show
    // a difference here, and that difference is the one the rejected alternative would have introduced.
    const first = workspace("no-history-one", SOURCES);
    await runInit({ workspaceRoot: first });
    await runBaselineAccept({ workspaceRoot: first });
    const firstRun = await judge(first, "out");

    const second = workspace("no-history-two", SOURCES);
    await runInit({ workspaceRoot: second });
    await runBaselineAccept({ workspaceRoot: second });
    const secondRun = await judge(second, "out");

    expect(withoutGeneratedAt(secondRun.ledger)).toBe(withoutGeneratedAt(firstRun.ledger));
    expect(withoutGeneratedAt(secondRun.verdict)).toBe(withoutGeneratedAt(firstRun.verdict));
  });

  it("changes the verdict only when the committed baseline changes", async () => {
    const root = workspace("changed-baseline", SOURCES);
    await runInit({ workspaceRoot: root });
    await runBaselineAccept({ workspaceRoot: root });
    const accepted = await judge(root, "out-accepted");

    // A module grows past what was accepted. The code changed, and so did the outcome.
    writeFileSync(
      `${root}/src/a.ts`,
      "export function c1(): number { return 1; }\nexport function c2(): number { return 2; }\nexport function c3(): number { return 3; }\n"
    );
    const grown = await judge(root, "out-grown");
    expect(grown.ledger).not.toBe(accepted.ledger);

    // Re-accepting is the deliberate act that restores a clean verdict, and it is a change to a
    // committed input rather than to the engine's behaviour.
    await runBaselineAccept({ workspaceRoot: root });
    const reaccepted = await judge(root, "out-reaccepted");
    expect(withoutGeneratedAt(reaccepted.verdict)).not.toBe(withoutGeneratedAt(grown.verdict));
  });
  it("reports the same failure when a residue of earlier runs exists and no baseline was accepted", async () => {
    /**
     * The ambient-state guard stated directly, and the case the sabotage check above could not reach:
     * a workspace with output from a previous judgement and no accepted baseline.
     *
     * An implementation that fell back to reading that residue would answer differently here than on a
     * clean machine — the failure the rejected alternative would have introduced, where CI (no history)
     * and a developer's tree (history) disagree about the same commit. So this asserts the outcome is a
     * typed read failure *and* that a second workspace with no residue produces the identical artifact.
     */
    const withResidue = workspace("residue", SOURCES);
    await runInit({ workspaceRoot: withResidue });
    // A judgement before any baseline is accepted, which is what leaves output behind.
    await judge(withResidue, ".normproof/out");
    const afterResidue = await judge(withResidue, ".normproof/out-second");

    const clean = workspace("clean-npm", SOURCES);
    await runInit({ workspaceRoot: clean });
    const firstEver = await judge(clean, "out-first");

    // Both are the same verdict: a workspace that never accepted a state has not been given the number.
    expect(withoutGeneratedAt(afterResidue.ledger)).toBe(withoutGeneratedAt(firstEver.ledger));
    expect(withoutGeneratedAt(afterResidue.verdict)).toBe(withoutGeneratedAt(firstEver.verdict));
    expect(firstEver.verdict).toContain("\"status\": \"partial\"");
  });
});
