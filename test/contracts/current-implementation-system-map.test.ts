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
      "## Current boundaries",
      "verdict.json",
      "ledger.json",
      "process records",
      "Repair result intake",
      "single reconciliation",
      "Pipe transport remains the default",
      "confirmed Agent session settlement",
      "Linux PTY transport is implemented",
      "controlled foreground process group"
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
    expect(structure).toContain("session-lifecycle/agent-session/pipe.ts");
    expect(structure).toContain("session-lifecycle/agent-session/settlement.ts");
  });

  it("keeps stable attach and installed packaging boundaries aligned", async () => {
    const map = await text(MAP_PATH);
    expect(map).toContain("stable source-level contract is `np attach --manifest");
    expect(map).toContain("`np attach --terminal --manifest");
    expect(map).toContain("exact `.normproof/task.json` convenience rule");
    expect(map).toContain("tsx src/adapters/cli-supervisor/cli.ts --manifest");
    expect(map).toContain("private package bin `np`");
    expect(map).toContain("isolated installation on Node.js 24 and Linux");
    expect(map).toContain("Automated installed workflow dogfood");
    expect(map).toContain("installed PTY acceptance");
    expect(map).toContain("Registry publication, public release readiness, additional platform");
    expect(map).not.toContain("repair loop driver");
    expect(map).toContain("Linux PTY transport is implemented");
  });

  it("keeps the compact product line and current repair boundary", async () => {
    const [plan, map] = await Promise.all([text(PLAN_PATH), text(MAP_PATH)]);
    for (const [capability, status] of [
      ["Controlled packet delivery", "completed"],
      ["Repair result intake and single reconciliation", "completed"],
      ["Bounded repair-control foundation", "completed"],
      ["Manual generation-bound supervisor advancement", "completed"],
      ["Deterministic intent fulfilment and execution readiness", "completed"],
      ["Controlled intent execution", "completed"],
      ["Automatic bounded repair advancement", "completed"],
      ["Completion-claim intake", "completed"]
    ]) expect(plan).toContain(`| ${capability} | ${status} |`);
    const activeTable = plan.slice(plan.indexOf("## Compact product line"), plan.indexOf("## Established product line"));
    expect(activeTable).not.toContain("closeout");
    expect(activeTable).not.toContain("patch");
    expect(plan).not.toContain("### v2.2");
    expect(plan).not.toContain("### v2.3");
    expect(plan).not.toContain("### v2.4");
    expect(plan).toContain("The bounded repair-control foundation is completed");
    expect(plan).toContain("Readiness intents remain process guidance");
    expect(plan).toContain("Manual generation-bound Supervisor advancement is implemented");
    expect(plan).toContain("Deterministic intent fulfilment and execution readiness are implemented");
    expect(plan).toContain("Controlled intent execution is implemented");
    expect(plan).toContain("Automatic bounded repair advancement is implemented");
    expect(plan).toContain("/np intake completion <claim-file>");
    expect(plan).toContain("compact Supervisor capability line includes bounded durable non-proof admission plus read-only in-memory proof evaluation and ledger preview");
    expect(plan).toContain("proof-owned candidate and atomic store are sealed");
    expect(plan).toContain("Stable source-level and installed attach are implemented");
    expect(plan).toContain("registry publication and removal of private-package protection");
    expect(plan).toContain("grants no proof authority");
    expect(plan).toContain("capture operation time internally");
    expect(plan).toContain("Busy requires a proven different-token active holder");
    expect(plan).toContain("acquisition_recovery_retained");
    expect(plan).toContain("acquisition_recovery_unconfirmed");
    expect(plan).toContain("Creation, inspection, and retention errors remain separately visible");
    expect(plan).toContain("Supervisor integration uses single-loop discovery, stable full-content admission/head/directory observation");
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
    expect(map).toContain("Supervisor integration uses one contained loop discovery, stable full-content admission/head/directory observation");
    expect(map).toMatch(/Admission settlement is internal process\s+control, not proof evidence/);
    expect(map).toMatch(/Concurrency tests synchronize on acquired ownership/);
    expect(map).toContain("improvement with no deterioration");
    expect(map).toContain("emits action intents from a pure transition function");
    expect(map).toContain("Automatic bounded repair advancement is implemented");
    expect(map).toContain("The audit independently recomputes result, pointer, rejection, ordering, uniqueness, eligibility, boundary, authority, source-kind, hash, size, path, and canonical-hash invariants.");
    expect(map).toContain("The compatibility adapter evaluates workflow prerequisites, makes one shared runtime call, and performs DTO conversion.");
    expect(map).toContain("3 to 63 lowercase hexadecimal characters");
    for (const path of [
      "repair-result/<result-record-id>.{json,meta.json}",
      "reconciliation/<result-record-id>.json",
      "reconciliation/attempts/<attempt-id>.json",
      "repair-control/<loop-id>/{loop.json,head.json}",
      "completion-claim/<record-id>.{json,meta.json}"
    ]) expect(map).toContain(path);
    expect(map).toContain("Runtime-owned high-level start,");
    expect(map).toMatch(/start,\s+advance, approve, and stop operations/);
    expect(map).toContain("one operation initializes or commits at most one generation");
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
