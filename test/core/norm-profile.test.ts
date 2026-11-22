import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  confirmNormProfileSource,
  loadNormProfile,
  loadNormProfileSource,
  parseNormProfile
} from "../../src/manifest/norm-profile.js";
import { CLOSURE_EVALUATORS } from "../../src/engine/proof/registry.js";

describe("norm profile contracts", () => {
  it("preserves the declared repair message and rejects non-text repair", () => {
    const template = {
      id: "example", title: "Example", severity: "blocking", requiredWhen: "always",
      requiredEvidence: [], requiredAuthority: "A0", expression: { kind: "always" },
      repair: "  Split the owned responsibility.\nThen update callers.  "
    };
    const profile = { id: "example", version: "0", name: "Example", description: "Example", obligationTemplates: [template] };
    expect(parseNormProfile(JSON.stringify(profile)).obligationTemplates[0]?.repair).toBe(template.repair);
    expect(() => parseNormProfile(JSON.stringify({
      ...profile, obligationTemplates: [{ ...template, repair: 7 }]
    }))).toThrow(/obligationTemplates\[0\]\.repair must be a non-empty string/);
  });

  it("uses package resources instead of the process working directory by default", async () => {
    const unrelated = await mkdtemp(join(tmpdir(), "norm-profile-unrelated-"));
    const previous = process.cwd();
    process.chdir(unrelated);
    try {
      const profile = await loadNormProfile("software-completion-v0");
      expect(profile.id).toBe("software-completion-v0");
    } finally {
      process.chdir(previous);
      await rm(unrelated, { recursive: true, force: true });
    }
  });

  const profiles = [
    "software-completion-v0",
    "data-analysis-v0",
    "paper-writing-v0",
    "data-analysis-review-v0",
    "paper-writing-review-v0"
  ];

  it("ensures every obligation is fully compliant with v0.17 contract rules", async () => {
    for (const profileId of profiles) {
      const profile = await loadNormProfile(profileId);

      for (const t of profile.obligationTemplates) {
        const path = `${profileId} -> ${t.id}`;

        // 1. Every obligation states its rule exactly once, and a compiled rule must be registered.
        //    A declarative expression needs no registry entry — that is the point of the form.
        expect(
          (t.closureId === undefined) !== (t.expression === undefined),
          `${path} must declare either closureId or expression, not both`
        ).toBe(true);
        if (t.closureId !== undefined) {
          expect(typeof t.closureId).toBe("string");
          expect(CLOSURE_EVALUATORS[t.closureId], `${path} closureId '${t.closureId}' must exist in registry`).toBeDefined();
        }

        // 4. Every requiredAuthority is A0, A1, A2, A3, or A4
        expect(["A0", "A1", "A2", "A3", "A4"], `${path} invalid requiredAuthority`).toContain(t.requiredAuthority);

        // 5. evidence_presence_only obligation titles do not claim deep semantic proof
        if (t.closureId === "evidence_presence_only") {
          expect(t.title.toLowerCase(), `${path} presence title must not overclaim`).toContain("present");
          expect(t.title.toLowerCase(), `${path} presence title must not claim logic/proof`).not.toContain("rigorous");
          expect(t.title.toLowerCase(), `${path} presence title must not claim logic/proof`).not.toContain("satisfied");
          expect(t.title.toLowerCase(), `${path} presence title must not claim logic/proof`).not.toContain("traceable");
        }

        // 6. blocking deterministic obligations do not use A4 unless the obligation is explicitly about final answer text
        if (t.severity === "blocking" && t.requiredAuthority === "A4") {
          const isFinalAnswerObligation = t.id.includes("final_answer");
          expect(isFinalAnswerObligation, `${path} must not use A4 authority for deterministic obligations`).toBe(true);
        }

        // 7. No profile uses removed closure ids (e.g. generic_evidence_rules)
        expect(t.closureId).not.toBe("generic_evidence_rules");

        // 8. Every required evidence id uses stable normalized naming
        for (const req of t.requiredEvidence) {
          expect(req, `${path} required evidence '${req}' must use normalized naming`).not.toContain("-");
        }
      }
    }
  });

  const profileText = (id: string, description = "bounded profile") => JSON.stringify({
    id,
    version: "0",
    name: "Test profile",
    description,
    obligationTemplates: []
  });

  it("rejects a profile selector that is not one safe segment", async () => {
    const rootDir = await mkdtemp(join(tmpdir(), "normproof-profile-selector-"));
    const directory = join(rootDir, "outside");
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, "profile.json"), profileText("../outside"));

    await expect(loadNormProfile("../outside", { rootDir })).rejects.toThrow(/safe segment/);
  });

  it("rejects a profile source that escapes through a symlink", async () => {
    const rootDir = await mkdtemp(join(tmpdir(), "normproof-profile-symlink-"));
    const external = await mkdtemp(join(tmpdir(), "normproof-profile-external-"));
    await mkdir(join(rootDir, "norm-packs"), { recursive: true });
    await writeFile(join(external, "profile.json"), profileText("escaped"));
    await symlink(external, join(rootDir, "norm-packs", "escaped"), "dir");

    await expect(loadNormProfile("escaped", { rootDir })).rejects.toThrow(/contain/);
  });

  it("rejects a profile source that is not an ordinary file", async () => {
    const rootDir = await mkdtemp(join(tmpdir(), "normproof-profile-kind-"));
    await mkdir(join(rootDir, "norm-packs", "directory-source", "profile.json"), {
      recursive: true
    });

    await expect(loadNormProfile("directory-source", { rootDir })).rejects.toThrow(/ordinary file/);
  });

  it("rejects a profile source beyond the bounded byte limit", async () => {
    const rootDir = await mkdtemp(join(tmpdir(), "normproof-profile-size-"));
    const directory = join(rootDir, "norm-packs", "oversized");
    await mkdir(directory, { recursive: true });
    await writeFile(
      join(directory, "profile.json"),
      profileText("oversized", "x".repeat(1024 * 1024))
    );

    await expect(loadNormProfile("oversized", { rootDir })).rejects.toThrow(/byte limit/);
  });

  it("returns and confirms one canonical source identity and exact fingerprint", async () => {
    const rootDir = await mkdtemp(join(tmpdir(), "normproof-profile-source-"));
    const directory = join(rootDir, "norm-packs", "canonical-source");
    const sourcePath = join(directory, "profile.json");
    await mkdir(directory, { recursive: true });
    await writeFile(sourcePath, profileText("canonical-source"));

    const loaded = await loadNormProfileSource("canonical-source", { rootDir });
    expect(loaded).toMatchObject({
      profile: { id: "canonical-source" },
      sourceIdentity: "norm-packs/canonical-source/profile.json"
    });
    expect(loaded.sourceFingerprint).toMatch(/^[a-f0-9]{64}$/);
    await expect(confirmNormProfileSource({
      sourceSelector: loaded.sourceSelector,
      profileId: loaded.profile.id,
      sourceFingerprint: loaded.sourceFingerprint,
      sourceIdentity: loaded.sourceIdentity,
      rootDir
    })).resolves.toBe(true);
    await writeFile(sourcePath, profileText("canonical-source", "changed"));
    await expect(confirmNormProfileSource({
      sourceSelector: loaded.sourceSelector,
      profileId: loaded.profile.id,
      sourceFingerprint: loaded.sourceFingerprint,
      sourceIdentity: loaded.sourceIdentity,
      rootDir
    })).resolves.toBe(false);
  });

  it("keeps a stable declared profile identity behind a safe source selector", async () => {
    const profile = await loadNormProfile("data-analysis-v0");

    expect(profile.id).toBe("data-analysis/v0");
  });
});
