import { constants } from "node:fs";
import { access, chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const fault = vi.hoisted(() => ({
  mode: "none" as "none" | "temporary_unlink" | "temporary_close" | "final_link" | "changed_descriptor" | "stale_descriptor_unlink",
  descriptorPath: "",
  used: false
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    open: async (...args: Parameters<typeof actual.open>) => {
      const handle = await actual.open(...args);
      let closeUsed = false;
      return new Proxy(handle, {
        get(target, property) {
          if (
            property === "close"
            && fault.mode === "temporary_close"
            && !closeUsed
            && String(args[0]).endsWith(".tmp")
          ) {
            closeUsed = true;
            return async () => {
              throw new Error("temporary descriptor handle close failed");
            };
          }
          const value = Reflect.get(target, property, target);
          return typeof value === "function" ? value.bind(target) : value;
        }
      });
    },
    link: async (...args: Parameters<typeof actual.link>) => {
      if (fault.mode === "final_link" && !fault.used) {
        fault.used = true;
        await actual.writeFile(args[1], "existing descriptor\n");
        throw Object.assign(new Error("descriptor already exists"), { code: "EEXIST" });
      }
      return actual.link(...args);
    },
    unlink: async (path: Parameters<typeof actual.unlink>[0]) => {
      const text = String(path);
      if (fault.mode === "stale_descriptor_unlink" && text === fault.descriptorPath && !fault.used) {
        fault.used = true;
        throw new Error("stale descriptor unlink failed");
      }
      if (
        (fault.mode === "temporary_unlink" || fault.mode === "changed_descriptor")
        && text.endsWith(".tmp")
        && !fault.used
      ) {
        fault.used = true;
        if (fault.mode === "changed_descriptor") {
          await actual.unlink(fault.descriptorPath);
          await actual.writeFile(fault.descriptorPath, "changed descriptor\n");
        }
        throw new Error("temporary descriptor unlink failed");
      }
      return actual.unlink(path);
    }
  };
});

import {
  createLocalControlEndpoint,
  LocalControlEndpointSetupError
} from "../../../src/adapters/cli-supervisor/local-control/endpoint.js";

const roots: string[] = [];

afterEach(async () => {
  fault.mode = "none";
  fault.descriptorPath = "";
  fault.used = false;
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "normproof-local-control-transaction-"));
  roots.push(root);
  const runRoot = join(root, "run");
  const runtime = join(root, "runtime");
  await mkdir(runRoot);
  await mkdir(runtime);
  await chmod(runtime, 0o700);
  fault.descriptorPath = join(runRoot, "local-control-endpoint.json");
  return { root, runRoot, runtime };
}

async function create(input: Awaited<ReturnType<typeof fixture>>) {
  return createLocalControlEndpoint({
    runRoot: input.runRoot,
    runId: "run_endpoint_transaction",
    sessionId: "session_endpoint_transaction",
    runtimeDirectory: input.runtime,
    onConnection: () => undefined
  });
}

describe("local control descriptor transaction", () => {
  it("does not ignore a temporary handle close failure", async () => {
    const input = await fixture();
    fault.mode = "temporary_close";
    await expect(create(input)).rejects.toThrow("temporary descriptor handle close failed");
    await expect(readdir(input.runtime)).resolves.toEqual([]);
    await expect(readdir(input.runRoot)).resolves.toEqual([]);
  });

  it("reports temporary unlink uncertainty and leaves the current resource owned", async () => {
    const input = await fixture();
    fault.mode = "temporary_unlink";
    await expect(create(input)).rejects.toSatisfy((error: unknown) =>
      error instanceof LocalControlEndpointSetupError && error.cleanupUncertain
    );
    expect(fault.used).toBe(true);
    const children = await readdir(input.runRoot);
    expect(children).toHaveLength(1);
    expect(children[0]).toMatch(/^\.local-control-endpoint\.json\..+\.tmp$/);
  });

  it("preserves an existing descriptor when final installation is rejected", async () => {
    const input = await fixture();
    fault.mode = "final_link";
    await expect(create(input)).rejects.toThrow("descriptor already exists");
    await expect(readFile(fault.descriptorPath, "utf8")).resolves.toBe("existing descriptor\n");
    await expect(access(fault.descriptorPath, constants.F_OK)).resolves.toBeUndefined();
  });

  it("does not remove a descriptor whose content changes during rollback", async () => {
    const input = await fixture();
    fault.mode = "changed_descriptor";
    await expect(create(input)).rejects.toSatisfy((error: unknown) =>
      error instanceof LocalControlEndpointSetupError && error.cleanupUncertain
    );
    await expect(readFile(fault.descriptorPath, "utf8")).resolves.toBe("changed descriptor\n");
  });

  it("retains uncertainty after stale socket removal and descriptor cleanup failure", async () => {
    const input = await fixture();
    const first = await create(input);
    const descriptor = JSON.parse(await readFile(fault.descriptorPath, "utf8")) as Record<string, unknown>;
    descriptor.processId = 999_999_999;
    descriptor.processStartIdentity = 1;
    await writeFile(fault.descriptorPath, `${JSON.stringify(descriptor)}\n`);
    fault.mode = "stale_descriptor_unlink";

    await expect(create(input)).rejects.toSatisfy((error: unknown) =>
      error instanceof LocalControlEndpointSetupError && error.cleanupUncertain
    );
    expect(fault.used).toBe(true);
    await expect(access(first.socketPath, constants.F_OK)).rejects.toThrow();
    await expect(access(fault.descriptorPath, constants.F_OK)).resolves.toBeUndefined();

    await first.close();
  });
});
