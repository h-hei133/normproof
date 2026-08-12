import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { parseTaskManifest } from "../../src/manifest/task-manifest.js";

const RUNBOOK_PATH = "docs/runbooks/internal-supervisor.md";
const EXAMPLE_PATH = "examples/internal-supervisor/task.json";
const EXAMPLE_README_PATH = "examples/internal-supervisor/README.md";
const DOGFOOD_PATH = "docs/dogfood/runs/2026-07-10-internal-supervisor-agent-session.md";
const DELIVERY_DOGFOOD_PATH =
  "docs/dogfood/runs/2026-07-11-controlled-packet-delivery.md";
const INVOCATION =
  "tsx src/adapters/cli-supervisor/cli.ts --manifest examples/internal-supervisor/task.json -- agent-command agent-arg";
const STABLE_SOURCE_INVOCATION =
  "node --import tsx src/adapters/cli-supervisor/stable-attach/entry.ts attach --manifest examples/internal-supervisor/task.json -- agent-command agent-arg";

async function readText(path: string): Promise<string> {
  return readFile(path, "utf8");
}

describe("internal supervisor usage surface", () => {
  it("publishes a repeatable direct internal entry without adding a package script", async () => {
    const [runbook, exampleReadme, packageText] = await Promise.all([
      readText(RUNBOOK_PATH),
      readText(EXAMPLE_README_PATH),
      readText("package.json")
    ]);
    const packageJson = JSON.parse(packageText) as { scripts: Record<string, string> };

    expect(runbook).toContain(INVOCATION);
    expect(exampleReadme).toContain(INVOCATION);
    expect(Object.keys(packageJson.scripts).some((name) => name.includes("supervisor"))).toBe(false);
  });

  it("documents the stable source attach grammar, output, exit, and signal contracts", async () => {
    const [runbook, readme, packageText] = await Promise.all([
      readText(RUNBOOK_PATH),
      readText("README.md"),
      readText("package.json")
    ]);
    const packageJson = JSON.parse(packageText) as { bin?: unknown; exports?: unknown };
    const supervisorBin = Object.keys(packageJson.bin as Record<string, string>);

    for (const document of [runbook, readme]) {
      expect(document).toContain("np attach --manifest config/task.json -- agent-command agent-arg");
      expect(document).toContain(".normproof/task.json");
      expect(document).toContain("child stdout");
      expect(document).toContain("child stderr");
      expect(document).toContain("attach_exit");
      expect(document).toContain("attach_error");
      expect(document).toContain("128");
      expect(document).toContain("SIGHUP");
    }
    expect(runbook).toContain(STABLE_SOURCE_INVOCATION);
    expect(runbook).toContain("normproof.attach.event");
    expect(runbook).toContain("supported publication platform remains the existing Linux backend");
    // This suite owns the *source* attach grammar, which the sections above still assert. What it no
    // longer owns is the packaged command: the supervisor is retained as a role and retired as a
    // transport, so `np` is reachable through source execution and is not a `bin` the package ships.
    expect(supervisorBin).not.toContain("np");
    expect(packageJson.exports).toEqual({});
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
      "`normProfile` accepts one safe single-segment profile selector",
      "explicit `enforcementMode` is rejected before ownership and child spawn",
      "`constraints.includePatterns` and `constraints.excludePatterns`",
      "`/np verify 1`",
      "Numeric aliases are adapter-only",
      "session-lease.json",
      "another host fails closed",
      "definitely absent",
      "Durable status restoration",
      "close child stdin, wait for a bounded grace period, send `SIGTERM`, then send `SIGKILL`",
      "Pipe mode remains the default",
      "Explicit Linux",
      "terminal mode creates a controlling PTY"
    ]) {
      expect(runbook).toContain(requiredText);
    }
  });

  it("keeps supervisor records and pending behavior outside proof truth", async () => {
    const runbook = await readText(RUNBOOK_PATH);
    expect(runbook).toContain("`verdict.json`");
    expect(runbook).toContain("`ledger.json`");
    expect(runbook).toMatch(/process records?[^.]*not proof|not proof[^.]*process records?/i);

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
      "The audit independently recomputes result, pointer, rejection, ordering, uniqueness, eligibility, boundary, authority, source-kind, hash, size, path, and canonical-hash invariants.",
      "The compatibility adapter evaluates workflow prerequisites, makes one shared runtime call, and performs DTO conversion.",
      "3 to 63 lowercase hexadecimal characters",
      "Proof-owned durable publication and exact restoration are integrated through those existing Supervisor controls"
    ]) {
      expect(runbook).toContain(requiredText);
    }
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

  it("documents the exact read-only proof preview boundary", async () => {
    const runbook = await readText(RUNBOOK_PATH);
    for (const requiredText of [
      "- `/np preview`",
      "The exact internal `/np preview` command is implemented",
      "current replay-validated fully admitted Supervisor admission",
      "immutable `RunInputs`",
      "shared Proof Kernel and ledger preview builders",
      "exact command and exit-code evidence leaves",
      "writes no proof artifact",
      "grants no finalization authority",
      "never treats Supervisor process records as proof evidence"
    ]) {
      expect(runbook).toContain(requiredText);
    }
    expect(runbook).not.toMatch(/proof preview[^.]*(?:not implemented|outside the current capability)/i);
  });

  it("documents explicit single-generation repair control commands and their boundaries", async () => {
    const runbook = await readText(RUNBOOK_PATH);
    for (const document of [runbook]) {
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
    for (const document of [runbook]) {
      expect(document).toContain("Controlled intent execution is implemented");
      expect(document).toMatch(/fixed internal ceiling of 16 steps/);
      expect(document).toMatch(/No driver\s+record or enclosing transaction exists/);
      expect(document).toContain("readiness");
    }
    expect(runbook).toMatch(/external wait, approval,\s+terminal state, reconciliation attempt, unknown delivery, failure, recovery requirement, no progress, or\s+the fixed ceiling/);
    for (const document of [runbook]) {
      expect(document).toContain("/np intake completion <claim-file>");
      expect(document).toContain("CompletionClaim");
      expect(document).toContain("proof");
    }
    expect(runbook).toContain("exact canonical claim");
    expect(runbook).toContain("partial or ambiguous storage fails closed");
  });

  it("documents the real controlled packet delivery session", async () => {
    const [runbook, dogfood] = await Promise.all([
      readText(RUNBOOK_PATH),
      readText(DELIVERY_DOGFOOD_PATH)
    ]);

    for (const document of [runbook]) {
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
    const dogfood = await readText(DOGFOOD_PATH);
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
    const runbook = (await readText(RUNBOOK_PATH)).toLowerCase();
    const normalized = runbook.replace(/\s+/g, " ");
    expect(runbook).toMatch(/not proof evidence or proof truth/);
    expect(runbook).toContain("complete-before-visible");
    expect(runbook).toContain("explicit task and repair packet delivery");
    expect(runbook).toMatch(/termination_unconfirmed|uncertain child termination/);
    expect(runbook).toMatch(/ownership cleanup failure|lease cleanup failure/);
    expect(normalized).toContain("pipe mode remains the default");
    expect(normalized).toContain("explicit linux terminal mode creates a controlling pty");
    expect(normalized).toContain("forwards raw bytes");
    expect(normalized).toContain("restores the outer terminal");
    expect(normalized).toContain("controlled foreground process group");
    expect(normalized).toContain("owner-local control can perform the explicit operator handoff workflow");
    expect(runbook).toContain("/np handoff task");
    expect(runbook).toContain("/np confirm handoff <handoff-id>");
    expect(runbook).not.toMatch(/native terminal mode is unavailable|PTY transport is planned and not implemented/i);
  });
});
