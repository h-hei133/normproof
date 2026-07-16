import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { parseTaskManifest } from "../../src/manifest/task-manifest.js";

const README_PATH = "README.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const SUPERVISOR_ARCHITECTURE_PATH =
  "docs/architecture/normproof-v2-plan/03-terminal-agent-supervisor.md";
const PRODUCT_DEFINITION_PATH =
  "docs/architecture/normproof-v2-plan/01-product-definition.md";
const DEVELOPMENT_PLAN_PATH = "docs/architecture/normproof-v2-plan/06-development-plan.md";
const RUNBOOK_PATH = "docs/runbooks/internal-supervisor.md";
const EXAMPLE_PATH = "examples/internal-supervisor/task.json";
const EXAMPLE_README_PATH = "examples/internal-supervisor/README.md";
const DOGFOOD_PATH = "docs/dogfood/runs/2026-07-10-internal-supervisor-agent-session.md";
const DELIVERY_DOGFOOD_PATH =
  "docs/dogfood/runs/2026-07-11-controlled-packet-delivery.md";
const INVOCATION =
  "tsx src/adapters/cli-supervisor/cli.ts --manifest examples/internal-supervisor/task.json -- agent-command agent-arg";

async function readText(path: string): Promise<string> {
  return readFile(path, "utf8");
}

describe("internal supervisor usage surface", () => {
  it("publishes a repeatable direct internal entry without adding a package script", async () => {
    const [readme, runbook, exampleReadme, packageText] = await Promise.all([
      readText(README_PATH),
      readText(RUNBOOK_PATH),
      readText(EXAMPLE_README_PATH),
      readText("package.json")
    ]);
    const packageJson = JSON.parse(packageText) as { scripts: Record<string, string> };

    expect(readme).toContain(INVOCATION);
    expect(runbook).toContain(INVOCATION);
    expect(exampleReadme).toContain(INVOCATION);
    expect(Object.keys(packageJson.scripts).some((name) => name.includes("supervisor"))).toBe(false);
  });

  it("provides a supported manifest example", async () => {
    const text = await readText(EXAMPLE_PATH);
    const manifest = parseTaskManifest(text, EXAMPLE_PATH);

    expect(manifest).toMatchObject({
      version: "0.5",
      taskId: "internal-supervisor-example",
      mode: "controlled_mutation",
      workspace: "../..",
      allowsMutation: true,
      verification: { required: true }
    });
    expect(manifest.verification.commands).toEqual([
      ["npm", "run", "typecheck"],
      ["npm", "test", "--", "test/adapters/cli-supervisor/"]
    ]);
    expect(manifest.constraints).toEqual({
      allowedPaths: ["src/**", "test/**", "docs/**", "examples/**"],
      forbiddenPaths: [".git/**", ".normproof/**", "node_modules/**"]
    });
    expect(manifest.normProfile).toBeUndefined();
    expect(manifest.enforcementMode).toBeUndefined();
    expect(manifest.constraints?.includePatterns).toBeUndefined();
    expect(manifest.constraints?.excludePatterns).toBeUndefined();
  });

  it("documents manifest, ownership, restoration, aliases, and shutdown behavior", async () => {
    const runbook = await readText(RUNBOOK_PATH);

    for (const requiredText of [
      "The child starts in the physical git top-level declared by `workspace`.",
      "Arguments after the first `--` are passed to the child unchanged.",
      "Supported manifest fields",
      "Rejected manifest fields",
      "`allowsMutation` must be `true`",
      "`normProfile` and `enforcementMode`",
      "`constraints.includePatterns` and `constraints.excludePatterns`",
      "`/np verify 1`",
      "Numeric aliases are adapter-only",
      "session-lease.json",
      "another host fails closed",
      "definitely absent",
      "Durable status restoration",
      "close child stdin, wait for a bounded grace period, send `SIGTERM`, then send `SIGKILL`",
      "line-oriented and pipe-based",
      "Full terminal control",
      "not promised"
    ]) {
      expect(runbook).toContain(requiredText);
    }
  });

  it("keeps supervisor records and pending behavior outside proof truth", async () => {
    const documents = await Promise.all([
      readText(README_PATH),
      readText(STRUCTURE_PATH),
      readText(SYSTEM_MAP_PATH),
      readText(SUPERVISOR_ARCHITECTURE_PATH),
      readText(RUNBOOK_PATH)
    ]);

    for (const document of documents.filter((_, index) => index !== 1)) {
      expect(document).toContain("verdict.json");
      expect(document).toContain("ledger.json");
      expect(document).toMatch(/process records?[^.]*not proof|not proof[^.]*process records?/i);
    }
    expect(documents[1]).toContain("`verdict.json`");
    expect(documents[1]).toContain("`ledger.json`");
    expect(documents[1]).toContain("process records");

    for (const requiredText of [
      "`/np send task`",
      "`/np send repair`",
      "Canonical JSON packets remain packet truth.",
      "Delivery status does not prove agent receipt, understanding, execution, or repair success.",
      "Automatic repair execution is not implemented.",
      "Automatic bounded repair advancement is implemented through exact `/np run`.",
      "The task manifest may carry one optional immutable `repairControl` policy",
      "Each high-level operation initializes or commits at most one generation",
      "Completion-claim intake is implemented through exact `/np intake completion <claim-file>`.",
      "Final proof is not implemented."
    ]) {
      expect(await readText(RUNBOOK_PATH)).toContain(requiredText);
    }
    const runbook = await readText(RUNBOOK_PATH);
    expect(runbook).toContain("The four exact Supervisor");
    expect(runbook).toContain("an explicit");
    expect(runbook).toContain("committed head");
    expect(runbook).toContain("sequence-zero head as one admitted commit");
    expect(runbook).toContain("contained validated write-after-read");
    expect(runbook).toContain("repair_control_admission_failed");
    expect(runbook).toContain("Busy requires a proven different-token active holder");
    expect(runbook).toContain("acquisition_recovery_retained");
    expect(runbook).toContain("acquisition_recovery_unconfirmed");
    expect(runbook).toContain("Creation, inspection, and retention errors remain separately visible");
    expect(runbook).toContain("Supervisor integration discovers at most one contained repair-control loop");
    expect(runbook).toMatch(/Admission\s+settlement is internal process control, not proof evidence/);
    expect(runbook).toContain("repair_round_delivery_identity_unsupported");
    expect(runbook).toContain("Manual generation-bound Supervisor advancement is implemented");
    expect(runbook).toContain("workspace-only change");
    expect(runbook).toContain("remain separate and replayed");
    expect(runbook).toContain("cannot roll backward");
    expect(runbook).toContain("approval advances once");
  });

  it("documents implemented completion intake and bounded advancement without stale boundaries", async () => {
    const [product, supervisor, map, runbook] = await Promise.all([
      readText(PRODUCT_DEFINITION_PATH),
      readText(SUPERVISOR_ARCHITECTURE_PATH),
      readText(SYSTEM_MAP_PATH),
      readText(RUNBOOK_PATH)
    ]);

    expect(product).toContain("Completion-claim intake is implemented");
    expect(supervisor).toContain("Completion-claim intake is explicit");
    expect(map).toContain("Automatic bounded repair advancement is implemented");
    expect(runbook).toContain("Completion-claim intake is implemented");

    for (const document of [product, supervisor, runbook]) {
      expect(document).not.toMatch(/completion[ -]claim handling[^.]*not implemented/i);
      expect(document).not.toMatch(/completion[ -]claims?[^.]*outside the current capability/i);
    }
    expect(map).not.toMatch(/automatic bounded (?:repair )?advancement[^.]*not implemented/i);

    for (const document of [product, supervisor, map, runbook]) {
      expect(document).toMatch(/evidence admission[^.]*(?:not implemented|unimplemented)|does not implement[^.]*evidence admission/i);
      expect(document).toMatch(/final proof[^.]*(?:not implemented|unimplemented)|does not implement[^.]*final proof/i);
      expect(document).toContain("verdict.json");
      expect(document).toContain("ledger.json");
    }
  });

  it("documents explicit single-generation repair control commands and their boundaries", async () => {
    const [readme, runbook, supervisor, plan] = await Promise.all([
      readText(README_PATH),
      readText(RUNBOOK_PATH),
      readText(SUPERVISOR_ARCHITECTURE_PATH),
      readText(DEVELOPMENT_PLAN_PATH)
    ]);
    for (const document of [readme, runbook, supervisor, plan]) {
      for (const command of ["/np start", "/np next", "/np approve", "/np stop", "/np execute", "/np run"]) {
        expect(document).toContain(command);
      }
      expect(document).toMatch(/at most one\s+(?:durable\s+)?generation/i);
      expect(document).toContain("Readiness intents remain process guidance");
      expect(document).toContain("completion_candidate");
    }
    expect(runbook).toContain("canonical prerequisite");
    expect(runbook).toContain("approval pause");
    expect(runbook).toContain("immutable repair-control policy");
    expect(runbook).toMatch(/`\/np stop`\s+stops only the repair-control loop/);
    expect(runbook).toMatch(/`\/np exit`\s+exits the Supervisor session/);
    for (const document of [readme, runbook, supervisor, plan]) {
      expect(document).toContain("Controlled intent execution is implemented");
      expect(document).toMatch(/fixed internal ceiling of 16 steps/);
      expect(document).toMatch(/No driver\s+record or enclosing transaction exists/);
      expect(document).toContain("readiness");
    }
    expect(runbook).toMatch(/external wait, approval,\s+terminal state, reconciliation attempt, unknown delivery, failure, recovery requirement, no progress, or\s+the fixed ceiling/);
    expect(plan).toContain("| Completion-claim intake | completed |");
    for (const document of [readme, runbook, supervisor, plan]) {
      expect(document).toContain("/np intake completion <claim-file>");
      expect(document).toContain("CompletionClaim");
      expect(document).toContain("proof");
    }
    expect(runbook).toContain("exact canonical claim");
    expect(runbook).toContain("partial or ambiguous storage fails closed");
  });

  it("documents the real controlled packet delivery session", async () => {
    const [readme, structure, systemMap, runbook, dogfood] = await Promise.all([
      readText(README_PATH),
      readText(STRUCTURE_PATH),
      readText(SYSTEM_MAP_PATH),
      readText(RUNBOOK_PATH),
      readText(DELIVERY_DOGFOOD_PATH)
    ]);

    for (const document of [readme, runbook]) {
      expect(document).toContain(DELIVERY_DOGFOOD_PATH);
      expect(document).toContain("explicit task and repair packet delivery");
    }
    for (const requiredText of [
      "run_controlled_packet_delivery_20260711",
      "repair_required",
      "TASK_PACKET_ACK runId=run_controlled_packet_delivery_20260711",
      "No repair result intake occurred.",
      "No automatic repair occurred.",
      "No `verdict.json` or `ledger.json` was written."
    ]) {
      expect(dogfood).toContain(requiredText);
    }
  });

  it("keeps the historical coding-agent dogfood record accurate", async () => {
    const [readme, structure, systemMap, dogfood] = await Promise.all([
      readText(README_PATH),
      readText(STRUCTURE_PATH),
      readText(SYSTEM_MAP_PATH),
      readText(DOGFOOD_PATH)
    ]);

    expect(readme).toContain(DOGFOOD_PATH);
    expect([structure, systemMap]).toHaveLength(2);
    expect(dogfood).toContain("No `verdict.json` or `ledger.json` was written.");
    expect(dogfood).toContain("The current supervisor remains line-oriented.");
  });

  it("documents safe manual recovery for retained ownership", async () => {
    const runbook = await readText(RUNBOOK_PATH);
    const normalized = runbook.toLowerCase();
    for (const requiredText of [
      "inspect the recorded host",
      "inspect both the owner process id and child process id",
      "confirm both processes are absent",
      "child process may exist",
      "preserve a copy of `session-lease.json`",
      "remove the lease manually only after confirmation",
      "attach again",
      "elapsed time alone is not sufficient",
      "ownership from another host remains fail closed",
      "no automatic force-unlock command"
    ]) {
      expect(normalized).toContain(requiredText);
    }
  });

  it("locks completed lifecycle hardening and the next capability direction", async () => {
    const documents = await Promise.all([
      readText(README_PATH),
      readText(STRUCTURE_PATH),
      readText(SYSTEM_MAP_PATH),
      readText(SUPERVISOR_ARCHITECTURE_PATH),
      readText(DEVELOPMENT_PLAN_PATH),
      readText(RUNBOOK_PATH)
    ]);
    for (const document of documents.filter((_, index) => index !== 1)) {
      const normalized = document.toLowerCase();
      expect(normalized).toMatch(/not proof evidence or proof truth/);
    }
    for (const document of [documents[0]!, documents[3]!, documents[4]!, documents[5]!]) {
      const normalized = document.toLowerCase();
      expect(normalized).toContain("complete-before-visible");
      expect(normalized).toContain("explicit task and repair packet delivery");
      expect(normalized).toMatch(/termination_unconfirmed|uncertain child termination/);
      expect(normalized).toMatch(/ownership cleanup failure|lease cleanup failure/);
    }
    const developmentPlan = documents[4]!;
    expect(developmentPlan).toContain("Internal lifecycle hardening");
    expect(developmentPlan).toMatch(/repair result intake and single reconciliation/i);
  });
});
