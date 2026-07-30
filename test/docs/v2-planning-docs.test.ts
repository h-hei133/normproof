import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PACKET_TYPES } from "../../src/contracts/v2/agent-protocol/constants.js";

const PACKAGE_DIR = "docs/architecture/normproof-v2-plan";
const MANIFEST_PATH = join(PACKAGE_DIR, "manifest.json");
const INDEX_PATH = join(PACKAGE_DIR, "INDEX.md");
const PRODUCT_DEFINITION_PATH = join(PACKAGE_DIR, "01-product-definition.md");
const CAPABILITIES_PATH = join(PACKAGE_DIR, "02-v2-capabilities.md");
const DEVELOPMENT_PLAN_PATH = join(PACKAGE_DIR, "06-development-plan.md");
const SUPERVISOR_PATH = join(PACKAGE_DIR, "03-terminal-agent-supervisor.md");
const PROTOCOL_PATH = join(PACKAGE_DIR, "05-json-protocol-and-artifacts.md");
const BOUNDARIES_PATH = join(PACKAGE_DIR, "07-boundaries-and-decisions.md");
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
    expect(manifest.main_entry).toBe(
      "np attach --manifest <task-manifest> -- <agent-cli> [args...]"
    );

    for (const documentName of EXPECTED_PACKAGE_DOCUMENTS) {
      await expectFileExists(join(PACKAGE_DIR, documentName));
    }
    await expectFileExists(MANIFEST_PATH);
  });

  it("locks the implemented terminal-first supervisor boundary and main entry", async () => {
    const index = await readText(INDEX_PATH);
    const productDefinition = await readText(PRODUCT_DEFINITION_PATH);
    const boundaries = await readText(BOUNDARIES_PATH);

    expect(index).toContain(
      "NormProof v2 is a terminal-first proof sidecar and agent supervisor for norm-governed development work."
    );
    expect(productDefinition).toContain(
      "NormProof v2 is a terminal-first proof sidecar and agent supervisor for norm-governed development work."
    );
    expect(index).toContain("np attach --manifest <task-manifest> -- <agent-cli> [args...]");
    expect(productDefinition).toContain("np attach --manifest <task-manifest> -- <agent-cli> [args...]");
    expect(boundaries).toContain(
      "Planning documents must not describe planned v2 behavior as already implemented."
    );

  });

  it("separates implemented pipe transport from planned native terminal transport", async () => {
    const [product, capabilities, supervisor, protocol, boundaries] = await Promise.all([
      readText(PRODUCT_DEFINITION_PATH),
      readText(CAPABILITIES_PATH),
      readText(SUPERVISOR_PATH),
      readText(PROTOCOL_PATH),
      readText(BOUNDARIES_PATH)
    ]);
    const normalizedSupervisor = supervisor.replace(/\s+/g, " ");
    const normalizedBoundaries = boundaries.replace(/\s+/g, " ");

    for (const document of [product, capabilities, supervisor]) {
      expect(document).toContain("Pipe transport is implemented");
      expect(document).toContain("PTY transport is planned and not implemented");
      expect(document).not.toMatch(/PTY transport is implemented/i);
    }
    expect(capabilities).toContain("line-oriented supervised child session");
    expect(capabilities).not.toContain("normal terminal session");
    expect(normalizedSupervisor).toContain("Native terminal bytes belong to the attached application");
    expect(normalizedSupervisor).toContain("independent local control channel");
    expect(normalizedSupervisor).toContain("selected explicitly");
    expect(normalizedSupervisor).toContain("must not inspect the child command name");
    expect(normalizedSupervisor).toContain("Machine JSON framing is incompatible with native terminal mode");
    expect(normalizedSupervisor).toContain("child arguments remain unchanged");
    expect(normalizedSupervisor).toContain("must not use keyboard simulation");
    expect(protocol).toContain("proof evaluation and publication authority are transport-independent");
    expect(normalizedBoundaries).toContain("Core and engine do not know about PTY");
    expect(normalizedBoundaries).toContain("Runtime does not own PTY backends");
  });

  it("defines capability-driven adapter and session boundaries without implementing them", async () => {
    const [protocol, supervisor, boundaries] = await Promise.all([
      readText(PROTOCOL_PATH),
      readText(SUPERVISOR_PATH),
      readText(BOUNDARIES_PATH)
    ]);
    const normalizedProtocol = protocol.replace(/\s+/g, " ");

    for (const adapter of ["PipeAgentAdapter", "PtyAgentAdapter", "CodexAppServerAdapter", "AcpAgentAdapter"]) {
      expect(protocol).toContain(adapter);
    }
    for (const capability of [
      "line input", "raw terminal input", "terminal resize", "structured task delivery",
      "structured repair delivery", "automatic delivery settlement", "operator handoff",
      "structured result", "resume", "interrupt", "machine output",
      "foreground process-group settlement"
    ]) {
      expect(protocol).toContain(capability);
    }
    expect(protocol).toContain("AgentSessionTransport");
    expect(protocol).toContain("AgentSessionSettlement");
    expect(normalizedProtocol).toContain("Supervisor behavior will depend on declared capabilities");
    expect(normalizedProtocol).toContain("Structured delivery will be available only");
    expect(normalizedProtocol).toContain("not an agent command name or brand");
    expect(supervisor).toContain("automatic task and repair delivery will be available only");
    expect(supervisor).toContain("direct-child-only hooks");
    expect(boundaries).toMatch(/planned source ownership/i);
    expect(boundaries.replace(/\s+/g, " ")).toContain("No runtime contract is added by this documentation task");
  });

  it("keeps native control and operator handoff fail-closed and non-proof", async () => {
    const supervisor = await readText(SUPERVISOR_PATH);
    const normalizedSupervisor = supervisor.replace(/\s+/g, " ");

    for (const phrase of [
      "Unix domain socket", "no network listener", "no remote control",
      "restricted runtime-directory and descriptor permissions", "bounded requests",
      "strict field validation", "one command per request", "existing command parser",
      "attach owner remains the mutation authority", "does not write durable records directly",
      "live coordination records", "not proof records or authority objects"
    ]) {
      expect(normalizedSupervisor).toContain(phrase);
    }
    expect(normalizedSupervisor).toContain("only after the terminal session identity and ownership are fully established");
    expect(normalizedSupervisor).toContain("Operator confirmation is not agent acknowledgement");
    expect(normalizedSupervisor).toContain("does not prove that the agent received, understood, accepted, or executed");
    expect(normalizedSupervisor).toContain("run, session, packet identity, checkpoint, and repair round");
    expect(normalizedSupervisor).toContain("stale, conflicting, or mismatched confirmation");
    expect(normalizedSupervisor).toContain("does not create proof evidence or proof truth");
  });

  it("orders planned terminal capabilities and keeps support groups explicit", async () => {
    const [capabilities, developmentPlan] = await Promise.all([
      readText(CAPABILITIES_PATH),
      readText(DEVELOPMENT_PLAN_PATH)
    ]);
    const orderedNames = [
      "PTY interactive foundation",
      "local Supervisor control",
      "operator handoff and native Codex workflow",
      "installed native workflow acceptance",
      "structured Codex adapter"
    ];
    const positions = orderedNames.map((name) => developmentPlan.indexOf(name));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((left, right) => left - right));
    expect(developmentPlan.replace(/\s+/g, " ")).toContain("native interaction path and structured automation path remain parallel");
    expect(developmentPlan.replace(/\s+/g, " ")).toContain("not a prerequisite for PTY interaction");
    expect(developmentPlan).toContain("guaranteed containment of detached descendants remains unsupported");
    for (const heading of ["## Implemented", "## Planned", "## Not supported"]) {
      expect(capabilities).toContain(heading);
    }
    expect(capabilities).toContain("automatic structured injection into a native terminal interface");
    expect(capabilities).toContain("parsing terminal screen output to advance Supervisor state");
    expect(capabilities).toContain("single-terminal Supervisor command overlay");
    expect(capabilities).toContain("public package SDK");
  });

  it("keeps current ownership and planned repair-loop behavior distinct", async () => {
    const productDefinition = await readText(PRODUCT_DEFINITION_PATH);
    const boundaries = await readText(BOUNDARIES_PATH);

    expect(productDefinition).toContain("Stable command contract");
    expect(productDefinition).toContain("np attach --manifest <task-manifest> -- <agent-cli> [args...]");
    expect(productDefinition).toContain("tsx src/adapters/cli-supervisor/cli.ts --manifest");
    expect(productDefinition).toContain("Manual generation-bound Supervisor advancement is implemented.");
    expect(productDefinition).not.toContain("a repair loop driver");
    expect(boundaries).toContain("## Current source ownership");
    expect(boundaries).toContain("## Current test ownership");
    expect(boundaries).toContain("## Planned source ownership");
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

    expect(productDefinition).toContain("task packet initialization");
    expect(productDefinition).toContain("internal attach");
    expect(productDefinition).toContain("Ordinary Supervisor controls do not write");
    expect(productDefinition).toContain("sealed publication delegates final artifact creation");
    expect(supervisor).toContain("/np send task");
    expect(supervisor).toContain("/np send repair");
    for (const command of ["/np start", "/np next", "/np approve", "/np stop", "/np execute", "/np run"]) {
      expect(supervisor).toContain(command);
    }
    expect(supervisor).toContain("child input write outcome");
    expect(supervisor).toContain("never creates or executes a repair");
    expect(supervisor).toContain("tsx src/adapters/cli-supervisor/cli.ts");
    expect(supervisor).toContain(
      "node --import tsx src/adapters/cli-supervisor/stable-attach/entry.ts attach --manifest"
    );
    expect(developmentPlan).toContain("First internal supervisor session");
    expect(developmentPlan).toContain("`/np stop`, `/np execute`, `/np run`, and `/np exit`.");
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

    for (const phrase of [
      "physical path containment",
      "pre-write validation",
      "gate-time workspace freshness",
      "controlled storage failures",
      "hard byte ceiling",
      "verification pointer integrity"
    ]) {
      expect(productDefinition).toContain(phrase);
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
    expect(productDefinition).toMatch(/Internal Supervisor evidence\s+admission, read-only proof preview, sealed publication, publication recovery, and the stable attach\s+entry are implemented/);
    expect(productDefinition).toContain(
      "Enforcement, registry publication, public release readiness, additional"
    );
    const supervisor = await readText(SUPERVISOR_PATH);
    for (const path of [
      "repair-result/<result-record-id>.{json,meta.json}",
      "reconciliation/<result-record-id>.json",
      "reconciliation/attempts/<attempt-id>.json",
      "repair-control/<loop-id>/",
      "completion-claim/<record-id>.{json,meta.json}"
    ]) expect(supervisor).toContain(path);
  });

  it("locks the compact implemented capability and remaining boundary", async () => {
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
    expect(developmentPlan).toContain(
      "compact Supervisor capability line includes bounded durable non-proof admission plus read-only in-memory proof evaluation and ledger preview"
    );
    expect(developmentPlan).toContain(
      "proof-owned candidate and atomic store are sealed. Internal `/np publish` and `/np recover publication` provide Supervisor publication control and bounded recovery"
    );
    expect(developmentPlan).toContain("Stable source-level and installed attach are implemented");
    expect(developmentPlan).toContain("registry publication and removal of private-package protection");
    expect(developmentPlan).toContain("support beyond Node.js 24 on Linux");
    expect(index).toContain("## Current implementation line");
    expect(index).toMatch(/controlled\s+execution, automatic bounded repair advancement/);
    expect(index).not.toContain("Controlled execution is next");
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
