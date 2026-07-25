import { mkdtemp, mkdir, readFile, readdir, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  sameEntryChange,
  sameEntryIdentity
} from "../../src/runtime/proof-publication-store/operations.js";
import {
  decorateProofPublicationOperations,
  proofPublicationOperations,
  withOpenedProofPublicationRoot
} from "../../src/runtime/proof-publication-store/platform.js";
import { linuxProofPublicationOperations } from "../../src/runtime/proof-publication-store/linux-operations.js";
import { inspectPublicationLifecycleState } from "../../src/runtime/proof-publication-store/inspection.js";
import { inspectProofPublication } from "../../src/runtime/proof-publication-store/inspection.js";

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

  it("keeps platform dependencies one-way", async () => {
    const [operationsSource, platformSource, linuxSource] = await Promise.all([
      readFile(
        new URL("../../src/runtime/proof-publication-store/operations.ts", import.meta.url),
        "utf8"
      ),
      readFile(
        new URL("../../src/runtime/proof-publication-store/platform.ts", import.meta.url),
        "utf8"
      ),
      readFile(
        new URL("../../src/runtime/proof-publication-store/linux-operations.ts", import.meta.url),
        "utf8"
      )
    ]);
    expect(operationsSource).not.toContain("./platform.js");
    expect(operationsSource).not.toContain("./linux-operations.js");
    expect(linuxSource).not.toContain("./platform.js");
    expect(platformSource).toContain("./operations.js");
    expect(platformSource).toContain("./linux-operations.js");
  });

  it("keeps public lifecycle inspection anchored and non-injectable", async () => {
    expectTypeOf(inspectProofPublication).parameter(0).toEqualTypeOf<{
      runRoot: string;
      runId: string;
    }>();
    expectTypeOf(inspectPublicationLifecycleState).parameter(0).toEqualTypeOf<{
      runRoot: string;
      runId: string;
    }>();
    const root = await mkdtemp(join(tmpdir(), "np-platform-public-inspection-"));
    let injected = false;
    const inputWithExtraProperties = {
      runRoot: root,
      runId: "public-inspection",
      alreadyAnchored: true,
      operations: {
        ...proofPublicationOperations,
        stat: async () => {
          injected = true;
          throw new Error("public inspection accepted injected operations");
        }
      }
    };

    await expect(inspectPublicationLifecycleState(inputWithExtraProperties))
      .resolves.toMatchObject({ status: "clean" });
    expect(injected).toBe(false);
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
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
        ...rootOperations,
        stat: async (path: string) => {
          seen.push(path);
          return rootOperations.stat(path);
        }
      })
    );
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
    const operations = decorateProofPublicationOperations(
      proofPublicationOperations,
      (rootOperations) => ({
        ...rootOperations,
        makeDirectory: async (path: string, recursive: boolean) =>
          rootOperations.makeDirectory(path, recursive)
      })
    );

    await expect(withOpenedProofPublicationRoot({
      runRoot: root,
      operations,
      execute: async ({ operations: scoped }) => scoped.makeDirectory(outsideTarget, false)
    })).rejects.toThrow("publication operation path escapes opened root");
    expect(await readdir(outside)).toEqual([]);
  });

  it("uses only a custom backend anchor operations for scoped I/O", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-platform-custom-backend-"));
    const seen: string[] = [];
    const backend = {
      openRoot: async (path: string) => {
        const anchor = await proofPublicationOperations.openRoot(path);
        return Object.freeze({
          ...anchor,
          operations: Object.freeze({
            ...anchor.operations,
            stat: async (target: string) => {
              seen.push(target);
              return anchor.operations.stat(target);
            }
          })
        });
      }
    };

    await withOpenedProofPublicationRoot({
      runRoot: root,
      operations: backend,
      execute: async ({ operations }) => {
        await operations.stat(root);
      }
    });
    expect(seen).toEqual([root]);
  });

  it("preserves prototype-backed anchor lifecycle methods when decorating", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-platform-prototype-anchor-"));
    let closed = false;
    const backend = {
      openRoot: async (path: string) => {
        const anchor = await proofPublicationOperations.openRoot(path);
        return new class {
          readonly operations = anchor.operations;

          confirmRoot(target: string): Promise<boolean> {
            return anchor.confirmRoot(target);
          }

          async close(): Promise<void> {
            closed = true;
            await anchor.close();
          }
        }();
      }
    };
    const decorated = decorateProofPublicationOperations(backend, (operations) => operations);

    await withOpenedProofPublicationRoot({
      runRoot: root,
      operations: decorated,
      execute: async ({ operations }) => {
        await operations.stat(root);
      }
    });
    expect(closed).toBe(true);
  });

  it("keeps delegated overrides on the opened root after path replacement", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-platform-replacement-"));
    const openedRoot = `${root}-opened`;
    const backend = {
      openRoot: async (path: string) => {
        const anchor = await proofPublicationOperations.openRoot(path);
        return Object.freeze({
          ...anchor,
          operations: Object.freeze({
            ...anchor.operations,
            makeDirectory: async (target: string, recursive: boolean) =>
              anchor.operations.makeDirectory(target, recursive)
          })
        });
      }
    };

    await expect(withOpenedProofPublicationRoot({
      runRoot: root,
      operations: backend,
      execute: async ({ operations }) => {
        await rename(root, openedRoot);
        await mkdir(root);
        await operations.makeDirectory(join(root, "anchored-child"), false);
      }
    })).rejects.toMatchObject({ code: "PROOF_PUBLICATION_ROOT_CHANGED" });
    expect(await readdir(root)).toEqual([]);
    expect(await readdir(openedRoot)).toEqual(["anchored-child"]);
  });

  it("does not expose the Linux backend from the public index", async () => {
    const publicSurface = await import("../../src/runtime/proof-publication-store/index.js");
    expect(publicSurface).not.toHaveProperty("linuxProofPublicationOperations");
  });

  it("does not retain the obsolete publication-input conflict facade", async () => {
    const internalSurface = await import("../../src/runtime/proof-publication-store/internal.js");
    expect(internalSurface).not.toHaveProperty("hasPublicationInputConflict");
  });

  it("selects a fail-closed backend before unsupported mutation", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-platform-unsupported-"));
    const platform = await import("../../src/runtime/proof-publication-store/platform.js");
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
  });
});
