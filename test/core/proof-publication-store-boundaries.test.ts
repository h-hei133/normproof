import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const storeFiles = [
  "src/runtime/proof-publication-store/store.ts",
  "src/runtime/proof-publication-store/inspection.ts",
  "src/runtime/proof-publication-store/operations.ts",
  "src/runtime/proof-publication-store/paths.ts"
];

describe("proof publication store boundaries", () => {
  it("keeps the current record as the only proof publication commit point", async () => {
    const [store, inspection, paths] = await Promise.all([
      readFile(storeFiles[0]!, "utf8"),
      readFile(storeFiles[1]!, "utf8"),
      readFile(storeFiles[3]!, "utf8")
    ]);

    expect(paths).toContain('CURRENT_PROOF_PUBLICATION_PATH = "current-proof-publication.json"');
    expect(store).toMatch(/writeExclusiveSynced\(\s*input\.runRoot,\s*"current-proof-publication\.json"/u);
    expect(inspection).toContain("paths.current");
    expect(inspection).toContain("inspectCommittedDirectory");
    expect(store).not.toMatch(/writeExclusiveSynced\([^\n]*(?:verdict|ledger)[^\n]*paths\.current/iu);
  });

  it("accepts canonical evaluation input instead of caller-provided candidates", async () => {
    const store = await readFile(storeFiles[0]!, "utf8");
    expect(store).toContain("ConstructAuditedProofPublicationCandidateInput");
    expect(store).toContain("constructAuditedProofPublicationCandidate(input)");
    expect(store).not.toMatch(/publishProofPublication\(input:\s*\{[\s\S]{0,180}\bcandidate\s*:/u);
  });

  it("adds no Supervisor command, cleanup, retry, polling, timer, or process execution", async () => {
    const [sources, model, handler, actions] = await Promise.all([
      Promise.all(storeFiles.map((path) => readFile(path, "utf8"))),
      readFile("src/adapters/cli-supervisor/command/command-model.ts", "utf8"),
      readFile("src/adapters/cli-supervisor/command-handler.ts", "utf8"),
      readFile("src/adapters/cli-supervisor/control-actions.ts", "utf8")
    ]);
    const combined = sources.join("\n");
    for (const forbidden of [
      "setTimeout", "setInterval", "appendFile", "unlink(", "rm(", "exec(", "spawn(",
      "retry(", "poll("
    ]) expect(combined).not.toContain(forbidden);
    for (const source of [model, handler, actions]) {
      expect(source).not.toContain("proof_publication");
      expect(source).not.toContain("/np publish");
    }
  });
});
