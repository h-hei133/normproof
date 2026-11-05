import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { captureConfigSources } from "../../src/adapters/sidecar-file/config-sources.js";
import { CONFIG_SOURCE_LIMITS } from "../../src/contracts/proof/canonical-records.js";
import { collectConfigConsumers } from "../../src/engine/proof/expression/config-consumers.js";
import { CONFIG_CORPUS, runConfigCase } from "../experiment/config-consumers.js";

const temporary: string[] = [];
async function workspace() {
  await mkdir(resolve(".tmp"), { recursive: true });
  const root = await mkdtemp(resolve(".tmp/config-consumers-"));
  temporary.push(root);
  return root;
}
afterEach(async () => { for (const root of temporary.splice(0)) await rm(root, { recursive: true, force: true }); });

describe("bounded configuration source capture", () => {
  it("relocates a tracked fixture without changing canonical records or verdict", async () => {
    const root = await workspace();
    await cp(resolve(CONFIG_CORPUS, "positive"), root, { recursive: true });
    const original = await runConfigCase(resolve(CONFIG_CORPUS, "positive"));
    const relocated = await runConfigCase(root);
    expect(relocated).toEqual(original);
    const captured = await captureConfigSources(root);
    if (captured.status !== "captured") throw new Error(captured.status);
    expect(Object.keys(captured.observation.sources)).toEqual(["readers.spec.ts", "readers.ts", "runtime-config.ts"]);
    expect(Object.values(captured.observation.sources).every(hash => /^sha256:[a-f0-9]{64}$/.test(hash))).toBe(true);
  });

  it("returns missing for an absent root, without source records", async () => {
    const result = await captureConfigSources(resolve(await workspace(), "absent"));
    expect(result.status).toBe("missing");
    expect(result).not.toHaveProperty("sources");
  });

  it("rejects a symbolic link even when its target stays inside the capture root", async () => {
    const root = await workspace();
    await writeFile(resolve(root, "target.ts"), "export const value = 1;");
    await symlink("target.ts", resolve(root, "link.ts"));
    expect((await captureConfigSources(root)).status).toBe("denied");
  });

  it("rejects invalid UTF-8 rather than converting it into parseable replacement text", async () => {
    const root = await workspace();
    await writeFile(resolve(root, "runtime-config.ts"), Buffer.from([0xff]));
    expect((await captureConfigSources(root)).status).toBe("invalid");
  });

  it("bounds individual files and the aggregate capture without publishing partial sources", async () => {
    const root = await workspace();
    await writeFile(resolve(root, "large.ts"), " ".repeat(CONFIG_SOURCE_LIMITS.fileBytes + 1));
    expect((await captureConfigSources(root)).status).toBe("oversized");
    await rm(resolve(root, "large.ts"));
    for (let i = 0; i < 5; i++) await writeFile(resolve(root, `part-${i}.ts`), " ".repeat(CONFIG_SOURCE_LIMITS.fileBytes));
    const result = await captureConfigSources(root);
    expect(result.status).toBe("oversized");
    expect(result).not.toHaveProperty("sources");
  });

  it("bounds path count before admitting any source set", async () => {
    const root = await workspace();
    for (let i = 0; i <= CONFIG_SOURCE_LIMITS.files; i++) await writeFile(resolve(root, `part-${i}.ts`), "");
    expect((await captureConfigSources(root)).status).toBe("oversized");
  });

  it("an empty successful traversal is a missing declaration, not a clean empty relation", async () => {
    const captured = await captureConfigSources(await workspace());
    if (captured.status !== "captured") throw new Error(captured.status);
    expect(collectConfigConsumers(captured.sources, "runtime-config.ts")).toMatchObject({ status: "missing", reason: "config_declaration_file_missing" });
  });
});
