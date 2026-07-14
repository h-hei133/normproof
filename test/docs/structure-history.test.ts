import { access, readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("structure documentation", () => {
  it("keeps the active structure document current and points to historical detail", async () => {
    const structure = await readFile("STRUCTURE.md", "utf8");
    for (const heading of ["## Directory Purpose", "## Dependency Direction", "## Public Artifact Names", "## Stable Structure Rules", "## Current Structure Inventory"]) expect(structure).toContain(heading);
    expect(structure).toContain("docs/archive/implementation-history/structure/");
    expect(structure).not.toContain("## Preserved structure history");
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
    await expect(access("docs/superpowers")).rejects.toBeDefined();
  });
});
