import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { PUBLICATION_OPERATOR_CONTRACT } from "../../src/adapters/cli-supervisor/proof-publication/operator-guidance.js";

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
  it("keeps publication commands and operator actions aligned with runtime guidance", async () => {
    const { runbook } = await documents();
    expect(runbook).toContain("- `/np publish` — attempts sealed publication only from unrestricted state.");
    expect(runbook).toContain("- `/np recover publication` — performs the bounded action selected below.");
    expect(runbook).toContain(
      "| unsupported platform capability | no | no | no | no | none | `use_supported_platform` | after prerequisites | inspect |"
    );
    for (const field of [
      "proof authority",
      "mutations blocked",
      "recovery required",
      "prior durable mutation possible",
      "allowed publication command",
      "operator action",
      "retry safety",
      "manual intervention"
    ]) {
      expect(runbook).toContain(`| ${field} |`);
    }
    for (const entry of Object.values(PUBLICATION_OPERATOR_CONTRACT)) {
      const matchingRows = runbook.split("\n")
        .filter((line) => line.includes(`| \`${entry.operatorAction}\` |`));
      expect(matchingRows.length, entry.operatorAction).toBeGreaterThan(0);
      for (const row of matchingRows) {
        const cells = row.split("|").slice(1, -1).map((cell) => cell.trim());
        expect(cells[5], entry.operatorAction)
          .toBe(entry.allowedPublicationCommand === "none"
            ? "none"
            : `\`${entry.allowedPublicationCommand}\``);
        expect(cells[7], entry.operatorAction).toBe(entry.retrySafety.replaceAll("_", " "));
        expect(cells[8], entry.operatorAction).toBe(entry.manualIntervention);
      }
    }
    expect(runbook).toContain("Process success, command success, durable mutation, and proof publication authority are independent");
  });

  it("documents the audited candidate and proof-owned atomic store", async () => {
    const docs = await documents();
    for (const text of [docs.structure, docs.systemMap, docs.runbook]) {
      expect(text).toContain("An audited proof publication candidate is implemented");
      expect(text).toContain("one primary and one independent evaluation");
      expect(text).toContain("fixed `final-proof-summary.json` path");
      expect(text).toContain("A proof-owned atomic store writes those exact audited bytes");
      expect(text).toContain("`current-proof-publication.json` is the single commit point");
      expect(text).toContain("`published`, `not_published`, or `unknown`");
      expect(text).toContain("Production publication authority is sealed");
      expect(text).toContain("/np publish");
      expect(text).toContain("/np recover publication");
    }
    expect(docs.plan).toContain("proof-owned candidate and atomic store are sealed");
    expect(docs.plan).toContain("/np publish");
    expect(docs.plan).toContain("/np recover publication");
  });

  it("keeps final observation and preview separate from implemented sealed proof publication", async () => {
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
      expect(text).toMatch(/proof publication|\/np publish/i);
      expect(text).not.toMatch(/proof preview[^.]*(?:not implemented|outside the Supervisor|outside this capability)/i);
    }
    for (const text of [docs.systemMap]) {
      expect(text).toContain(
        "proof-owned projection of canonical file-backed admitted\nevidence are implemented"
      );
      expect(text).toContain("Multi-command aggregate-only admission remains blocked");
      expect(text).toContain("in-memory proof evaluation");
      expect(text).toContain("ledger preview");
      expect(text).toContain("proof-owned atomic store");
      expect(text).toContain("`FinalProofSummary`");
      expect(text).toContain("proof publication");
      expect(text).toMatch(/Production publication authority is sealed/i);
      expect(text).toContain("/np publish");
      expect(text).toContain("enforcement");
      expect(text).not.toMatch(/proof preview as a terminal result/i);
    }
    expect(docs.plan).toContain("proof-owned projection of canonical file-backed admitted");
    expect(docs.plan).toContain("Multi-command aggregate-only admission remains blocked");
    expect(docs.plan).toContain("in-memory proof evaluation");
    expect(docs.plan).toContain("ledger preview");
    expect(docs.plan).toContain("proof-owned candidate and atomic store are sealed");
    expect(docs.plan).toContain("proof publication");
    expect(docs.plan).toContain("/np publish");
    expect(docs.plan).toContain("enforcement");
    expect(docs.plan).toContain("Stable source-level and installed attach are implemented");
    expect(docs.systemMap).toContain("stable source attach command");
  });

  it("distinguishes the shared admission core from implemented Supervisor preview work", async () => {
    const docs = await documents();
    for (const text of [docs.capabilities, docs.systemMap, docs.supervisor, docs.runbook]) {
      expect(text).toMatch(/host-neutral\s+evidence admission capability\s+is\s+implemented/i);
      expect(text).toContain("`/np admit`");
      expect(text).not.toMatch(
        /Supervisor admission command\s+(?:is|remains)\s+not implemented/i
      );
      expect(text).not.toMatch(
        /evidence admission capability\s+is\s+implemented\s+without Supervisor integration/i
      );
    }
    expect(docs.index).toMatch(/Supervisor evidence\s+admission/);
    expect(docs.index).toMatch(/read-only proof preview/);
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
    expect(docs.structure).toContain("stable-attach");
    expect(docs.structure).toContain("earlier manifest-driven internal `tsx` entry");
    expect(docs.index).toMatch(/controlled\s+execution, automatic bounded repair advancement/);
    expect(docs.index).not.toContain("Controlled execution is next");

    for (const text of [docs.product, docs.supervisor, docs.plan]) {
      expect(text).toContain("np attach --manifest");
      expect(text).toContain("installed");
    }
    for (const text of [docs.readme, docs.systemMap, docs.runbook]) {
      expect(text).toContain("stable source-level");
      expect(text).toContain("np attach --manifest");
      expect(text).not.toContain("stable external entry remain unimplemented");
    }
    for (const text of [docs.readme, docs.systemMap, docs.product, docs.supervisor, docs.plan, docs.runbook]) {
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

  it("keeps default pipe support distinct from explicit Linux terminal support", async () => {
    const docs = await documents();
    for (const document of [docs.readme, docs.structure, docs.systemMap, docs.product, docs.supervisor]) {
      expect(document).toMatch(/Pipe transport (?:remains the default|is implemented)/);
      expect(document).toMatch(/Linux[^.\n]*PTY|PTY[^.\n]*Linux/);
      expect(document).not.toContain("PTY transport is planned and not implemented");
      expect(document).toContain("proof truth");
    }
    expect(docs.systemMap).toContain("confirmed Agent session settlement");
    expect(docs.systemMap).toContain("controlled foreground process group");
    expect(docs.structure).toContain("agent-session/terminal.ts");
    expect(docs.readme).toContain("Every terminal input byte belongs to the child");
    expect(docs.runbook).toContain("cannot be combined with `--json`");
  });

  it("documents the owner-local control boundary and terminal isolation", async () => {
    const docs = await documents();
    for (const text of [docs.readme, docs.structure, docs.systemMap, docs.runbook]) {
      expect(text).toContain("np control --manifest");
      expect(text).toContain("owner-local");
      expect(text).toContain("local-control-endpoint.json");
      expect(text).toContain("control.sock");
      expect(text).toContain("process-start");
      expect(text).toMatch(/one bounded request|one-request/i);
      expect(text).toContain("handoff_required");
      expect(text).toContain("not proof truth");
      expect(text).toMatch(/remote control[^\n]*not implemented/i);
    }
    expect(docs.runbook).toContain("`mutation: not_started`");
    expect(docs.readme).toContain("never writes PTY bytes");
    expect(docs.systemMap).toContain("same parsed");
    expect(docs.capabilities).toContain("Independent owner-local Supervisor control is implemented");
    expect(docs.capabilities).toContain("np control --manifest");
    expect(docs.capabilities).toContain("Linux Unix-socket endpoint");
    expect(docs.capabilities).toContain("process-start identity");
    expect(docs.capabilities).toMatch(/terminal byte\s+isolation/);
    expect(docs.capabilities).toContain("Explicit task and repair operator handoff is implemented");
    expect(docs.capabilities).not.toContain("Explicit operator task and repair handoff is planned");
    expect(docs.capabilities).not.toContain("Independent local Supervisor control is planned");
  });

  it("documents explicit operator handoff as bounded non-proof process state", async () => {
    const docs = await documents();
    for (const text of [docs.readme, docs.systemMap, docs.product, docs.supervisor, docs.capabilities, docs.plan, docs.runbook]) {
      expect(text).toContain("/np handoff task");
      expect(text).toContain("/np handoff repair");
      expect(text).toContain("/np confirm handoff");
      expect(text).toContain("proof truth");
    }
    for (const text of [docs.structure, docs.systemMap, docs.supervisor, docs.runbook]) {
      expect(text).toContain("operator-handoff/preparations");
      expect(text).toContain("operator-handoff/confirmations");
      expect(text).toMatch(/packet.*session|session.*packet/i);
    }
    for (const text of [docs.systemMap, docs.supervisor, docs.runbook]) {
      expect(text).toMatch(/does not.*PTY bytes|without (?:writing PTY bytes|touching the PTY)/i);
    }
    expect(docs.readme).toContain("/np intake repair handoff HANDOFF_ID CONFIRMATION_ID result.json");
    expect(docs.runbook).toContain("/np intake repair handoff <handoff-id> <confirmation-id> <result-file>");
    expect(docs.systemMap).toContain("operator_handoff");
    expect(docs.capabilities).toContain("a confirmed handoff binding as an alternative to a Supervisor delivery");
  });
});
