import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { mkdtemp, writeFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { validateNormRegistry, loadNormRegistry } from "../../src/manifest/norm-registry.js";

describe("norm registry validation", () => {
  it("validates a valid registry successfully", async () => {
    const registry = await loadNormRegistry(".");
    expect(registry.version).toBe("1");
    expect(registry.entries.length).toBeGreaterThanOrEqual(3);
    const soft = registry.entries.find(e => e.id === "software-completion-v0");
    expect(soft?.domain).toBe("software");
  });

  it("fails validation on invalid input shape", async () => {
    await expect(validateNormRegistry(null)).rejects.toThrow("Registry data must be an object");
    await expect(validateNormRegistry([])).rejects.toThrow("Registry data must be an object");
  });

  it("fails validation on unknown root fields", async () => {
    const badData = {
      version: "1",
      entries: [],
      unknownField: "bad"
    };
    await expect(validateNormRegistry(badData)).rejects.toThrow("Unknown root field \"unknownField\"");
  });

  it("fails validation if entries is not an array", async () => {
    const badData = {
      version: "1",
      entries: {}
    };
    await expect(validateNormRegistry(badData)).rejects.toThrow("entries must be an array");
  });

  it("fails validation on unknown entry fields", async () => {
    const badData = {
      version: "1",
      entries: [
        {
          id: "software-completion-v0",
          domain: "software",
          version: "0",
          profilePath: "norm-packs/software-completion-v0/profile.json",
          supportedModes: ["software-dev"],
          requiredEvidenceIds: [],
          description: "desc",
          extraField: "bad"
        }
      ]
    };
    await expect(validateNormRegistry(badData)).rejects.toThrow("unknown field \"extraField\"");
  });

  it("fails validation on empty strings or invalid types in entries", async () => {
    const badData = {
      version: "1",
      entries: [
        {
          id: "",
          domain: "software",
          version: "0",
          profilePath: "norm-packs/software-completion-v0/profile.json",
          supportedModes: ["software-dev"],
          requiredEvidenceIds: [],
          description: "desc"
        }
      ]
    };
    await expect(validateNormRegistry(badData)).rejects.toThrow("id must be a non-empty string");
  });

  it("fails validation on duplicate entry ids", async () => {
    const badData = {
      version: "1",
      entries: [
        {
          id: "software-completion-v0",
          domain: "software",
          version: "0",
          profilePath: "norm-packs/software-completion-v0/profile.json",
          supportedModes: ["software-dev"],
          requiredEvidenceIds: ["changed_files", "final_answer", "git_diff", "git_diff_after", "git_diff_before", "git_status", "git_status_after", "git_status_before", "package_scripts", "verification_command", "verification_exit_code", "verification_output"],
          description: "desc"
        },
        {
          id: "software-completion-v0",
          domain: "software2",
          version: "0",
          profilePath: "norm-packs/software-completion-v0/profile.json",
          supportedModes: ["software-dev"],
          requiredEvidenceIds: ["changed_files", "final_answer", "git_diff", "git_diff_after", "git_diff_before", "git_status", "git_status_after", "git_status_before", "package_scripts", "verification_command", "verification_exit_code", "verification_output"],
          description: "desc2"
        }
      ]
    };
    await expect(validateNormRegistry(badData)).rejects.toThrow("Duplicate entry id \"software-completion-v0\" found");
  });

  it("fails validation on missing profile files", async () => {
    const badData = {
      version: "1",
      entries: [
        {
          id: "software-completion-v0",
          domain: "software",
          version: "0",
          profilePath: "norm-packs/non-existent-profile/profile.json",
          supportedModes: ["software-dev"],
          requiredEvidenceIds: [],
          description: "desc"
        }
      ]
    };
    await expect(validateNormRegistry(badData, ".")).rejects.toThrow("Profile file not found at path");
  });

  it("fails validation on profile id mismatch", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "normproof-test-"));
    try {
      await mkdir(join(tempDir, "norm-packs", "software-completion-v0"), { recursive: true });
      // Write profile with a mismatched ID
      await writeFile(
        join(tempDir, "norm-packs", "software-completion-v0", "profile.json"),
        JSON.stringify({
          id: "mismatched-id-v0",
          version: "0",
          name: "Test",
          description: "Test",
          obligationTemplates: []
        }),
        "utf8"
      );

      const badData = {
        version: "1",
        entries: [
          {
            id: "software-completion-v0",
            domain: "software",
            version: "0",
            profilePath: "norm-packs/software-completion-v0/profile.json",
            supportedModes: ["software-dev"],
            requiredEvidenceIds: [],
            description: "desc"
          }
        ]
      };

      await expect(validateNormRegistry(badData, tempDir)).rejects.toThrow("Profile id mismatch for entry");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("registry requiredEvidenceIds match profile obligation templates (sorted unique union)", async () => {
    // This test loads the real registry and validates it against the real profiles.
    // It will fail if registry.json drifts from profile obligations.
    const registry = await loadNormRegistry(".");
    expect(registry.entries.length).toBeGreaterThanOrEqual(3);

    for (const entry of registry.entries) {
      // Every entry must validate against its own profile at load time
      expect(entry.requiredEvidenceIds).toBeDefined();
      expect(entry.requiredEvidenceIds.length).toBeGreaterThan(0);

      // Verify sorted order
      const sorted = [...entry.requiredEvidenceIds].sort();
      expect(entry.requiredEvidenceIds).toEqual(sorted);

      // Verify no duplicates
      const unique = new Set(entry.requiredEvidenceIds);
      expect(unique.size).toBe(entry.requiredEvidenceIds.length);
    }
  });

  it("fails validation on requiredEvidenceIds missing a profile-declared evidence id", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "normproof-test-"));
    try {
      await mkdir(join(tempDir, "norm-packs", "test-missing-v0"), { recursive: true });
      await writeFile(
        join(tempDir, "norm-packs", "test-missing-v0", "profile.json"),
        JSON.stringify({
          id: "test-missing-v0",
          version: "0",
          name: "Test",
          description: "Test",
          obligationTemplates: [
            { id: "obl-1", title: "T1", type: "check", severity: "blocking", requiredWhen: "always", requiredEvidence: ["a", "b", "c"], closureId: "cl-1", requiredAuthority: "A0" }
          ]
        }),
        "utf8"
      );
      const badData = {
        version: "1",
        entries: [
          {
            id: "test-missing-v0",
            domain: "test",
            version: "0",
            profilePath: "norm-packs/test-missing-v0/profile.json",
            supportedModes: ["read_only"],
            requiredEvidenceIds: ["a", "c"],
            description: "missing b"
          }
        ]
      };
      await expect(validateNormRegistry(badData, tempDir))
        .rejects.toThrow(/requiredEvidenceIds mismatch.*Expected.*a, b, c.*Got.*a, c/s);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("fails validation on requiredEvidenceIds extra undeclared evidence id", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "normproof-test-"));
    try {
      await mkdir(join(tempDir, "norm-packs", "test-extra-v0"), { recursive: true });
      await writeFile(
        join(tempDir, "norm-packs", "test-extra-v0", "profile.json"),
        JSON.stringify({
          id: "test-extra-v0",
          version: "0",
          name: "Test",
          description: "Test",
          obligationTemplates: [
            { id: "obl-1", title: "T1", type: "check", severity: "blocking", requiredWhen: "always", requiredEvidence: ["a", "b"], closureId: "cl-1", requiredAuthority: "A0" }
          ]
        }),
        "utf8"
      );
      const badData = {
        version: "1",
        entries: [
          {
            id: "test-extra-v0",
            domain: "test",
            version: "0",
            profilePath: "norm-packs/test-extra-v0/profile.json",
            supportedModes: ["read_only"],
            requiredEvidenceIds: ["a", "b", "d"],
            description: "extra d"
          }
        ]
      };
      await expect(validateNormRegistry(badData, tempDir))
        .rejects.toThrow(/requiredEvidenceIds mismatch.*Expected.*a, b.*Got.*a, b, d/s);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("fails validation on requiredEvidenceIds wrong sorted order", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "normproof-test-"));
    try {
      await mkdir(join(tempDir, "norm-packs", "test-order-v0"), { recursive: true });
      await writeFile(
        join(tempDir, "norm-packs", "test-order-v0", "profile.json"),
        JSON.stringify({
          id: "test-order-v0",
          version: "0",
          name: "Test",
          description: "Test",
          obligationTemplates: [
            { id: "obl-1", title: "T1", type: "check", severity: "blocking", requiredWhen: "always", requiredEvidence: ["a", "b", "c"], closureId: "cl-1", requiredAuthority: "A0" }
          ]
        }),
        "utf8"
      );
      const badData = {
        version: "1",
        entries: [
          {
            id: "test-order-v0",
            domain: "test",
            version: "0",
            profilePath: "norm-packs/test-order-v0/profile.json",
            supportedModes: ["read_only"],
            requiredEvidenceIds: ["c", "b", "a"],
            description: "wrong order"
          }
        ]
      };
      await expect(validateNormRegistry(badData, tempDir))
        .rejects.toThrow(/requiredEvidenceIds mismatch.*Expected.*a, b, c.*Got.*c, b, a/s);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
