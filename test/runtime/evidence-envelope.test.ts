import { mkdir, mkdtemp, readFile, rm, symlink, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { collectEvidence } from "../../src/adapters/sidecar-file/evidence-collector.js";
import { byteHash } from "../../src/adapters/sidecar-file/capture.js";
import { runSidecarCli } from "../../src/adapters/sidecar-file/cli.js";
import { validateEvidenceManifest, type EvidenceSource } from "../../src/contracts/sidecar/evidence-manifest-contracts.js";
import { GRAPH_SAFETY } from "../../src/contracts/sidecar/graph-budget.js";
import { createEvidenceEnvelope, validateEvidenceEnvelope, type EvidenceEnvelope } from "../../src/contracts/sidecar/evidence-envelope.js";
import { validateLedgerArtifact } from "../../src/contracts/artifacts/ledger-contracts.js";
import { readEvidenceContentTyped } from "../../src/contracts/base/interface-contracts.js";
import { evidenceFailureCause } from "../../src/engine/proof/expression/evaluate.js";
import { EVIDENCE_FAILURE_CAUSES, validateObligationExpression } from "../../src/contracts/proof/obligation-expression.js";
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import { runSidecarCheck } from "../../src/runtime/sidecar-check-run.js";
import { parseNormProfile } from "../../src/manifest/norm-profile.js";
import { readModuleGraph } from "../../src/engine/proof/expression/graph.js";

const roots: string[] = [];
afterEach(async () => { for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true }); });

async function fixture() {
  await mkdir(".normproof/tmp", { recursive: true });
  const root = await mkdtemp(".normproof/tmp/envelope-");
  roots.push(root);
  await mkdir(join(root, "workspace"));
  await mkdir(join(root, "norm-packs", "capture-test"), { recursive: true });
  await writeFile(join(root, "norm-packs", "capture-test", "profile.json"), JSON.stringify({
    id: "capture-test", version: "1", name: "Capture contract", domain: "software", description: "Capture contract",
    obligationTemplates: [{
      id: "captured", title: "Declared evidence was captured", source: "capture-test", type: "evidence",
      severity: "blocking", requiredWhen: { kind: "always" }, requiredEvidence: ["sample"],
      requiredAuthority: "A0", expression: { kind: "present", evidenceId: "sample" }
    }]
  }));
  await writeFile(join(root, "input.json"), JSON.stringify({
    runId: "capture-run", taskText: "Judge declared evidence.", taskAllowsMutation: false, evidences: {},
    taskManifest: { version: "0.5", taskId: "capture-run", normProfile: "capture-test", mode: "read_only",
      goal: "Judge declared evidence.", workspace: ".", allowsMutation: false,
      verification: { required: false, commands: [] } }
  }));
  return root;
}

async function judge(root: string, source: EvidenceSource, output: string, maxFileBytes?: number) {
  const manifest = validateEvidenceManifest({ version: "0.1.0", workspace: "workspace", entries: [{ id: "sample", source }],
    ...(maxFileBytes === undefined ? {} : { maxFileBytes }) });
  await writeFile(join(root, "manifest.json"), JSON.stringify(manifest));
  const result = await runSidecarCli({ inputPath: join(root, "input.json"), outputDir: join(root, output),
    evidenceManifestPath: join(root, "manifest.json"), profileRootDir: root });
  expect(result.result.errors).toEqual([]);
  const ledgerText = await readFile(join(root, output, "ledger.json"), "utf8");
  const ledger = JSON.parse(ledgerText) as ProofObligationLedger;
  expect(validateLedgerArtifact(ledger)).toMatchObject({ status: "pass", schemaVersion: "0.9" });
  const envelope = ledger.evidenceEnvelope as EvidenceEnvelope;
  expect(validateEvidenceEnvelope(envelope)).toEqual([]);
  return { result, ledger, envelope, ledgerText, verdict: await readFile(join(root, output, "verdict.json"), "utf8"),
    report: await readFile(join(root, output, "report.md"), "utf8") };
}

describe("captured evidence envelope", () => {
  for (const cause of ["missing", "unreadable", "denied", "oversized", "invalid", "unsupported"] as const) {
    it(`attributes a real ${cause} capture and accepts its repaired counterpart`, async () => {
      const root = await fixture();
      let source: EvidenceSource = { kind: "file", path: "sample.txt" };
      let maxBytes: number | undefined;
      if (cause === "unreadable") {
        // ENOTDIR from a real filesystem lookup, independent of effective uid.
        await writeFile(join(root, "workspace", "sample.txt"), "regular file");
        source = { kind: "file", path: "sample.txt/child" };
      } else if (cause === "denied") {
        await writeFile(join(root, "outside.txt"), "outside");
        await symlink("../outside.txt", join(root, "workspace", "sample.txt"));
      } else if (cause === "oversized") {
        maxBytes = 8;
        await writeFile(join(root, "workspace", "sample.txt"), "more than eight bytes");
      } else if (cause === "invalid") {
        source = { kind: "record-projection", path: "sample.txt", fields: ["id"] };
        await writeFile(join(root, "workspace", "sample.txt"), "{ not json secret body");
      } else if (cause === "unsupported") {
        source = { kind: "module-graph", pattern: "*.rs" };
        await writeFile(join(root, "workspace", "module.rs"), "fn main() {}");
      }
      const failed = await judge(root, source, "failed", maxBytes);
      expect(failed.envelope.captures.sample.status).toBe(cause);
      expect(failed.envelope.captureFailures).toEqual([{ evidenceId: "sample", cause }]);
      expect(failed.result.result.verdictStatus).toBe("not_proven");
      expect(failed.ledger.obligations[0].status).toBe("open");
      expect(JSON.parse(failed.verdict).obligations[0].reason).toContain(cause);
      expect(failed.ledgerText).not.toContain("secret body");
      expect(failed.ledgerText).not.toContain(process.cwd());
      await rm(join(root, "workspace", "sample.txt"), { force: true, recursive: true });
      if (cause === "unreadable") {
        await mkdir(join(root, "workspace", "sample.txt"));
        await writeFile(join(root, "workspace", "sample.txt", "child"), "ok");
      } else if (cause === "unsupported") {
        await rm(join(root, "workspace", "module.rs"));
        await writeFile(join(root, "workspace", "module.ts"), "export const a = 1;");
        source = { kind: "module-graph", pattern: "*.ts" };
      } else {
        await writeFile(join(root, "workspace", "sample.txt"), cause === "invalid" ? '[{"id":"ok"}]' : "ok");
      }
      const repaired = await judge(root, source, "repaired", maxBytes);
      expect(repaired.envelope.captures.sample.status).toBe("present");
      expect(repaired.envelope.captureFailures).toEqual([]);
      expect(repaired.result.result.verdictStatus).toBe("proven");
    });
  }

  it("distinguishes clean empty collection from an inaccessible collection root", async () => {
    const root = await fixture();
    const clean = await judge(root, { kind: "file-set", pattern: "*.ts" }, "clean");
    await writeFile(join(root, "workspace", "src"), "not a directory");
    const failed = await judge(root, { kind: "file-set", pattern: "src/*.ts" }, "failed");
    expect(clean.envelope.captures.sample.status).toBe("present");
    expect(clean.envelope.artifactHashes.sample).toBe(byteHash(""));
    expect(failed.envelope.captures.sample.status).toBe("unreadable");
    expect(failed.envelope.captures.sample.artifactHash).toBeNull();
    expect(failed.envelope.sourceSnapshot).not.toBe(clean.envelope.sourceSnapshot);
  });

  it("replays frozen input byte for byte and binds byte, profile and manifest changes", async () => {
    const root = await fixture();
    await writeFile(join(root, "workspace", "sample.txt"), "original");
    const source = { kind: "file", path: "sample.txt" } as const;
    const first = await judge(root, source, "first");
    await utimes(join(root, "workspace", "sample.txt"), 1, 1);
    const second = await judge(root, source, "second");
    expect(second.verdict).toBe(first.verdict);
    expect(second.report).toBe(first.report);
    const mask = (text: string) => { const parsed = JSON.parse(text); delete parsed.generatedAt; return JSON.stringify(parsed); };
    expect(mask(second.ledgerText)).toBe(mask(first.ledgerText));
    await writeFile(join(root, "workspace", "sample.txt"), "modified");
    const changed = await judge(root, source, "changed");
    expect(changed.envelope.sourceSnapshot).not.toBe(first.envelope.sourceSnapshot);
    expect(changed.envelope.artifactHashes.sample).toBe(byteHash("modified"));
    const limited = await judge(root, source, "limited", 1024);
    expect(limited.envelope.manifestHash).not.toBe(changed.envelope.manifestHash);
    const profilePath = join(root, "norm-packs", "capture-test", "profile.json");
    const profile = JSON.parse(await readFile(profilePath, "utf8"));
    profile.description = "Changed profile content under the same id";
    await writeFile(profilePath, JSON.stringify(profile));
    const reprofiled = await judge(root, source, "reprofiled", 1024);
    expect(reprofiled.envelope.profile.hash).not.toBe(limited.envelope.profile.hash);
  });

  it("hashes file bytes once and exposes metadata-only pointers even without an obligation read", async () => {
    const root = await fixture();
    const bytes = Buffer.from([0xff, 0xfe, 0, 10]);
    await writeFile(join(root, "workspace", "bytes.bin"), bytes);
    const manifest = validateEvidenceManifest({ version: "0.1.0", workspace: "workspace",
      entries: [{ id: "sample", source: { kind: "file", path: "bytes.bin" } }] });
    const captured = await collectEvidence(manifest, root);
    const pointer = captured.evidences.sample;
    expect(pointer.hash).toBe(byteHash(bytes));
    expect(pointer.contentLoaded).toBe(false);
    expect(pointer).not.toHaveProperty("content");
    await rm(join(root, "workspace", "bytes.bin"));
    expect(captured.fileSetListings.sample).toBe(bytes.toString("utf8"));
  });

  it("keeps unsupported out of obligation status and rejects conflicting or unknown envelope fields", async () => {
    const root = await fixture();
    await writeFile(join(root, "workspace", "sample.txt"), "ok");
    const { ledger, envelope } = await judge(root, { kind: "file", path: "sample.txt" }, "out");
    for (const mutation of [
      { ...envelope, rawContent: "forbidden" },
      { ...envelope, version: "unknown" },
      { ...envelope, artifactHashes: { sample: byteHash("foreign") } },
      { ...envelope, captureFailures: [{ evidenceId: "sample", cause: "unsupported" }] }
    ]) expect(validateEvidenceEnvelope(mutation).length).toBeGreaterThan(0);
    expect(validateLedgerArtifact({ ...ledger, evidenceEnvelope: { ...envelope, runId: "foreign" } }).status).toBe("fail");
    expect(validateLedgerArtifact({ ...ledger, obligations: [{ ...ledger.obligations[0], status: "unsupported" }] }).status).toBe("fail");
    expect(validateLedgerArtifact({ ...ledger, version: "0.8" }).status).toBe("fail");
  });

  it("rejects conflicting capture bindings before emitting any artifact", async () => {
    const root = await fixture();
    await writeFile(join(root, "workspace", "sample.txt"), "ok");
    const manifest = validateEvidenceManifest({ version: "0.1.0", workspace: "workspace",
      entries: [{ id: "sample", source: { kind: "file", path: "sample.txt" } }] });
    const captured = await collectEvidence(manifest, root);
    const profile = parseNormProfile(await readFile(join(root, "norm-packs", "capture-test", "profile.json"), "utf8"));
    const envelope = createEvidenceEnvelope(captured.captureMetadata, "capture-run", profile, "proven", captured.evidences, captured.authorities);
    expect(createEvidenceEnvelope(captured.captureMetadata, "capture-run", profile, "proven", captured.evidences, captured.authorities)).toEqual(envelope);
    const input = JSON.parse(await readFile(join(root, "input.json"), "utf8"));
    for (const field of ["artifactHash", "authority", "path", "status"] as const) {
      const metadata = structuredClone(captured.captureMetadata);
      Object.assign(metadata.captures.sample, { [field]: field === "status" ? "unsupported" : "foreign" });
      const emitted: string[] = [];
      await expect(runSidecarCheck({ ...input, evidences: captured.evidences }, {
        reader: async pointer => ({ content: captured.fileSetListings[pointer.id] }),
        captureMetadata: metadata, authorities: captured.authorities, profileRootDir: root,
        artifactWriter: async path => { emitted.push(path); }
      })).rejects.toThrow(/capture binding/);
      expect(emitted).toEqual([]);
    }
  });

  it("records the same explicit admission and evaluation limits through the CLI", async () => {
    const root = await fixture();
    await writeFile(join(root, "workspace", "a.ts"), "import { absent } from './absent.js';\n");
    const profilePath = join(root, "norm-packs", "capture-test", "profile.json");
    const profile = JSON.parse(await readFile(profilePath, "utf8"));
    profile.obligationTemplates[0].expression = { kind: "acyclic", evidenceId: "sample" };
    await writeFile(profilePath, JSON.stringify(profile));
    const source = { kind: "module-graph", pattern: "*.ts", resources: {
      version: "1", sourceSnapshot: `sha256:${"b".repeat(64)}`,
      accepted: { ...GRAPH_SAFETY, resolvedEdges: 0, unresolvedHoles: 1, evalSteps: 0 }, growth: { resolvedEdges: 1 }
    } } as const;
    const graph = await judge(root, source, "graph");
    expect(graph.envelope.captures.sample.limits).toEqual({ maxPaths: GRAPH_SAFETY.paths, maxFileBytes: 1048576,
      maxGraphEdges: 1, maxGraphHoles: 1, expressionMaxGraphEdges: 1, expressionMaxGraphSteps: 0,
      maxGraphListingBytes: GRAPH_SAFETY.listingBytes, maxGraphSourceBytes: GRAPH_SAFETY.totalSourceBytes,
      maxGraphSpecifierBytes: GRAPH_SAFETY.specifierBytes, maxDirectoryEntries: GRAPH_SAFETY.directoryEntries,
      maxPendingDirectories: GRAPH_SAFETY.pendingDirectories, maxDirectoryDepth: GRAPH_SAFETY.depth, maxPathBytes: GRAPH_SAFETY.pathBytes });
    const manifest = validateEvidenceManifest({ version: "0.1.0", workspace: "workspace",
      entries: [{ id: "sample", source }] });
    const captured = await collectEvidence(manifest, root);
    const parsed = await readModuleGraph("sample", {
      inputs: { runId: "capture-run", taskText: "graph", evidences: captured.evidences },
      graphBudgets: captured.graphBudgets,
      reader: async pointer => ({ content: captured.fileSetListings[pointer.id] })
    });
    expect(parsed).toEqual({ edges: [], unresolved: [{ from: "a.ts", specifier: "./absent.js" }], evalSteps: 0 });
    const collected = await collectEvidence(validateEvidenceManifest({ version: "0.1.0", workspace: "workspace",
      entries: [{ id: "sample", source: { kind: "file-set", pattern: "*.rs" } }] }), root);
    expect(collected.captureMetadata.captures.sample.limits).toEqual({ maxPaths: 4096 });
  });

  it("cannot turn an unsupported capture into proven by testing for that failure", async () => {
    const root = await fixture();
    await writeFile(join(root, "workspace", "module.rs"), "fn main() {}");
    const profilePath = join(root, "norm-packs", "capture-test", "profile.json");
    const profile = JSON.parse(await readFile(profilePath, "utf8"));
    profile.obligationTemplates[0].expression = { kind: "failed", evidenceId: "sample", causes: ["unsupported"] };
    await writeFile(profilePath, JSON.stringify(profile));
    const failed = await judge(root, { kind: "module-graph", pattern: "*.rs" }, "failed");
    expect(failed.result.result.verdictStatus).toBe("not_proven");
    expect(failed.ledger.obligations[0].status).toBe("open");
  });

  it("does not retry or return success when the ledger writer has uncertain settlement", async () => {
    const root = await fixture();
    await writeFile(join(root, "workspace", "sample.txt"), "ok");
    const captured = await collectEvidence(validateEvidenceManifest({ version: "0.1.0", workspace: "workspace",
      entries: [{ id: "sample", source: { kind: "file", path: "sample.txt" } }] }), root);
    const input = JSON.parse(await readFile(join(root, "input.json"), "utf8"));
    const writes: string[] = [];
    await expect(runSidecarCheck({ ...input, evidences: captured.evidences }, {
      captureMetadata: captured.captureMetadata, authorities: captured.authorities, profileRootDir: root,
      reader: async pointer => ({ content: captured.fileSetListings[pointer.id] }),
      artifactWriter: async (path, text) => {
        writes.push(path);
        if (path === "ledger.json") {
          await writeFile(join(root, "written-ledger.json"), text);
          throw new Error("ledger write acknowledgement unavailable");
        }
      }
    })).rejects.toThrow("ledger write acknowledgement unavailable");
    expect(writes).toEqual(["verdict.json", "ledger.json"]);
    expect(validateLedgerArtifact(JSON.parse(await readFile(join(root, "written-ledger.json"), "utf8"))).status).toBe("pass");
  });
});

describe("typed evidence causes", () => {
  for (const cause of EVIDENCE_FAILURE_CAUSES) it(`retains ${cause} before absent-pointer handling`, async () => {
    const pointer = { id: "sample", path: "sample", present: false, byteSize: 0, contentLoaded: false, error: `${cause}: capture failed` };
    expect(evidenceFailureCause(pointer)).toBe(cause);
    const result = await readEvidenceContentTyped({ runId: "r", taskText: "t", evidences: { sample: pointer } }, "sample",
      async () => { throw new Error("must not read failed evidence"); }, "test");
    expect(result.status).toBe(cause);
    expect(validateObligationExpression({ kind: "failed", evidenceId: "sample", causes: [cause] })).toMatchObject({ causes: [cause] });
  });
  it("classifies an unknown cause as invalid instead of unreadable", () => {
    expect(evidenceFailureCause({ id: "sample", path: "sample", present: true, byteSize: 0, contentLoaded: false, error: "future-cause" })).toBe("invalid");
  });
});
