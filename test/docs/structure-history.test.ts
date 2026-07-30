import { access, readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("structure documentation", () => {
  it("keeps the active structure document current and points to historical detail", async () => {
    const structure = await readFile("STRUCTURE.md", "utf8");
    for (const heading of ["## Directory Purpose", "## Dependency Direction", "## Public Artifact Names", "## Stable Structure Rules", "## Current Structure Inventory"]) expect(structure).toContain(heading);
    expect(structure).toContain("docs/archive/implementation-history/structure/");
    expect(structure).not.toContain("## Preserved structure history");
    for (const entry of [
      "`src/core`: 9",
      "`src/contracts/proof/project-development-feedback`: 9",
      "`src/runtime/agent-delivery`: 9",
      "`src/runtime/repair-control`: 15",
      "`src/adapters/cli-supervisor/repair-control`: at most 6",
      "evidence/verification-runs.json",
      "repair-plan.json",
      "test/benchmark/summary.json",
      "test/benchmark/report.md",
      "test/benchmark/cross-domain/summary.json",
      "test/benchmark/cross-domain/report.md"
    ]) expect(structure).toContain(entry);
  });

  it("keeps structure history discoverable from the implementation-history index", async () => {
    const [index, history] = await Promise.all([
      readFile("docs/archive/implementation-history/README.md", "utf8"),
      readFile("docs/archive/implementation-history/structure/README.md", "utf8")
    ]);
    expect(index).toContain("structure/README.md");
    expect(history).toContain("Structure history");
    await expect(access("docs/archive/implementation-history/structure/README.md")).resolves.toBeUndefined();
  });

  it("keeps documentation hierarchy separate from completed records", async () => {
    const status = await readFile("docs/DOCS_STATUS.md", "utf8");
    expect(status).toContain("## Active hierarchy");
    expect(status).toContain("Completed task files are historical records");
    for (const entry of ["AGENTS.md", "GOAL.md", "task input only while it describes the current repository task", "Completed task files are historical records, not permanent implementation truth", "README.md", "STRUCTURE.md", "docs/architecture/NER_ARCHITECTURE.md", "docs/architecture/current-implementation-system-map.md", "docs/architecture/normproof-v2-plan/", "docs/runbooks/internal-supervisor.md", "Code and tests are executable truth", "## Compatibility maintenance", "## Archive", "verdict.json", "ledger.json", "process records"]) expect(status).toContain(entry);
    expect(status).toContain("implemented, planned, and unsupported transport capabilities");
    expect(status).toContain("operator runbook must describe planned terminal behavior as unavailable");
    const manifestPath = "docs/archive/obsolete-planning-2026-06/norm_proof_detachable_harness_docs";
    const manifest = JSON.parse(await readFile(`${manifestPath}/manifest.json`, "utf8")) as { files?: string[] };
    for (const file of manifest.files ?? []) await expect(access(`${manifestPath}/${file}`)).resolves.toBeUndefined();
    for (const path of ["docs/compatibility/README.md", "docs/compatibility/project-development/README.md", "docs/research/README.md", "docs/research/normative-agent-runtime/README.md", "docs/research/norm-engineering-runtime/README.md", "docs/archive/implementation-history/superpowers/plans", "docs/archive/implementation-history/superpowers/specs"]) await expect(access(path)).resolves.toBeUndefined();
    await expect(access("docs/superpowers")).rejects.toBeDefined();
    await expect(access("docs/architecture/norm_engineering_runtime")).rejects.toBeDefined();
    await expect(access("docs/architecture/norm_agent_innovation_docs_with_plan")).rejects.toBeDefined();
  });
});
