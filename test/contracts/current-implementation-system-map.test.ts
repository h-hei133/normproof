import { access, readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const README_PATH = "README.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const PLAN_PATH = "docs/architecture/normproof-v2-plan/06-development-plan.md";
const DOGFOOD_PATH = "docs/dogfood/runs/2026-07-08-v1-internal-first-run.md";
const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";

async function text(path: string): Promise<string> {
  return readFile(path, "utf8");
}

describe("current implementation documentation lock", () => {
  it("keeps the active map concise and ownership-focused", async () => {
    const map = await text(MAP_PATH);
    expect(map.split("\n").length).toBeLessThan(220);
    for (const phrase of [
      "## Authority and proof boundary",
      "## Layer ownership",
      "## Terminal supervisor",
      "## Supervisor process records",
      "## Compatibility surfaces",
      "## Current not-implemented boundaries",
      "verdict.json",
      "ledger.json",
      "process records",
      "Repair result intake",
      "single reconciliation",
      "line-oriented, pipe-based"
    ]) expect(map).toContain(phrase);
    for (const removedSection of [
      "Project-development Metadata And Observed-state Chain",
      "Controlled Scaffold Chain",
      "Active Integration Decision And Design Chain",
      "v0.77 through v0.99"
    ]) expect(map).not.toContain(removedSection);
  });

  it("keeps README and STRUCTURE as projections of the active map", async () => {
    const [readme, structure] = await Promise.all([text(README_PATH), text(STRUCTURE_PATH)]);
    expect(readme).toContain("Current Technical Solution Snapshot");
    const a4ClaimSentence = "Host final answers are low-authority A4 claim evidence.";
    expect(readme.split(a4ClaimSentence)).toHaveLength(2);
    expect(readme.replace(/\s+/g, " ")).toContain(
      "They can prove that a host answered, but cannot prove task completion or replace required A0 or A1 evidence."
    );
    expect(readme).toContain("docs/architecture/current-implementation-system-map.md");
    expect(structure).toContain("## Directory Purpose");
    expect(structure).toContain("## Dependency Direction");
    expect(structure).toContain("## Public Artifact Names");
    expect(structure).toContain("## Stable Structure Rules");
    expect(structure.split("\n").length).toBeLessThan(260);
    expect(structure).not.toContain("v0.77 through v0.99");
    expect(structure).not.toContain("Project-development Metadata And Observed-state Chain");
  });

  it("keeps the current supervisor entry separate from future repair-loop direction", async () => {
    const map = await text(MAP_PATH);
    expect(map).toContain("future stable command direction");
    expect(map).toContain("tsx src/adapters/cli-supervisor/cli.ts --manifest");
    expect(map).not.toContain("The stable command shape is `np attach <agent-cli>`");
    expect(map).not.toContain("repair loop driver");
  });

  it("keeps the compact product line and current repair boundary", async () => {
    const [plan, map] = await Promise.all([text(PLAN_PATH), text(MAP_PATH)]);
    for (const row of [
      "| v2.8 | Controlled packet delivery | completed |",
      "| v2.8.1 | Delivery consistency closeout | completed |",
      "| v2.8.2 | Delivery lifecycle settlement | completed |",
      "| v2.8.3 | Settlement regression closeout | completed |",
      "| v2.9 | Repair result intake and single reconciliation | completed |",
      "| v2.9.2 | Reconciliation identity and projection closeout | completed |",
      "| v2.9.3 | Final fail-closed consistency closeout | completed |",
      "| v2.10 | Bounded repair loop | in progress |",
      "| v2.10.1 | Durable repair control consistency closeout | completed |",
      "| v2.10.2 | Repair control integration readiness closeout | completed |",
      "| v2.10.3 | Canonical measurement closeout | completed |",
      "| v2.10.4 | Storage admission atomicity closeout | completed |",
      "| v2.10.5 | Generation and admission settlement closeout | completed |",
      "| v2.10.6 | Atomic round and settlement closeout | completed |",
      "| v2.10.7 | Durable boundary and CI closeout | completed |",
      "| v2.10.8 | Admission confirmation closeout | completed |",
      "| v2.10.9 | Admission ownership closeout | completed |",
      "| v2.10.10 | Read-only supervisor integration | completed |",
      "| v2.11 | Completion claim and proof preview | planned |",
      "| v2.12 | Final proof | planned |"
    ]) expect(plan).toContain(row);
    expect(plan).not.toContain("### v2.2");
    expect(plan).not.toContain("### v2.3");
    expect(plan).not.toContain("### v2.4");
    expect(plan).toContain("The bounded repair control foundation is in progress");
    expect(plan).toContain("Automatic intent execution and automatic advancement remain unimplemented");
    expect(plan).toContain("automatic repair execution");
    expect(plan).toContain("Busy requires a proven different-token active holder");
    expect(plan).toContain("acquisition_recovery_retained");
    expect(plan).toContain("acquisition_recovery_unconfirmed");
    expect(plan).toContain("Creation, inspection, and retention errors remain separately visible");
    expect(plan).toContain("Read-only supervisor integration is implemented through single-loop discovery");
    expect(map).toContain("internal bounded repair control foundation");
    expect(map).toContain("append-only transition history by replay");
    expect(map).toContain("explicit committed head");
    expect(map).toContain("creates the loop, first round, and sequence-zero head in one admitted commit");
    expect(map).toContain("Every ordinary successful commit restores immediately");
    expect(map).toContain("unreferenced rounds");
    expect(map).toContain("workspace churn alone is not progress");
    expect(map).toContain("Accumulated counters are monotonic");
    expect(map).toContain("approval advances once");
    expect(map).toContain("approval cannot be bypassed by delivery");
    expect(map).toContain("maximum-round stop remains bound to its active durable round");
    expect(map).toContain("loop-scoped admission boundary");
    expect(map).toContain("shared owned-storage snapshot");
    expect(map).toMatch(/only transitions\s+bound to that round justify its durable fields/);
    expect(map).toContain("repair_round_delivery_identity_unsupported");
    expect(map).toContain("contained validated write-after-read");
    expect(map).toContain("repair_control_admission_failed");
    expect(map).toContain("Busy requires a proven different-token active holder");
    expect(map).toContain("acquisition_recovery_retained");
    expect(map).toContain("acquisition_recovery_unconfirmed");
    expect(map).toContain("Creation, inspection, and retention errors remain separately visible");
    expect(map).toContain("Read-only supervisor integration is implemented through one contained loop discovery");
    expect(map).toMatch(/Admission settlement is internal process\s+control, not proof evidence/);
    expect(map).toMatch(/Concurrency tests synchronize on acquired ownership/);
    expect(map).toContain("improvement with no deterioration");
    expect(map).toContain("emits action intents from a pure transition function");
    expect(map).toContain("automatic bounded advancement remains unimplemented");
  });

  it("preserves historical paths and keeps compatibility detail discoverable", async () => {
    const [dogfood, capabilityMap] = await Promise.all([text(DOGFOOD_PATH), text(CAPABILITY_MAP_PATH)]);
    expect(dogfood).toContain("docs/runbooks/internal-self-development-v1.md");
    expect(dogfood).toContain("docs/architecture/project-development-feedback-module-map.md");
    expect(dogfood).not.toContain("docs/compatibility/project-development/");
    expect(capabilityMap).toContain("docs/compatibility/project-development/project-development-feedback-module-map.md");
    await expect(access("docs/compatibility/project-development/project-development-feedback-module-map.md")).resolves.toBeUndefined();
  });
});
