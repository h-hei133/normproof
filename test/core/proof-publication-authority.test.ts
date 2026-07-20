import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("proof publication production authority", () => {
  it("seals production facade away from injectable kernel, ledger, ops, and candidates", async () => {
    const [facade, production, supervisorExec, sealedInputs] = await Promise.all([
      readFile("src/runtime/proof-publication-store/index.ts", "utf8"),
      readFile("src/runtime/proof-publication-store/production.ts", "utf8"),
      readFile("src/adapters/cli-supervisor/proof-publication/execution.ts", "utf8"),
      readFile("src/adapters/cli-supervisor/proof-publication/sealed-inputs.ts", "utf8")
    ]);
    expect(facade).not.toContain("publishSealedProofPublication");
    expect(facade).not.toContain("sealCapturedPublicationInputs");
    expect(facade).not.toContain("proofPublicationOperations");
    expect(facade).not.toContain("writeExclusiveSynced");
    expect(facade).not.toMatch(/publishProofPublication[^S]/);
    expect(production).toContain("evaluateCompiledRun");
    expect(production).toContain("buildProofLedger");
    expect(production).not.toContain("operations?");
    expect(production).toContain("PRODUCTION_PUBLICATION_SEAL");
    expect(production).toContain("sealCapturedPublicationInputs");
    expect(supervisorExec).toContain("runApplicationProofPublication");
    const application = await readFile("src/adapters/cli-supervisor/proof-publication/application.ts", "utf8");
    expect(application).toContain("sealCapturedPublicationInputs");
    expect(application).toContain("publishSealedProofPublication");
    expect(supervisorExec).not.toContain("evaluateProof:");
    expect(supervisorExec).not.toContain("proofPublicationOperations");
    expect(supervisorExec).not.toContain("from \"node:fs/promises\"");
    expect(sealedInputs).not.toContain("evaluateProof");
    expect(sealedInputs).not.toContain("buildLedger");
  });

  it("exposes exact internal publish and recover publication commands only", async () => {
    const model = await readFile("src/adapters/cli-supervisor/command/command-model.ts", "utf8");
    expect(model).toContain('"/np publish"');
    expect(model).toContain('"/np recover publication"');
    expect(model).not.toMatch(/publish.*alias|alias.*publish/i);
  });

  it("only store write path creates the current commit point", async () => {
    const store = await readFile("src/runtime/proof-publication-store/store.ts", "utf8");
    const adapters = await readFile("src/adapters/cli-supervisor/proof-publication/execution.ts", "utf8");
    expect(store).toContain("createExclusiveFile");
    expect(store).toContain("current-proof-publication.json");
    expect(adapters).not.toContain("writeExclusiveSynced");
    expect(adapters).not.toContain("createExclusiveFile");
    expect(adapters).not.toContain('writeFile(');
  });

  it("application accepts only Supervisor execution context and owns capture", async () => {
    const application = await readFile(
      "src/adapters/cli-supervisor/proof-publication/application.ts",
      "utf8"
    );
    const execution = await readFile(
      "src/adapters/cli-supervisor/proof-publication/execution.ts",
      "utf8"
    );
    expect(application).toContain("capturePublicationInputs");
    expect(application).toContain("session: SupervisorSession");
    expect(application).not.toMatch(/fields:\s*CapturedPublicationFields/);
    expect(application).not.toMatch(/confirmBeforeCommit:\s*FinalPublicationAuthorization/);
    expect(execution).toContain("resolvePublicationAuthority");
    expect(execution).not.toContain("fields:");
    // Only application imports the sealed writer among adapters.
    expect(execution).not.toContain("publishSealedProofPublication");
    expect(execution).not.toContain("sealCapturedPublicationInputs");
  });
});
