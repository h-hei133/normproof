import { readFile, rename, rm, symlink, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { runBaselineAccept, runBaselineAcceptCommand } from "../../../src/adapters/cli/baseline-accept.js";
import { baselineText, baselineWorkspace, functionSource, judgeBaseline, readAccepted } from "./baseline-fixture.js";
import { collectEvidence } from "../../../src/adapters/sidecar-file/evidence-collector.js";
import { readBaseline } from "../../../src/engine/proof/expression/evidence-readers.js";
import { validateEvidenceManifest } from "../../../src/contracts/sidecar/evidence-manifest-contracts.js";

const roots: string[] = [];
async function workspace() { const root = await baselineWorkspace(); roots.push(root); return root; }
afterEach(async () => { for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true }); });

describe("module baseline acceptance", () => {
  it("ratchets each path, reports deletion and rename migration, and replays identical bytes", async () => {
    const root = await workspace();
    const initial = await runBaselineAccept({ workspaceRoot: root });
    expect(initial).toMatchObject({ version: 2, status: "written", mutation: "written" });
    const first = await baselineText(root);
    expect(JSON.parse(first)).toEqual({
      version: 2, values: { moduleEdgeCount: 0, declaredFunctionCount: 24 },
      moduleFunctionSeed: 20, moduleFunctionCeilings: { "src/a.ts": 24, "src/b.ts": 3 }
    });
    const atAccepted = await judgeBaseline(root);
    expect(atAccepted.obligation.status).toBe("satisfied");
    await writeFile(root + "/src/a.ts", functionSource(25));
    const growth = await judgeBaseline(root);
    expect(growth.obligation).toMatchObject({ status: "failed" });
    expect(growth.obligation.reason).toContain("src/a.ts");
    expect(growth.obligation.reason).toContain("ceiling of 24");
    await writeFile(root + "/src/a.ts", functionSource(24));
    await writeFile(root + "/src/b.ts", functionSource(4));
    expect((await judgeBaseline(root)).obligation.status).toBe("satisfied");
    await writeFile(root + "/src/b.ts", functionSource(21));
    expect((await judgeBaseline(root)).obligation.status).toBe("failed");
    await writeFile(root + "/src/b.ts", functionSource(3));
    await rm(root + "/src/a.ts");
    const deleted = await judgeBaseline(root);
    expect(deleted.obligation.status).toBe("satisfied");
    const deletionAccept = await runBaselineAccept({ workspaceRoot: root });
    expect(deletionAccept).toMatchObject({ baselineMigration: {
      staleBaselineEntries: [{ module: "src/a.ts", reason: "absent_from_current_modules" }]
    } });
    const beforeRename = await baselineText(root);
    await rename(root + "/src/b.ts", root + "/src/renamed.ts");
    await writeFile(root + "/src/renamed.ts", functionSource(20));
    const newAtSeed = await judgeBaseline(root);
    expect(newAtSeed.obligation.status).toBe("satisfied");
    await writeFile(root + "/src/renamed.ts", functionSource(21));
    const newOverSeed = await judgeBaseline(root);
    expect(newOverSeed.obligation.status).toBe("failed");
    expect(newOverSeed.obligation.reason).toContain("ceiling of 20");
    await writeFile(root + "/src/renamed.ts", functionSource(3));
    const renameAccept = await runBaselineAccept({ workspaceRoot: root });
    expect(renameAccept).toMatchObject({ baselineMigration: {
      staleBaselineEntries: [{ module: "src/b.ts", reason: "absent_from_current_modules" }]
    } });
    const afterRename = await baselineText(root);
    const replay = await runBaselineAccept({ workspaceRoot: root });
    expect(replay).toMatchObject({ status: "replayed", mutation: "none" });
    expect(await baselineText(root)).toBe(afterRename);
    await writeFile(root + "/src/renamed.ts", functionSource(2));
    await runBaselineAccept({ workspaceRoot: root });
    expect((await readAccepted(root)).moduleFunctionCeilings["src/renamed.ts"]).toBe(2);
    if (process.env.BASELINE_ACCEPTANCE_OUTPUT) {
      console.log(JSON.stringify({ atAccepted, baseline: JSON.parse(first), growth, deleted,
        deletionAccept, beforeRename: JSON.parse(beforeRename), newAtSeed, newOverSeed,
        renameAccept, afterRename: JSON.parse(afterRename), replay, replayDiff: "" }, null, 2));
    }
  });

  it("counts resolved edges independently from unresolved lines and exposes typed legacy migration", async () => {
    const root = await workspace();
    await writeFile(root + "/src/a.ts", 'import { f0 } from "./b.js";\nimport x from "./missing.js";\n' + functionSource(24));
    const result = await runBaselineAccept({ workspaceRoot: root });
    expect(result).toMatchObject({ written: { moduleEdgeCount: 1 } });
    const manifest = validateEvidenceManifest(JSON.parse(await readFile(root + "/.normproof/evidence-manifest.json", "utf8")));
    const captured = await collectEvidence(manifest, root + "/.normproof");
    const graphId = manifest.entries.find(item => item.source.kind === "module-graph")!.id;
    expect(captured.moduleEdges[graphId]).toEqual([{ from: "src/a.ts", to: "src/b.ts", kind: "value" }]);
    expect(captured.fileSetListings[graphId]).toContain("unresolved: src/a.ts -> ./missing.js");
    // Isolate migration from graph failure: a clean workspace with only legacy baseline input stays partial.
    await writeFile(root + "/src/a.ts", functionSource(24));
    await writeFile(root + "/.normproof/baseline.json", JSON.stringify({ declaredFunctionCount: 24, sourceFileCount: 2, moduleEdgeCount: 1 }));
    const legacyCollected = await collectEvidence(manifest, root + "/.normproof");
    const typed = await readBaseline({
      inputs: { runId: "legacy-baseline", taskText: "inspect baseline", taskAllowsMutation: false, evidences: legacyCollected.evidences },
      reader: async pointer => ({ content: legacyCollected.fileSetListings[pointer.id] ?? null })
    }, "structure_baseline");
    expect(typed).toMatchObject({ status: "stale", kind: "baseline-migration", fromVersion: 1, toVersion: 2 });
    const legacyJudgement = await judgeBaseline(root);
    expect(legacyJudgement.obligation.status).toBe("failed");
    expect(legacyJudgement.obligation.reason).toContain("baseline-migration stale");
    expect(legacyJudgement.verdictStatus).toBe("partial");
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ baselineMigration: { fromVersion: 1, toVersion: 2 } });
    if (process.env.BASELINE_ACCEPTANCE_OUTPUT) console.log(JSON.stringify({
      moduleEdgeCount: "written" in result ? result.written.moduleEdgeCount : null,
      actualEdges: captured.moduleEdges[graphId], listing: captured.fileSetListings[graphId], typed, legacyJudgement
    }, null, 2));
  });

  it("records zero-function modules and preserves an explicitly changed seed", async () => {
    const root = await workspace();
    await writeFile(root + "/src/empty.ts", "export const value = 1;\n");
    await runBaselineAccept({ workspaceRoot: root });
    const baseline = await readAccepted(root);
    expect(baseline.moduleFunctionCeilings["src/empty.ts"]).toBe(0);
    baseline.moduleFunctionSeed = 7;
    await writeFile(root + "/.normproof/baseline.json", JSON.stringify(baseline));
    await runBaselineAccept({ workspaceRoot: root });
    expect((await readAccepted(root)).moduleFunctionSeed).toBe(7);
    await writeFile(root + "/src/empty.ts", functionSource(1));
    expect((await judgeBaseline(root)).obligation.status).toBe("satisfied");
    await writeFile(root + "/src/empty.ts", functionSource(8));
    expect((await judgeBaseline(root)).obligation.reason).toContain("ceiling of 7");
    await writeFile(root + "/src/new.ts", functionSource(8));
    expect((await judgeBaseline(root)).obligation.reason).toContain("ceiling of 7");
  });

  it("emits the versioned stale carrier as command JSON without creating a verdict", async () => {
    const root = await workspace();
    let stdout = "";
    const exit = await runBaselineAcceptCommand(["--json"], { stdout: { write: text => { stdout += text; } }, stderr: { write() {} } }, root);
    expect(exit).toBe(0);
    expect(JSON.parse(stdout)).toMatchObject({ version: 2, status: "written", baselineMigration: { staleBaselineEntries: [] } });
    await expect(readFile(root + "/.normproof/out/verdict.json")).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("preserves optional numeric measurements and refuses ambiguous sources", async () => {
    const root = await workspace();
    const path = root + "/.normproof/evidence-manifest.json";
    const manifest = JSON.parse(await readFile(path, "utf8"));
    manifest.entries.push({ id: "source_files", source: { kind: "file-set", pattern: "src/**/*.ts" } });
    await writeFile(path, JSON.stringify(manifest));
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ written: { sourceFileCount: 2, declaredFunctionCount: 24 } });
    manifest.entries.push({ id: "ambiguous_functions", source: { kind: "module-functions", pattern: "src/**/*.ts" } });
    await writeFile(path, JSON.stringify(manifest));
    const before = await baselineText(root);
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "failed", mutation: "none" });
    expect(await baselineText(root)).toBe(before);
  });

  it("reports a bounded parser location on refusal and preserves prior baseline bytes", async () => {
    const root = await workspace();
    await runBaselineAccept({ workspaceRoot: root });
    const before = await baselineText(root);
    await writeFile(root + "/src/a.ts", "const PRIVATE_SOURCE = ;\n");
    let stdout = "";
    const exit = await runBaselineAcceptCommand(["--json"], {
      stdout: { write: text => { stdout += text; } },
      stderr: { write() {} }
    }, root);
    expect(exit).toBe(1);
    expect(JSON.parse(stdout)).toMatchObject({
      version: 2, status: "failed", mutation: "none", evidenceFailureCause: "invalid",
      sourceDiagnostics: [{ path: "src/a.ts", line: 1, column: expect.any(Number), code: expect.any(Number) }]
    });
    expect(stdout).not.toContain("PRIVATE_SOURCE");
    expect(await baselineText(root)).toBe(before);
  });

  it("refuses failed evidence, foreign workspaces and symlinked baseline paths", async () => {
    const root = await workspace();
    await runBaselineAccept({ workspaceRoot: root });
    const before = await baselineText(root);
    const manifestPath = root + "/.normproof/evidence-manifest.json";
    const original = await readFile(manifestPath, "utf8");
    const manifest = JSON.parse(original);
    manifest.entries.push({ id: "missing_input", source: { kind: "file", path: "missing.txt" } });
    await writeFile(manifestPath, JSON.stringify(manifest));
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({
      status: "failed", mutation: "none", evidenceFailureCause: "missing"
    });
    expect(await baselineText(root)).toBe(before);
    manifest.workspace = "../..";
    await writeFile(manifestPath, JSON.stringify(manifest));
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "failed" });
    await writeFile(manifestPath, original);
    await rename(root + "/.normproof/baseline.json", root + "/saved.json");
    await symlink("../saved.json", root + "/.normproof/baseline.json");
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "failed" });
    expect(await readFile(root + "/saved.json", "utf8")).toBe(before);
  });
});
