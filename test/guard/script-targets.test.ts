import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard test ensuring every path named in package.json scripts resolves on the filesystem.
 *
 * This retires the whole class of defects where a script points at a removed or renamed module.
 */

describe("package.json script targets guard", () => {
  it("verifies that every src/, test/, and scripts/ path in package.json resolves", async () => {
    const packageJsonRaw = await readFile(join(process.cwd(), "package.json"), "utf8");
    const pkg = JSON.parse(packageJsonRaw) as {
      scripts?: Record<string, string>;
      bin?: Record<string, string> | string;
    };

    const scriptEntries = Object.entries(pkg.scripts ?? {});
    expect(scriptEntries.length).toBeGreaterThan(0);

    const pathRegex = /\b(?:src|test|scripts)\/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+\b/g;
    const pathsToVerify = new Set<string>();

    for (const [, scriptCommand] of scriptEntries) {
      const matches = scriptCommand.match(pathRegex) ?? [];
      for (const m of matches) {
        pathsToVerify.add(m);
      }
    }

    // Also check bin entry if present
    if (typeof pkg.bin === "string") {
      pathsToVerify.add(pkg.bin.replace(/^\.\//, ""));
    } else if (pkg.bin && typeof pkg.bin === "object") {
      for (const binPath of Object.values(pkg.bin)) {
        pathsToVerify.add(binPath.replace(/^\.\//, ""));
      }
    }

    expect(pathsToVerify.size).toBeGreaterThan(5);

    const missingPaths: string[] = [];
    for (const relativePath of pathsToVerify) {
      // dist paths might be checked post-build; here we check source/test/scripts paths
      if (relativePath.startsWith("dist/")) continue;
      try {
        await stat(join(process.cwd(), relativePath));
      } catch {
        missingPaths.push(relativePath);
      }
    }

    expect(missingPaths).toEqual([]);
  });
});
