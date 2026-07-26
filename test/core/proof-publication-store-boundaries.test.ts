import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const storeFiles = [
  "src/runtime/proof-publication-store/store.ts",
  "src/runtime/proof-publication-store/inspection.ts",
  "src/runtime/proof-publication-store/operations.ts",
  "src/runtime/proof-publication-store/paths.ts",
  "src/runtime/proof-publication-store/durability.ts",
  "src/runtime/proof-publication-store/production.ts",
  "src/runtime/proof-publication-store/index.ts",
  "src/runtime/proof-publication-store/internal.ts",
  "src/runtime/proof-publication-store/platform.ts",
  "src/runtime/proof-publication-store/linux-operations.ts"
];

describe("proof publication store boundaries", () => {
  it("keeps the current record as the only proof publication commit point", async () => {
    const [store, inspection, paths, durability] = await Promise.all([
      readFile(storeFiles[0]!, "utf8"),
      readFile(storeFiles[1]!, "utf8"),
      readFile(storeFiles[3]!, "utf8"),
      readFile(storeFiles[4]!, "utf8")
    ]);

    expect(paths).toContain('CURRENT_PROOF_PUBLICATION_PATH = "current-proof-publication.json"');
    expect(store).toMatch(/createExclusiveFile\(\s*input\.runRoot,\s*"current-proof-publication\.json"/u);
    expect(inspection).toContain("paths.current");
    expect(inspection).toContain("inspectCommittedDirectory");
    expect(store).not.toMatch(/writeExclusiveSynced\([^\n]*(?:verdict|ledger)[^\n]*paths\.current/iu);
    expect(durability).toContain("proofEvidence");
    expect(durability).toContain("proofTruth");
  });

  it("accepts canonical evaluation input instead of caller-provided candidates", async () => {
    const store = await readFile(storeFiles[0]!, "utf8");
    const production = await readFile(storeFiles[5]!, "utf8");
    expect(store).toContain("ConstructAuditedProofPublicationCandidateInput");
    expect(store).toContain("constructAuditedProofPublicationCandidate(input)");
    expect(store).not.toMatch(/publishProofPublication\(input:\s*\{[\s\S]{0,180}\bcandidate\s*:/u);
    expect(production).toContain("evaluateCompiledRun");
    expect(production).toContain("buildProofLedger");
    expect(production).not.toContain("operations?");
    expect(production).not.toMatch(/evaluateProof\?:/);
    expect(production).not.toContain("ProofPublicationOperations");
    expect(production).toContain("PRODUCTION_PUBLICATION_SEAL");
    expect(production).toContain("confirmBeforeCommit");
  });

  it("seals production facade away from raw writers and injection", async () => {
    const facade = await readFile(storeFiles[6]!, "utf8");
    const internal = await readFile(storeFiles[7]!, "utf8");
    const platform = await readFile(storeFiles[8]!, "utf8");
    expect(facade).not.toContain("publishSealedProofPublication");
    expect(facade).not.toContain("sealCapturedPublicationInputs");
    expect(facade).toContain("inspectProofPublication");
    expect(facade).not.toContain("proofPublicationOperations");
    expect(facade).not.toContain("writeExclusiveSynced");
    expect(facade).not.toContain("publishProofPublication");
    expect(facade).not.toContain("armProofPublicationInternalFault");
    expect(facade).not.toContain("observeProofPublicationInternal");
    expect(facade).not.toContain("bindInternalSealedPublicationOperations");
    expect(facade).not.toMatch(/from "\.\/operations/);
    expect(facade).not.toContain("alreadyAnchored");
    expect(facade).not.toContain("SealedProofPublicationInput");
    expect(internal).toContain('export * from "./platform.js"');
    expect(internal).toContain("bindInternalSealedPublicationOperations");
    expect(platform).toContain("export const proofPublicationOperations");
    expect(internal).toContain("publishProofPublication");
    expect(internal).toContain("sealCapturedPublicationInputs");
  });

  it("uses no-replace committed materialization and platform capability", async () => {
    const [store, operations, platform, linuxOperations] = await Promise.all([
      readFile(storeFiles[0]!, "utf8"),
      readFile(storeFiles[2]!, "utf8"),
      readFile(storeFiles[8]!, "utf8"),
      readFile(storeFiles[9]!, "utf8")
    ]);
    expect(operations).toContain("ProofPublicationRootOperations");
    expect(operations).not.toContain("node:fs");
    expect(linuxOperations).toContain("promoteDirectoryNoReplace");
    expect(store).toContain("promoteDirectoryNoReplace");
    expect(store).not.toContain("detectProofPublicationPlatformCapability");
    expect(platform).toContain("detectProofPublicationPlatformCapability");
    expect(platform).toContain("platform_capability_unsupported");
    expect(store).toContain("inspectPublicationInputOrphans");
  });

  it("adds no retry, polling, timer, or process execution in the store", async () => {
    const sources = await Promise.all(storeFiles.map((path) => readFile(path, "utf8")));
    const combined = sources.join("\n");
    for (const forbidden of [
      "setTimeout", "setInterval", "appendFile", "unlink(", "rm(", "exec(", "spawn(",
      "retry(", "poll("
    ]) expect(combined).not.toContain(forbidden);
  });

  it("stages commit create separately from write and uses no-replace leaf placement", async () => {
    const [store, operations, linuxOperations] = await Promise.all([
      readFile(storeFiles[0]!, "utf8"),
      readFile(storeFiles[2]!, "utf8"),
      readFile(storeFiles[9]!, "utf8")
    ]);
    expect(operations).toContain("createExclusiveFile");
    expect(operations).toContain("writeExact");
    expect(store).toContain("commit_write_unconfirmed");
    expect(store).toContain("commit_file_sync_unconfirmed");
    expect(store).toContain("commit_close_unconfirmed");
    expect(linuxOperations).toContain("promoteDirectoryNoReplace");
    expect(linuxOperations).toContain("operations.writeExclusive(destination, name, bytes)");
    expect(operations).not.toContain("moveDirectory");
    expect(operations).not.toContain("acquireMutationDirectory");
    expect(store).toContain("writeCommitUncertaintyResidual");
    expect(store).toContain("authorizePublication");
    const paths = await readFile(storeFiles[3]!, "utf8");
    expect(paths).toContain("commit-durability-uncertainty");
    expect(paths).toContain("commit-durability-settlement");
  });
});
