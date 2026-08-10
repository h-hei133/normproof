import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { collectEvidence } from "../../src/adapters/sidecar-file/evidence-collector.js";
import {
  EVIDENCE_MANIFEST_VERSION,
  parseEvidenceManifestText,
  validateEvidenceManifest,
  type EvidenceManifest
} from "../../src/contracts/sidecar/evidence-manifest-contracts.js";

type Fixture = { rootDir: string; manifestDir: string; workspace: string };

async function makeFixture(): Promise<Fixture> {
  const rootDir = await mkdtemp(join(tmpdir(), "normproof-evidence-manifest-"));
  const manifestDir = join(rootDir, "manifest");
  const workspace = join(rootDir, "workspace");
  await mkdir(manifestDir, { recursive: true });
  await mkdir(join(workspace, "src", "runtime", "nested"), { recursive: true });
  await mkdir(join(workspace, "src", "adapters"), { recursive: true });
  await writeFile(join(workspace, "AGENTS.md"), "invariants\n", "utf8");
  await writeFile(join(workspace, "src", "runtime", "run.ts"), "export const run = 1;\n", "utf8");
  await writeFile(join(workspace, "src", "runtime", "nested", "deep.ts"), "export const deep = 2;\n", "utf8");
  await writeFile(join(workspace, "src", "runtime", "notes.md"), "not typescript\n", "utf8");
  await writeFile(join(workspace, "src", "adapters", "adapter.ts"), "export const a = 3;\n", "utf8");
  return { rootDir, manifestDir, workspace };
}

function manifestFor(entries: EvidenceManifest["entries"]): EvidenceManifest {
  return { version: EVIDENCE_MANIFEST_VERSION, workspace: "../workspace", entries };
}

describe("evidence manifest contract", () => {
  it("rejects unknown fields, bad versions, and duplicate ids", () => {
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{ id: "a", source: { kind: "file", path: "a.txt" } }],
      extra: true
    })).toThrow(/unknown field: extra/);

    expect(() => validateEvidenceManifest({
      version: "9.9.9",
      workspace: ".",
      entries: [{ id: "a", source: { kind: "file", path: "a.txt" } }]
    })).toThrow(/version must be/);

    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [
        { id: "a", source: { kind: "file", path: "a.txt" } },
        { id: "a", source: { kind: "file", path: "b.txt" } }
      ]
    })).toThrow(/duplicated: a/);
  });

  it("rejects unsafe paths before any filesystem access", () => {
    for (const path of ["/etc/passwd", "../outside.txt", "src/../../outside.txt", "C:\\win.txt"]) {
      expect(() => validateEvidenceManifest({
        version: EVIDENCE_MANIFEST_VERSION,
        workspace: ".",
        entries: [{ id: "unsafe", source: { kind: "file", path } }]
      }), path).toThrow(/must be relative|must not traverse/);
    }
  });

  it("rejects a maxFileBytes above the contract ceiling", () => {
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      maxFileBytes: 1_048_577,
      entries: [{ id: "a", source: { kind: "file", path: "a.txt" } }]
    })).toThrow(/must not exceed/);
  });

  it("reports invalid JSON with its own error code", () => {
    try {
      parseEvidenceManifestText("{ not json");
      expect.unreachable("expected a parse failure");
    } catch (error) {
      expect((error as { code?: string }).code).toBe("invalid_evidence_manifest_json");
    }
  });
});

describe("evidence collection", () => {
  it("collects files and file sets from the workspace", async () => {
    const fixture = await makeFixture();
    try {
      const { evidences, fileSetListings } = await collectEvidence(
        manifestFor([
          { id: "agents", source: { kind: "file", path: "AGENTS.md" } },
          { id: "runtime_ts", source: { kind: "file-set", pattern: "src/runtime/**/*.ts" } }
        ]),
        fixture.manifestDir
      );

      expect(evidences.agents).toMatchObject({ present: true, contentLoaded: false });
      expect(evidences.agents?.byteSize).toBeGreaterThan(0);
      expect(evidences.agents?.error).toBeUndefined();

      // The set spans nested directories and excludes non-matching extensions and sibling trees.
      expect(fileSetListings.runtime_ts).toBe("src/runtime/nested/deep.ts\nsrc/runtime/run.ts\n");
      expect(evidences.runtime_ts?.present).toBe(true);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("keeps each read failure attributed to its own cause", async () => {
    const fixture = await makeFixture();
    try {
      await mkdir(join(fixture.workspace, "a-directory"), { recursive: true });
      await writeFile(join(fixture.workspace, "big.txt"), "x".repeat(64), "utf8");

      const manifest: EvidenceManifest = {
        ...manifestFor([
          { id: "absent", source: { kind: "file", path: "nope.txt" } },
          { id: "directory", source: { kind: "file", path: "a-directory" } },
          { id: "oversized", source: { kind: "file", path: "big.txt" } }
        ]),
        maxFileBytes: 8
      };

      const { evidences } = await collectEvidence(manifest, fixture.manifestDir);

      expect(evidences.absent?.present).toBe(false);
      expect(evidences.absent?.error).toMatch(/^missing:/);

      expect(evidences.directory?.present).toBe(false);
      expect(evidences.directory?.error).toMatch(/^denied:/);

      // Oversized evidence is present and attributed, never truncated into readable content.
      expect(evidences.oversized?.present).toBe(true);
      expect(evidences.oversized?.byteSize).toBe(64);
      expect(evidences.oversized?.error).toMatch(/^oversized:/);
      expect(evidences.oversized?.contentLoaded).toBe(false);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("treats an empty file set as present and empty rather than missing", async () => {
    const fixture = await makeFixture();
    try {
      const { evidences, fileSetListings } = await collectEvidence(
        manifestFor([{ id: "none", source: { kind: "file-set", pattern: "src/runtime/**/*.rs" } }]),
        fixture.manifestDir
      );

      expect(evidences.none?.present).toBe(true);
      expect(evidences.none?.byteSize).toBe(0);
      expect(evidences.none?.error).toBeUndefined();
      expect(fileSetListings.none).toBe("");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("does not follow symbolic links out of the workspace", async () => {
    const fixture = await makeFixture();
    try {
      const outside = join(fixture.rootDir, "outside");
      await mkdir(outside, { recursive: true });
      await writeFile(join(outside, "secret.ts"), "export const secret = 1;\n", "utf8");
      await symlink(outside, join(fixture.workspace, "src", "runtime", "linked"));
      await symlink(join(outside, "secret.ts"), join(fixture.workspace, "escape.ts"));

      const { evidences, fileSetListings } = await collectEvidence(
        manifestFor([
          { id: "runtime_ts", source: { kind: "file-set", pattern: "src/runtime/**/*.ts" } },
          { id: "escape", source: { kind: "file", path: "escape.ts" } }
        ]),
        fixture.manifestDir
      );

      // The linked tree is neither walked nor reported.
      expect(fileSetListings.runtime_ts).not.toContain("secret.ts");
      expect(fileSetListings.runtime_ts).toBe("src/runtime/nested/deep.ts\nsrc/runtime/run.ts\n");

      // A link that resolves outside the workspace is denied rather than read.
      expect(evidences.escape?.present).toBe(false);
      expect(evidences.escape?.error).toMatch(/^denied:/);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });
});

describe("file-set content filtering", () => {
  it("narrows a set to the files containing a literal", async () => {
    // This is what lets a norm assert over what a file contains while packs keep no filesystem
    // access: the collector does the reading, and the obligation sees a path list it can count.
    const fixture = await makeFixture();
    try {
      await writeFile(
        join(fixture.workspace, "src", "runtime", "leaky.ts"),
        'import { thing } from "../adapters/thing.js";\n',
        "utf8"
      );

      const { evidences, fileSetListings } = await collectEvidence(
        manifestFor([
          {
            id: "runtime_adapter_references",
            source: { kind: "file-set", pattern: "src/runtime/**/*.ts", contains: "adapters/" }
          }
        ]),
        fixture.manifestDir
      );

      expect(evidences.runtime_adapter_references?.present).toBe(true);
      expect(fileSetListings.runtime_adapter_references).toBe("src/runtime/leaky.ts\n");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("fails the whole set when a candidate cannot be read rather than dropping it", async () => {
    // Dropping an unreadable candidate would turn it into a passing member of a `count == 0`
    // obligation — a failed read coerced into silent absence, which is exactly what the evidence
    // model forbids. The set fails instead, and the obligation over it becomes a proof gap.
    const fixture = await makeFixture();
    try {
      await writeFile(
        join(fixture.workspace, "src", "runtime", "big.ts"),
        `// ${"x".repeat(200)}\n`,
        "utf8"
      );

      const { evidences, fileSetListings } = await collectEvidence(
        {
          ...manifestFor([
            {
              id: "runtime_adapter_references",
              source: { kind: "file-set", pattern: "src/runtime/**/*.ts", contains: "adapters/" }
            }
          ]),
          maxFileBytes: 64
        },
        fixture.manifestDir
      );

      expect(evidences.runtime_adapter_references?.present).toBe(false);
      expect(evidences.runtime_adapter_references?.error).toMatch(/^oversized: src\/runtime\/big\.ts/);
      expect(fileSetListings.runtime_adapter_references).toBeUndefined();
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("rejects a contains literal longer than the contract ceiling", async () => {
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{
        id: "wide",
        source: { kind: "file-set", pattern: "src/**/*.ts", contains: "x".repeat(257) }
      }]
    })).toThrow(/contains must not exceed 256 characters/);
  });
});

describe("collected evidence authority", () => {
  it("establishes authority from the source kind, including for failed reads", async () => {
    const fixture = await makeFixture();
    try {
      const { authorities } = await collectEvidence(
        manifestFor([
          { id: "agents", source: { kind: "file", path: "AGENTS.md" } },
          { id: "absent", source: { kind: "file", path: "nope.txt" } },
          { id: "runtime_ts", source: { kind: "file-set", pattern: "src/runtime/**/*.ts" } }
        ]),
        fixture.manifestDir
      );

      // Both source kinds read the workspace deterministically through a contained reader.
      expect(authorities).toEqual({ agents: "A0", absent: "A0", runtime_ts: "A0" });
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("does not let a manifest declare its own authority", async () => {
    // Authority is a property of where a fact came from. A manifest that could assert it would let
    // the party being judged raise the trust level of its own evidence.
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{ id: "claim", source: { kind: "file", path: "claim.txt", authority: "A0" } }]
    })).toThrow(/unknown field: authority/);
  });
});
