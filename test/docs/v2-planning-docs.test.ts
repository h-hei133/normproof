import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PACKET_TYPES } from "../../src/contracts/v2/agent-protocol/constants.js";

const PACKAGE_DIR = "docs/architecture/normproof-v2-plan";
const MANIFEST_PATH = join(PACKAGE_DIR, "manifest.json");
const INDEX_PATH = join(PACKAGE_DIR, "INDEX.md");
const PRODUCT_DEFINITION_PATH = join(PACKAGE_DIR, "01-product-definition.md");
const DEVELOPMENT_PLAN_PATH = join(PACKAGE_DIR, "06-development-plan.md");
const SUPERVISOR_PATH = join(PACKAGE_DIR, "03-terminal-agent-supervisor.md");
const BOUNDARIES_PATH = join(PACKAGE_DIR, "07-boundaries-and-decisions.md");
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const README_PATH = "README.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const V2_FIRST_SESSION_PATH = "docs/dogfood/runs/2026-07-10-v2-first-session.md";
const OLD_PACKAGE_DIR = "docs/architecture/normproof-v2-planning-docs";

const EXPECTED_PACKAGE_DOCUMENTS = [
  "INDEX.md",
  "01-product-definition.md",
  "02-v2-capabilities.md",
  "03-terminal-agent-supervisor.md",
  "04-checkpoint-gate.md",
  "05-json-protocol-and-artifacts.md",
  "06-development-plan.md",
  "07-boundaries-and-decisions.md"
] as const;

async function readText(path: string): Promise<string> {
  return readFile(path, "utf8");
}

async function expectFileExists(path: string): Promise<void> {
  await expect(access(path), path).resolves.toBeUndefined();
}

describe("v2 planning docs direction lock", () => {
  it("publishes a complete concise English v2 plan package", async () => {
    const manifestText = await readText(MANIFEST_PATH);
    const manifest = JSON.parse(manifestText) as {
      package: string;
      language: string;
      supersedes: string;
      documents: string[];
      product_decision: string;
      main_entry: string;
    };

    expect(manifest.package).toBe("normproof-v2-plan");
    expect(manifest.language).toBe("en");
    expect(manifest.supersedes).toBe(OLD_PACKAGE_DIR);
    expect(manifest.documents).toEqual([...EXPECTED_PACKAGE_DOCUMENTS]);
    expect(manifest.product_decision).toBe("terminal-first proof sidecar and agent supervisor");
    expect(manifest.main_entry).toBe("np attach <agent-cli>");

    for (const documentName of EXPECTED_PACKAGE_DOCUMENTS) {
      await expectFileExists(join(PACKAGE_DIR, documentName));
    }
    await expectFileExists(MANIFEST_PATH);
  });

  it("locks the implemented terminal-first supervisor boundary and main entry", async () => {
    const index = await readText(INDEX_PATH);
    const productDefinition = await readText(PRODUCT_DEFINITION_PATH);
    const boundaries = await readText(BOUNDARIES_PATH);
    const systemMap = await readText(SYSTEM_MAP_PATH);
    const readme = await readText(README_PATH);
    const structure = await readText(STRUCTURE_PATH);

    expect(index).toContain(
      "NormProof v2 is a terminal-first proof sidecar and agent supervisor for norm-governed development work."
    );
    expect(productDefinition).toContain(
      "NormProof v2 is a terminal-first proof sidecar and agent supervisor for norm-governed development work."
    );
    expect(index).toContain("np attach <agent-cli>");
    expect(productDefinition).toContain("np attach <agent-cli>");
    expect(boundaries).toContain(
      "Planning documents must not describe planned v2 behavior as already implemented."
    );

    for (const surface of [systemMap, readme, structure]) {
      expect(surface).toContain("docs/architecture/normproof-v2-plan");
      expect(surface).toContain("terminal-first proof sidecar");
      expect(surface).toContain("np attach <agent-cli>");
      expect(surface).not.toContain("docs/architecture/normproof-v2-planning-docs/");
      expect(surface).not.toContain("CLI-first proof sidecar and agent supervisor");
    }
    for (const surface of [systemMap]) {
      expect(surface).toContain("implemented terminal supervisor");
      expect(surface).toContain("process records");
      expect(surface).not.toContain("not an implemented active supervisor");
    }
  });

  it("keeps current ownership and planned repair-loop behavior distinct", async () => {
    const productDefinition = await readText(PRODUCT_DEFINITION_PATH);
    const boundaries = await readText(BOUNDARIES_PATH);

    expect(productDefinition).toContain("Future stable command direction");
    expect(productDefinition).toContain("tsx src/adapters/cli-supervisor/cli.ts --manifest");
    expect(productDefinition).toContain("Manual generation-bound Supervisor advancement is implemented.");
    expect(productDefinition).not.toContain("a repair loop driver");
    expect(boundaries).toContain("## Current source ownership");
    expect(boundaries).toContain("## Current test ownership");
    expect(boundaries).not.toContain("Planned source ownership");
    expect(boundaries).not.toContain("Planned test ownership");
  });

  it("locks proof truth surfaces and non-truth checkpoint, repair, preview, and metadata", async () => {
    const productDefinition = await readText(PRODUCT_DEFINITION_PATH);
    const boundaries = await readText(BOUNDARIES_PATH);

    expect(productDefinition).toContain("`verdict.json` and `ledger.json` remain the proof truth surfaces.");
    expect(boundaries).toContain("Keep proof truth in `verdict.json` and `ledger.json`.");
    expect(boundaries).toContain("Keep checkpoints and repair packets as process records, not truth surfaces.");
    expect(boundaries).toContain("metadata as proof evidence");
    expect(boundaries).toContain("checkpoint as proof truth");
    expect(boundaries).toContain("repair packet as proof truth");
    expect(boundaries).toContain("preview output as final proof");
  });

  it("distinguishes explicit delivery from result intake and final proof", async () => {
    const productDefinition = await readText(PRODUCT_DEFINITION_PATH);
    const supervisor = await readText(SUPERVISOR_PATH);
    const developmentPlan = await readText(DEVELOPMENT_PLAN_PATH);
    const dogfood = await readText(V2_FIRST_SESSION_PATH);

    expect(productDefinition).toContain("task packet initialization");
    expect(productDefinition).toContain("internal supervisor session");
    expect(productDefinition).toContain("does not write `verdict.json` or `ledger.json`");
    expect(supervisor).toContain("/np send task");
    expect(supervisor).toContain("/np send repair");
    for (const command of ["/np start", "/np next", "/np approve", "/np stop", "/np execute", "/np run"]) {
      expect(supervisor).toContain(command);
    }
    expect(supervisor).toContain("child input write outcome");
    expect(supervisor).toContain("never creates or executes a repair");
    expect(supervisor).toContain("tsx src/adapters/cli-supervisor/cli.ts --manifest");
    expect(developmentPlan).toContain("First internal supervisor session");
    expect(developmentPlan).toContain("`/np stop`, `/np execute`, `/np run`, and `/np exit`.");
    expect(dogfood).toContain("run_v26_20260710_first");
    expect(dogfood).toContain("continue_allowed");
    expect(dogfood).toContain("No proof artifacts were written");
  });

  it("separates current, planned, compatibility, test, proof, and process-record behavior", async () => {
    const productDefinition = await readText(PRODUCT_DEFINITION_PATH);
    const supervisor = await readText(SUPERVISOR_PATH);
    const protocol = await readText(join(PACKAGE_DIR, "05-json-protocol-and-artifacts.md"));

    for (const heading of [
      "Implemented behavior",
      "Current repair-control behavior",
      "Compatibility-only behavior",
      "Test-only behavior",
      "Proof truth",
      "Process records"
    ]) {
      expect(productDefinition).toContain(heading);
    }
    expect(supervisor).toContain("/np verify <command-id>");
    expect(protocol).toContain("verification/<command-id>/<record-id>/result.json");
    expect(protocol).toContain("verification/<command-id>/<record-id>/meta.json");
    expect(protocol).toContain("created time and stable record id");
    expect(protocol).toContain("packet and meta partial-write states");
    for (const packetType of PACKET_TYPES) {
      expect(protocol).toContain(`- \`${packetType}\``);
    }
    expect(protocol).not.toContain("normproof.checkpoint`");
    expect(protocol).not.toContain("normproof.observation`");
  });

  it("locks the implemented v2 process-record hardening boundaries", async () => {
    const productDefinition = await readText(PRODUCT_DEFINITION_PATH);
    const checkpointGate = await readText(join(PACKAGE_DIR, "04-checkpoint-gate.md"));
    const protocol = await readText(join(PACKAGE_DIR, "05-json-protocol-and-artifacts.md"));
    const systemMap = await readText(SYSTEM_MAP_PATH);
    const structure = await readText(STRUCTURE_PATH);

    for (const phrase of [
      "physical path containment",
      "pre-write validation",
      "gate-time workspace freshness",
      "controlled storage failures",
      "hard byte ceiling",
      "verification pointer integrity"
    ]) {
      expect(productDefinition).toContain(phrase);
      expect(systemMap).toContain(phrase);
    }
    expect(checkpointGate).toContain("workspace_revision_stale");
    expect(checkpointGate).toContain("latest capture is selected before stale classification");
    expect(protocol).toContain("stdout and stderr hashes");
    expect(protocol).toContain("missing, invalid, oversized, or hash-mismatched");
    expect(productDefinition).toContain("Repair result intake and single reconciliation are implemented process-record capabilities.");
    expect(productDefinition).toContain(
      "Deterministic intent fulfilment and execution readiness are implemented as a read-only projection"
    );
    expect(productDefinition).toMatch(/Automatic bounded repair advancement is implemented\s+through exact `\/np run`/);
    expect(productDefinition).toContain("Completion-claim intake is implemented");
    expect(productDefinition).toMatch(/Evidence admission, proof\s+evaluation, verdict, ledger, final proof summary, and the public stable entry remain unimplemented/);
    const supervisor = await readText(SUPERVISOR_PATH);
    for (const path of [
      "repair-result/<result-record-id>.{json,meta.json}",
      "reconciliation/<result-record-id>.json",
      "reconciliation/attempts/<attempt-id>.json",
      "repair-control/<loop-id>/",
      "completion-claim/<record-id>.{json,meta.json}"
    ]) expect(supervisor).toContain(path);
  });

  it("locks the compact capability stages and rejects the old long version line as active plan", async () => {
    const index = await readText(INDEX_PATH);
    const developmentPlan = await readText(DEVELOPMENT_PLAN_PATH);

    expect(developmentPlan).toContain("JSON protocol and checkpoint contracts");
    expect(developmentPlan).toContain("Terminal supervisor shell");
    expect(developmentPlan).toContain("Checkpoint and workspace evidence capture");
    expect(developmentPlan).toContain("Verification capture and gate result");
    expect(developmentPlan).toContain("Repair packet flow");
    expect(developmentPlan).toContain("First internal supervisor session");
    expect(developmentPlan).toContain("Internal lifecycle hardening");
    expect(developmentPlan).toContain("| Automatic bounded repair advancement | completed |");
    expect(developmentPlan).toContain("| Completion-claim intake | completed |");
    expect(developmentPlan).toContain("compact Supervisor capability line is complete");
    expect(index).toContain("long version line");
    expect(index).toContain("completed line is");
    expect(developmentPlan).not.toContain("| v1.100 |");
    expect(developmentPlan).not.toContain("v1.0 to v1.100");
  });

  it("keeps package document names aligned with the concise plan roles", async () => {
    const index = await readText(INDEX_PATH);

    for (const requiredText of [
      "01-product-definition.md",
      "02-v2-capabilities.md",
      "03-terminal-agent-supervisor.md",
      "04-checkpoint-gate.md",
      "05-json-protocol-and-artifacts.md",
      "06-development-plan.md",
      "07-boundaries-and-decisions.md"
    ]) {
      expect(index).toContain(requiredText);
    }
    expect(index).not.toContain("02-version-roadmap-v1-0-to-v1-100.md");
    expect(index).not.toContain("00-v2-master-plan.md");
  });
});
