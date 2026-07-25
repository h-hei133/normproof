import { mkdtemp, mkdir, readFile, readdir, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  proofPublicationOperations,
  sameEntryChange,
  sameEntryIdentity,
  withOpenedProofPublicationRoot
} from "../../src/runtime/proof-publication-store/operations.js";
import { linuxProofPublicationOperations } from "../../src/runtime/proof-publication-store/linux-operations.js";

describe("proof publication platform boundary", () => {
  it("keeps platform-neutral operations free of Linux filesystem details", async () => {
    const source = await readFile(
      new URL("../../src/runtime/proof-publication-store/operations.ts", import.meta.url),
      "utf8"
    );
    expect(source).not.toMatch(/node:fs(?:\/promises)?/u);
    expect(source).not.toContain("/proc/self/fd");
    expect(source).not.toMatch(/\b(?:dev|ino|openat|O_NOFOLLOW|O_DIRECTORY)\b/u);
  });

  it("selects the Linux backend and exposes semantic entry snapshots", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-platform-contract-"));
    expect(proofPublicationOperations).toBe(linuxProofPublicationOperations);

    const anchor = await proofPublicationOperations.openRoot(root);
    expect(Object.keys(anchor).sort()).toEqual(["close", "confirmRoot", "operations"]);
    const snapshot = await anchor.operations.stat(root);
    expect(snapshot).toMatchObject({
      kind: "directory",
      isSymbolicLink: false,
      byteSize: expect.any(Number),
      identity: expect.any(String),
      changeIdentity: expect.any(String)
    });
    expect(anchor).not.toHaveProperty("path");
    expect(anchor).not.toHaveProperty("device");
    expect(anchor).not.toHaveProperty("inode");
    expect(await anchor.confirmRoot(root)).toBe(true);
    await anchor.close();
    await anchor.close();
  });

  it("keeps root-scoped operations inside the opened root", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-platform-containment-"));
    const outside = await mkdtemp(join(tmpdir(), "np-platform-outside-"));
    const anchor = await proofPublicationOperations.openRoot(root);
    try {
      await expect(anchor.operations.list(outside, 1)).rejects.toThrow();
    } finally {
      await anchor.close();
    }
  });

  it("uses shared semantic identity and change comparisons", () => {
    const first = {
      kind: "file" as const,
      isSymbolicLink: false,
      byteSize: 4,
      identity: "same",
      changeIdentity: "one"
    };
    const same = { ...first };
    const changed = { ...first, changeIdentity: "two" };
    expect(sameEntryIdentity(first, same)).toBe(true);
    expect(sameEntryIdentity(first, { ...same, identity: "other" })).toBe(false);
    expect(sameEntryChange(first, same)).toBe(true);
    expect(sameEntryChange(first, changed)).toBe(false);
  });

  it("confirms the opened root after scoped work", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-platform-confirm-"));
    const replacement = `${root}-replacement`;
    await withOpenedProofPublicationRoot({
      runRoot: root,
      operations: proofPublicationOperations,
      execute: async () => {
        await rename(root, replacement);
        await mkdir(root);
      }
    }).then(
      () => { throw new Error("expected root identity failure"); },
      (error: unknown) => expect(error).toMatchObject({ code: "PROOF_PUBLICATION_ROOT_CHANGED" })
    );
  });

  it("keeps injected operation overrides available through scoped work", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-platform-injection-"));
    const seen: string[] = [];
    const operations = {
      ...proofPublicationOperations,
      stat: async (path: string) => {
        seen.push(path);
        return proofPublicationOperations.stat(path);
      }
    };
    await withOpenedProofPublicationRoot({
      runRoot: root,
      operations,
      execute: async ({ operations: scoped }) => {
        await scoped.stat(root);
      }
    });
    expect(seen).toContain(root);
  });

  it("keeps injected operation overrides inside the opened root", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-platform-injection-containment-"));
    const outside = await mkdtemp(join(tmpdir(), "np-platform-injection-outside-"));
    const outsideTarget = join(outside, "created");
    const operations = {
      ...proofPublicationOperations,
      makeDirectory: async (path: string, recursive: boolean) =>
        proofPublicationOperations.makeDirectory(path, recursive)
    };

    await expect(withOpenedProofPublicationRoot({
      runRoot: root,
      operations,
      execute: async ({ operations: scoped }) => scoped.makeDirectory(outsideTarget, false)
    })).rejects.toThrow("publication operation path escapes opened root");
    expect(await readdir(outside)).toEqual([]);
  });

  it("does not expose the Linux backend from the public index", async () => {
    const publicSurface = await import("../../src/runtime/proof-publication-store/index.js");
    expect(publicSurface).not.toHaveProperty("linuxProofPublicationOperations");
  });

  it("selects a fail-closed backend before unsupported mutation", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-platform-unsupported-"));
    const platform = await import("../../src/runtime/proof-publication-store/platform.js");
    const spy = vi.spyOn(platform, "detectProofPublicationPlatformCapability").mockReturnValue({
      supported: false,
      reason: "platform_capability_unsupported",
      anchoredRootAccess: false,
      noFollowChildAccess: false,
      noReplaceCommittedMaterialization: false,
      fileSync: false,
      directorySync: false,
      stableIdentityConfirmation: false
    });
    try {
      await expect(platform.selectProofPublicationOperations({
        supported: false,
        reason: "platform_capability_unsupported",
        anchoredRootAccess: false,
        noFollowChildAccess: false,
        noReplaceCommittedMaterialization: false,
        fileSync: false,
        directorySync: false,
        stableIdentityConfirmation: false
      }).openRoot(root))
        .rejects.toMatchObject({ code: "PLATFORM_UNSUPPORTED" });
      expect(await readdir(root)).toEqual([]);
    } finally {
      spy.mockRestore();
    }
  });
});
