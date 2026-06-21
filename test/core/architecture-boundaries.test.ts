import { describe, it } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

async function getFilesRecursively(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const res = join(dir, entry.name);
      return entry.isDirectory() ? getFilesRecursively(res) : res;
    })
  );
  return files.flat().filter((f) => f.endsWith(".ts"));
}

describe("architecture boundary tests", () => {
  it("enforces layer ownership and forbidden imports", async () => {
    const srcRoot = resolve("src");

    const coreFiles = await getFilesRecursively(join(srcRoot, "core"));
    const contractsFiles = await getFilesRecursively(join(srcRoot, "contracts"));
    const manifestFiles = await getFilesRecursively(join(srcRoot, "manifest"));
    const engineFiles = await getFilesRecursively(join(srcRoot, "engine"));
    const utilsFiles = await getFilesRecursively(join(srcRoot, "utils"));
    const adaptersFiles = await getFilesRecursively(join(srcRoot, "adapters"));

    const checkForbiddenImport = async (file: string, forbiddenRegex: RegExp, message: string) => {
      const content = await readFile(file, "utf8");
      const imports = content.split("\n").filter(line => line.startsWith("import "));
      for (const imp of imports) {
        if (forbiddenRegex.test(imp)) {
          throw new Error(`${file} violates import boundary: ${message} (found: ${imp})`);
        }
      }
    };

    // Core must not import adapters
    for (const f of coreFiles) {
      await checkForbiddenImport(f, /from\s+["']\.\.\/adapters\b/g, "Core must not import adapters");
    }

    // Contracts must not import adapters
    for (const f of contractsFiles) {
      await checkForbiddenImport(f, /from\s+["']\.\.\/adapters\b/g, "Contracts must not import adapters");
    }

    // Manifest must not import adapters
    for (const f of manifestFiles) {
      await checkForbiddenImport(f, /from\s+["']\.\.\/adapters\b/g, "Manifest must not import adapters");
    }

    // Engine must not import adapters
    for (const f of engineFiles) {
      await checkForbiddenImport(f, /from\s+["']\.\.\/adapters\b/g, "Engine must not import adapters");
    }

    // norm-engine.ts must not import individual closure modules directly
    const normEnginePath = join(srcRoot, "engine", "norm-engine.ts");
    await checkForbiddenImport(
      normEnginePath,
      /import\s+.*from\s+["']\.\/closures\/(presence|final-answer|verification|mutation|package-scripts)\.js["']/g,
      "norm-engine.ts must not import individual closure implementation modules directly"
    );

    // Utils must not import product-semantic modules (core, engine, manifest, adapters, policy)
    for (const f of utilsFiles) {
      await checkForbiddenImport(f, /from\s+["']\.\.\/(core|engine|manifest|adapters|policy)\b/g, "Utils must not import product-semantic modules");
    }

    // Adapters must not import internal proof helper files when a public runtime or core API exists
    for (const f of adaptersFiles) {
      await checkForbiddenImport(f, /from\s+["']\.\.\/\.\.\/(core|contracts)\/.*_internal\b/g, "Adapters must not import internal proof helpers");
    }
  });
});
