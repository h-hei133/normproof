import { createHash } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  rename,
  rm,
  symlink,
  writeFile
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { EvidencePointer } from "../../../src/contracts/base/types.js";
import type { AdmittedEvidencePointer } from "../../../src/contracts/proof/evidence-admission/types.js";
import { buildProofPreviewProjection } from "../../../src/core/proof-preview/index.js";
import { createProofPreviewEvidenceReader } from "../../../src/adapters/cli-supervisor/proof-preview/evidence-reader.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture(content = "proof") {
  const root = await mkdtemp(join(tmpdir(), "np-preview-reader-"));
  roots.push(root);
  const runRoot = join(root, "run");
  const relativePath = "verification/check_one/record_one/stdout.txt";
  const bytes = Buffer.from(content);
  await mkdir(dirname(join(runRoot, relativePath)), { recursive: true });
  await writeFile(join(runRoot, relativePath), bytes);
  const hashValue = createHash("sha256").update(bytes).digest("hex");
  const admitted: AdmittedEvidencePointer = {
    disposition: "admitted",
    admittedEvidencePointerId: "admitted_pointer_one",
    sourceCandidateId: "candidate_one",
    targetEvidenceId: "verification_output",
    sourceIdentity: "verification_output_source",
    normalizedPath: relativePath,
    authority: "A0",
    byteSize: bytes.byteLength,
    hashStrategy: "sha256",
    hashValue,
    sourceKind: "filesystem"
  };
  const projection = buildProofPreviewProjection({
    sourceAdmissionId: "supervisor_admission_source_one",
    requiredEvidenceTargets: [
      { evidenceId: "verification_output", requiredAuthority: "A0" }
    ],
    admittedEvidencePointers: [admitted]
  });
  const pointer: EvidencePointer = {
    id: admitted.targetEvidenceId,
    path: relativePath,
    present: true,
    byteSize: bytes.byteLength,
    contentLoaded: false,
    hash: hashValue
  };
  return { root, runRoot, relativePath, pointer, projection };
}

describe("proof preview evidence reader", () => {
  it("returns content only for the exact admitted projected pointer", async () => {
    const current = await fixture();
    const reader = createProofPreviewEvidenceReader({
      runRoot: current.runRoot,
      projection: current.projection
    });

    expect(await reader(current.pointer)).toEqual({ content: "proof" });
    expect(await reader({ ...current.pointer, id: "unadmitted" })).toEqual({
      content: null,
      error: "evidence_not_admitted"
    });
  });

  it("rejects changed RunInputs pointer identity before reading", async () => {
    const current = await fixture();
    const reader = createProofPreviewEvidenceReader({
      runRoot: current.runRoot,
      projection: current.projection
    });

    for (const changed of [
      { ...current.pointer, path: "verification/check_one/record_one/other.txt" },
      { ...current.pointer, byteSize: current.pointer.byteSize + 1 },
      { ...current.pointer, hash: "b".repeat(64) },
      { ...current.pointer, present: false },
      { ...current.pointer, contentLoaded: true }
    ]) {
      expect(await reader(changed)).toEqual({
        content: null,
        error: "admitted_pointer_identity_changed"
      });
    }
  });

  it("blocks missing, resized, and rehashed sources", async () => {
    const missing = await fixture();
    let reader = createProofPreviewEvidenceReader({
      runRoot: missing.runRoot,
      projection: missing.projection
    });
    await rm(join(missing.runRoot, missing.relativePath));
    expect(await reader(missing.pointer)).toEqual({ content: null, error: "evidence_missing" });

    const resized = await fixture();
    reader = createProofPreviewEvidenceReader({
      runRoot: resized.runRoot,
      projection: resized.projection
    });
    await writeFile(join(resized.runRoot, resized.relativePath), "longer");
    expect(await reader(resized.pointer)).toEqual({
      content: null,
      error: "evidence_size_mismatch"
    });

    const rehashed = await fixture();
    reader = createProofPreviewEvidenceReader({
      runRoot: rehashed.runRoot,
      projection: rehashed.projection
    });
    await writeFile(join(rehashed.runRoot, rehashed.relativePath), "other");
    expect(await reader(rehashed.pointer)).toEqual({
      content: null,
      error: "evidence_hash_mismatch"
    });
  });

  it("blocks a same-content source replacement after initial validation", async () => {
    const setup = await fixture();
    const reader = createProofPreviewEvidenceReader({
      runRoot: setup.runRoot,
      projection: setup.projection
    });
    expect(await reader(setup.pointer)).toEqual({ content: "proof" });

    const replacement = join(setup.runRoot, setup.relativePath, "..");
    const replacementPath = join(replacement, "replacement.txt");
    await writeFile(replacementPath, "proof");
    await rename(replacementPath, join(setup.runRoot, setup.relativePath));

    expect(await reader(setup.pointer)).toEqual({
      content: null,
      error: "evidence_source_replaced"
    });
  });

  it("blocks directories and physical path escapes", async () => {
    const directory = await fixture();
    const reader = createProofPreviewEvidenceReader({
      runRoot: directory.runRoot,
      projection: directory.projection
    });
    await rm(join(directory.runRoot, directory.relativePath));
    await mkdir(join(directory.runRoot, directory.relativePath));
    expect(await reader(directory.pointer)).toEqual({
      content: null,
      error: "evidence_not_regular_file"
    });

    const escaped = await fixture();
    const outside = join(escaped.root, "outside.txt");
    await writeFile(outside, "proof");
    await rm(join(escaped.runRoot, escaped.relativePath));
    await symlink(outside, join(escaped.runRoot, escaped.relativePath));
    const escapedReader = createProofPreviewEvidenceReader({
      runRoot: escaped.runRoot,
      projection: escaped.projection
    });
    expect(await escapedReader(escaped.pointer)).toEqual({
      content: null,
      error: "evidence_path_uncontained"
    });
  });

  it("blocks parent path replacement between containment validation and file open", async () => {
    const current = await fixture();
    const outsideRecord = join(current.root, "outside-record");
    await mkdir(outsideRecord);
    await writeFile(join(outsideRecord, "stdout.txt"), "proof");
    const recordRoot = dirname(join(current.runRoot, current.relativePath));
    const reader = createProofPreviewEvidenceReader({
      runRoot: current.runRoot,
      projection: current.projection,
      beforeFileOpen: async () => {
        await rm(recordRoot, { recursive: true, force: true });
        await symlink(outsideRecord, recordRoot);
      }
    });

    expect(await reader(current.pointer)).toEqual({
      content: null,
      error: "evidence_path_uncontained"
    });
  });

  it("blocks parent replacement during opened-file validation", async () => {
    const current = await fixture();
    const recordRoot = dirname(join(current.runRoot, current.relativePath));
    const movedRecord = join(current.root, "moved-record");
    let swapped = false;
    const reader = createProofPreviewEvidenceReader({
      runRoot: current.runRoot,
      projection: current.projection,
      beforeOpenedPathStat: async () => {
        if (swapped) return;
        swapped = true;
        await rename(recordRoot, movedRecord);
        await symlink(movedRecord, recordRoot);
      }
    });

    expect(await reader(current.pointer)).toEqual({
      content: null,
      error: "evidence_path_uncontained"
    });
  });
});
