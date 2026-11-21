import { access, readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const README_PATH = "README.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const PLAN_PATH = "docs/architecture/normproof-v2-plan/06-development-plan.md";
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
      "## Sidecar proof kernel",
      "## Retired: the terminal supervisor",
      "## Implemented: the delivery surfaces",
      "## Compatibility surfaces",
      "## Current boundaries",
      "verdict.json",
      "ledger.json",
      "RunInputs"
    ]) expect(map).toContain(phrase);
    // The transport is retired, so the map must not present its vocabulary as implemented behaviour. These
    // are the sentences the map carried until `9761fd3` removed their subjects; the retirement left them in
    // place and this lock is what would have caught that.
    for (const retired of [
      "Pipe transport remains the default",
      "Linux PTY transport is implemented",
      "confirmed Agent session settlement",
      "controlled foreground process group",
      "Repair result intake and one reconciliation",
      "internal bounded repair control foundation"
    ]) expect(map, `map still presents retired behaviour as current: ${retired}`).not.toContain(retired);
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
    // STRUCTURE.md owned entries for the session transport until it was retired. The lock now runs the other
    // way: no ownership entry may name a module that is gone, which is the AGENTS.md rule that a retirement
    // leaving a documentation lock is incomplete.
    for (const retired of [
      "session-lifecycle/agent-session/pipe.ts",
      "session-lifecycle/agent-session/settlement.ts",
      "cli-supervisor/local-control",
      "runtime/repair-control",
      "runtime/proof-publication-store"
    ]) expect(structure, `STRUCTURE.md still owns removed module ${retired}`).not.toContain(retired);
    // And it names the owners the retirement created.
    for (const current of [
      "src/engine/norm-prose-compiler.ts",
      "src/engine/artifacts/sarif-report-builder.ts",
      "src/core/progress-fingerprint.ts"
    ]) expect(structure).toContain(current);
  });

  it("keeps the installed command and its packaging boundary aligned", async () => {
    const map = await text(MAP_PATH);
    // One command, four subcommands. The second command and its transports are retired, so the packaging
    // boundary is what remains to lock.
    expect(map).toContain("`normproof init`");
    expect(map).toContain("`normproof judge`");
    expect(map).toContain("`normproof gate write`");
    expect(map).toContain("`normproof gate stop`");
    expect(map).toContain("declares TypeScript 5.9.3 as a pinned runtime dependency");
    expect(map).toContain("isolated installation on Node.js 24 and Linux");
    expect(map).toContain("installed\nworkflow dogfood");
    expect(map).toContain("Registry publication, public release readiness,");
    expect(map).toContain("stateless");
    for (const retired of ["private package bin `np`", "installed PTY acceptance", "repair loop driver"])
      expect(map, `map still advertises retired surface ${retired}`).not.toContain(retired);
  });

  it("keeps the four delivery surfaces and the three open gaps on the map", async () => {
    const map = await text(MAP_PATH);
    for (const phrase of [
      "norm-prose-compiler.ts",
      "sarif-report-builder.ts",
      "junit-report-builder.ts",
      "progress-fingerprint.ts",
      "the obligation expression grammar",
      "byte for byte",
      "nineteen obligations and zero proof gaps",
      "function ceiling remains advisory",
      "lockfile hash and bundle identity"
    ]) expect(map).toContain(phrase);
    // The shell-wrapped write ceiling remains recorded, while Stop now runs bounded converging repair rounds (D13 Amendment).
    expect(map).toContain("wrapped in a shell command");
    expect(map).toContain("up to three strictly improving repair rounds");
  });

  it("keeps the compact product line as history and out of the current map", async () => {
    const [plan, map] = await Promise.all([text(PLAN_PATH), text(MAP_PATH)]);
    // The plan document keeps its completed capability table: it is a historical planning record and its
    // contents are not a claim about the current tree. The map is the claim about the current tree, so the
    // repair-control vocabulary that plan still carries must not appear there.
    for (const retired of [
      "internal bounded repair control foundation",
      "append-only transition history by replay",
      "workspace churn alone is not progress",
      "loop-scoped admission boundary",
      "repair_control_admission_failed",
      "acquisition_recovery_unconfirmed"
    ]) expect(map, `map still describes retired repair control: ${retired}`).not.toContain(retired);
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
    // The process-record layout these paths described belonged to the retired transport. The map must not
    // present a durable layout no code writes.
    for (const path of [
      "repair-result/<result-record-id>.{json,meta.json}",
      "reconciliation/<result-record-id>.json",
      "repair-control/<loop-id>/{loop.json,head.json}",
      "completion-claim/<record-id>.{json,meta.json}"
    ]) expect(map, `map still declares a retired record layout: ${path}`).not.toContain(path);
  });

  it("keeps compatibility detail discoverable", async () => {
    const capabilityMap = await text(CAPABILITY_MAP_PATH);
    expect(capabilityMap).toContain("docs/compatibility/project-development/project-development-feedback-module-map.md");
    await expect(access("docs/compatibility/project-development/project-development-feedback-module-map.md")).resolves.toBeUndefined();
  });
});
