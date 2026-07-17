import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const paths = {
  readme: "README.md",
  structure: "STRUCTURE.md",
  systemMap: "docs/architecture/current-implementation-system-map.md",
  product: "docs/architecture/normproof-v2-plan/01-product-definition.md",
  supervisor: "docs/architecture/normproof-v2-plan/03-terminal-agent-supervisor.md",
  plan: "docs/architecture/normproof-v2-plan/06-development-plan.md",
  runbook: "docs/runbooks/internal-supervisor.md"
} as const;

async function documents() {
  const entries = await Promise.all(
    Object.entries(paths).map(async ([name, path]) => [name, await readFile(path, "utf8")] as const)
  );
  return Object.fromEntries(entries) as Record<keyof typeof paths, string>;
}

describe("current Supervisor capability consistency", () => {
  it("keeps command, durable state, restoration, and proof boundaries aligned", async () => {
    const docs = await documents();

    expect(docs.structure).toContain("typed Supervisor operation");
    expect(docs.structure).toContain("structured-input/file-reader.ts");
    expect(docs.structure).toContain("protocol-specific validation");

    for (const text of [docs.readme, docs.systemMap, docs.product, docs.supervisor, docs.plan, docs.runbook]) {
      expect(text).toContain("current internal entry");
      expect(text).toContain("future stable command direction");
      expect(text).toContain("verdict.json");
      expect(text).toContain("ledger.json");
    }

    for (const text of [docs.systemMap, docs.product, docs.supervisor, docs.plan, docs.runbook]) {
      expect(text).toMatch(/does not\s+execute intents by itself/);
      expect(text).toMatch(/one exact\s+intent/);
      expect(text).toMatch(/repair-result,\s+reconciliation, and\s+completion-claim records/);
      expect(text).toMatch(/read-only\s+durable\s+projection\s+refresh/);
      expect(text).toContain("run-mutation finalization");
    }
  });
});
