import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const paths = {
  readme: "README.md",
  structure: "STRUCTURE.md",
  index: "docs/architecture/normproof-v2-plan/INDEX.md",
  capabilities: "docs/architecture/normproof-v2-plan/02-v2-capabilities.md",
  systemMap: "docs/architecture/current-implementation-system-map.md",
  product: "docs/architecture/normproof-v2-plan/01-product-definition.md",
  supervisor: "docs/architecture/normproof-v2-plan/03-terminal-agent-supervisor.md",
  checkpoint: "docs/architecture/normproof-v2-plan/04-checkpoint-gate.md",
  protocol: "docs/architecture/normproof-v2-plan/05-json-protocol-and-artifacts.md",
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
  it("documents the audited in-memory publication candidate without durable authority", async () => {
    const docs = await documents();
    for (const text of [docs.structure, docs.systemMap, docs.plan, docs.runbook]) {
      expect(text).toContain("An audited in-memory proof publication candidate is implemented");
      expect(text).toContain("does not write `verdict.json` or `ledger.json`");
      expect(text).toContain("`FinalProofSummary` is constructed in memory but not durably published");
      expect(text).toContain("grants no publication, enforcement, or stable CLI authority");
      expect(text).toContain(
        "Atomic storage, commit records, recovery, and Supervisor publication control remain unimplemented"
      );
      expect(text).not.toContain("/np publish");
    }
  });

  it("keeps implemented final observation and preview separate from unavailable proof publication", async () => {
    const docs = await documents();
    for (const text of [
      docs.readme,
      docs.structure,
      docs.systemMap,
      docs.product,
      docs.supervisor,
      docs.checkpoint,
      docs.protocol,
      docs.plan,
      docs.runbook
    ]) {
      expect(text).toContain("final checkpoint is implemented");
      expect(text).toContain("fresh final verification");
      expect(text).toContain("FinalCandidateObservation");
      expect(text).not.toMatch(/(?:does not implement|not implemented)[^\n]*final checkpoint/i);
      expect(text).not.toMatch(/final checkpoint(?: is| remains)? not implemented/i);
    }
    expect(docs.systemMap).not.toContain("final checkpoint and final proof");
    expect(docs.plan).not.toContain("final checkpoint and final proof");
    expect(docs.runbook).toContain("- `/np observe final`");
    expect(docs.supervisor).toContain("- `/np observe final`");
    expect(docs.plan).toContain("`/np observe final`");
    for (const text of [docs.readme, docs.systemMap, docs.supervisor, docs.plan, docs.runbook]) {
      expect(text).toMatch(/evidence admission/i);
      expect(text).toMatch(/proof preview/i);
      expect(text).toMatch(/proof publication/i);
      expect(text).toMatch(/final proof artifacts?/i);
    }
    expect(docs.runbook).not.toMatch(
      /A Supervisor admission command\s+(?:is|remains)\s+not implemented/i
    );
    expect(docs.readme).toContain("content pointers bind exact command, exit-code, and output evidence leaves");
    for (const text of [
      docs.readme,
      docs.structure,
      docs.systemMap,
      docs.product,
      docs.supervisor,
      docs.checkpoint,
      docs.protocol,
      docs.plan,
      docs.runbook
    ]) {
      expect(text).toContain("The exact internal `/np preview` command is implemented");
      expect(text).toContain("current replay-validated fully admitted Supervisor admission");
      expect(text).toContain("immutable `RunInputs`");
      expect(text).toContain("writes no proof artifact");
      expect(text).toContain("grants no finalization authority");
      expect(text).toContain("one canonical file-backed source per target");
      expect(text).toContain("Only canonical durable corruption marks the session invalid");
      expect(text).toMatch(
        /(?:Proof publication and final proof artifacts|Durable proof publication and final proof artifact visibility) remain outside the Supervisor/
      );
      expect(text).not.toMatch(/proof preview[^.]*(?:not implemented|outside the Supervisor|outside this capability)/i);
    }
    for (const text of [docs.systemMap, docs.plan]) {
      expect(text).toContain(
        "proof-owned projection of canonical file-backed admitted\nevidence are implemented"
      );
      expect(text).toContain("Multi-command aggregate-only admission remains blocked");
      expect(text).toContain("in-memory proof evaluation");
      expect(text).toContain("ledger preview");
      expect(text).toMatch(/durable verdict/i);
      expect(text).toMatch(/durable\s+ledger/i);
      expect(text).toContain("`FinalProofSummary`");
      expect(text).toContain("proof publication");
      expect(text).toContain("enforcement");
      expect(text).toContain("stable public entry");
      expect(text).not.toMatch(/proof preview as a terminal result/i);
    }
  });

  it("distinguishes the shared admission core from implemented Supervisor preview work", async () => {
    const docs = await documents();
    for (const text of [docs.index, docs.capabilities, docs.systemMap, docs.supervisor, docs.runbook]) {
      expect(text).toMatch(/host-neutral\s+evidence admission capability\s+is\s+implemented/i);
      expect(text).toMatch(/internal\s+`\/np admit`[\s\S]{0,180}(?:implemented|performs)/i);
      expect(text).not.toMatch(
        /Supervisor admission command\s+(?:is|remains)\s+not implemented/i
      );
      expect(text).not.toMatch(
        /evidence admission capability\s+is\s+implemented\s+without Supervisor integration/i
      );
    }
    const supervisorSources = await Promise.all([
      "src/adapters/cli-supervisor/session.ts",
      "src/adapters/cli-supervisor/supervisor.ts",
      "src/adapters/cli-supervisor/command-handler.ts",
      "src/adapters/cli-supervisor/proof-preview/execution.ts"
    ].map((path) => readFile(path, "utf8")));
    for (const source of supervisorSources) {
      expect(source).not.toContain("project-development-feedback");
      expect(source).not.toContain("ProofOwnedEvidenceAdmission");
    }
  });

  it("keeps command, durable state, restoration, and proof boundaries aligned", async () => {
    const docs = await documents();

    expect(docs.structure).toContain("typed Supervisor operation");
    expect(docs.structure).toContain("structured-input/file-reader.ts");
    expect(docs.structure).toContain("protocol-specific validation");
    expect(docs.structure).toContain("current internal Supervisor entry");
    expect(docs.structure).toContain("future stable command direction");
    expect(docs.index).toMatch(
      /Controlled execution and automatic bounded\s+repair advancement are implemented/
    );
    expect(docs.index).not.toContain("Controlled execution is next");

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
      expect(text).toContain("canonical durable snapshot");
      expect(text).toMatch(/readiness and current completion\s+claim/);
      expect(text).toMatch(/every canonical\s+process-record directory/);
      expect(text).toMatch(/bounded file identity\s+confirmation/);
      expect(text).toMatch(/task packet\s+and meta/);
      expect(text).toMatch(/repair-control observation before the second bounded file fingerprint/);
      expect(text).toMatch(/last durable store observation/);
      expect(text).toMatch(/device,\s+inode,\s+size,\s+hash,\s+mtimeNs,\s+and\s+ctimeNs/);
      expect(text).toMatch(/directory\s+path,\s+device,\s+inode,\s+mtimeNs,\s+and\s+ctimeNs/);
      expect(text).not.toMatch(/\bintents\s+are\s+not\s+executed\b/i);
    }

    for (const text of [
      docs.readme,
      docs.structure,
      docs.systemMap,
      docs.product,
      docs.supervisor,
      docs.plan,
      docs.runbook
    ]) {
      expect(text).toMatch(/initial\s+bounded\s+file\s+fingerprint\s+before\s+any\s+canonical\s+store\s+loader/);
      expect(text).toMatch(/second\s+bounded\s+file\s+fingerprint\s+after\s+all\s+protocol\s+loads/);
    }

    expect(docs.runbook).toContain(
      "repair-result, reconciliation, and completion-claim records during restoration"
    );
  });

  it("documents canonical context and final verification behavior on every current surface", async () => {
    const docs = await documents();
    for (const text of [docs.readme, docs.structure, docs.systemMap, docs.supervisor, docs.plan, docs.runbook]) {
      expect(text).toContain("/np observe final");
      expect(text).toContain("run-norm-context/context.json");
      expect(text).toContain("final-candidate-observations/<candidate-identity>.json");
      expect(text).toContain("required final commands");
      expect(text).toContain("optional allowlisted commands");
      expect(text).toContain("FinalCandidateObservation");
      expect(text).toContain("not proof evidence or proof truth");
    }
    for (const text of [docs.readme, docs.systemMap, docs.supervisor, docs.runbook]) {
      expect(text).toContain("safe single-segment profile selector");
      expect(text).toContain("explicit `enforcementMode` is rejected before ownership and child spawn");
      expect(text).toContain("final verification eligibility");
    }
  });
});
