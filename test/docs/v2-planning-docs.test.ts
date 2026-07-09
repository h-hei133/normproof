import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const PACKAGE_DIR = "docs/architecture/normproof-v2-planning-docs";
const MANIFEST_PATH = join(PACKAGE_DIR, "manifest.json");
const INDEX_PATH = join(PACKAGE_DIR, "INDEX.md");
const MASTER_PLAN_PATH = join(PACKAGE_DIR, "00-v2-master-plan.md");
const PRODUCT_DEFINITION_PATH = join(PACKAGE_DIR, "01-product-definition.md");
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const README_PATH = "README.md";
const STRUCTURE_PATH = "STRUCTURE.md";

const EXPECTED_PACKAGE_DOCUMENTS = [
  "00-v2-master-plan.md",
  "01-product-definition.md",
  "02-version-roadmap-v1-0-to-v1-100.md",
  "03-cli-supervisor-attach-design.md",
  "04-checkpoint-protocol.md",
  "05-agent-json-protocol.md",
  "06-observation-verification-evidence.md",
  "07-gate-repair-loop.md",
  "08-domain-profiles.md",
  "09-implementation-phases-and-tests.md",
  "10-v1-to-v2-migration.md",
  "11-risks-non-goals-decision-log.md",
  "INDEX.md"
] as const;

async function readText(path: string): Promise<string> {
  return readFile(path, "utf8");
}

async function expectFileExists(path: string): Promise<void> {
  await expect(access(path), path).resolves.toBeUndefined();
}

describe("v2 planning docs direction lock", () => {
  it("publishes a complete v2 planning documentation package", async () => {
    const manifestText = await readText(MANIFEST_PATH);
    const manifest = JSON.parse(manifestText) as {
      package: string;
      documents: string[];
    };

    expect(manifest.package).toBe("normproof-v2-planning-docs");
    expect(manifest.documents).toEqual([...EXPECTED_PACKAGE_DOCUMENTS]);

    for (const documentName of EXPECTED_PACKAGE_DOCUMENTS) {
      await expectFileExists(join(PACKAGE_DIR, documentName));
    }
    await expectFileExists(MANIFEST_PATH);
  });

  it("locks the CLI-first direction and main entry as planned, not implemented", async () => {
    const index = await readText(INDEX_PATH);
    const masterPlan = await readText(MASTER_PLAN_PATH);
    const productDefinition = await readText(PRODUCT_DEFINITION_PATH);
    const systemMap = await readText(SYSTEM_MAP_PATH);
    const readme = await readText(README_PATH);
    const structure = await readText(STRUCTURE_PATH);

    expect(index).toContain(
      "CLI-first proof sidecar and agent supervisor for norm-governed development workflows."
    );
    expect(productDefinition).toContain(
      "NormProof is a CLI-first proof sidecar and agent supervisor for norm-governed development workflows."
    );
    expect(index).toContain("np attach <agent-cli>");
    expect(masterPlan).toContain("np attach <agent-cli>");
    expect(productDefinition).toContain("np attach <agent-cli>");

    for (const surface of [systemMap, readme, structure]) {
      expect(surface).toContain("docs/architecture/normproof-v2-planning-docs");
      expect(surface).toContain("CLI-first proof sidecar and agent supervisor");
      expect(surface).toContain("np attach <agent-cli>");
      expect(surface).toContain("planned direction");
      expect(surface).toContain("not an implemented active supervisor");
    }
  });

  it("locks proof truth surfaces and non-truth checkpoint, repair, preview, and metadata", async () => {
    const masterPlan = await readText(MASTER_PLAN_PATH);

    expect(masterPlan).toContain("`verdict.json`");
    expect(masterPlan).toContain("`ledger.json`");
    expect(masterPlan).toContain(
      "最终仍然只由 `verdict.json` 和 `ledger.json` 表示 proof truth。checkpoint、repair packet、context summary、preview result 都不是 proof truth。"
    );
    expect(masterPlan).toContain("把 metadata 当 proof evidence");
  });

  it("keeps package document titles aligned with the planning package roles", async () => {
    const index = await readText(INDEX_PATH);

    for (const requiredText of [
      "00-v2-master-plan.md",
      "01-product-definition.md",
      "02-version-roadmap-v1-0-to-v1-100.md",
      "03-cli-supervisor-attach-design.md",
      "04-checkpoint-protocol.md",
      "05-agent-json-protocol.md",
      "06-observation-verification-evidence.md",
      "07-gate-repair-loop.md",
      "08-domain-profiles.md",
      "09-implementation-phases-and-tests.md",
      "10-v1-to-v2-migration.md",
      "11-risks-non-goals-decision-log.md"
    ]) {
      expect(index).toContain(requiredText);
    }
  });
});
