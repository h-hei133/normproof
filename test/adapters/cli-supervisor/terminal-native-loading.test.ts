import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.doUnmock("@lydell/node-pty");
  vi.resetModules();
});

describe("terminal native runtime loading", () => {
  it("loads pipe Supervisor code without loading the optional native terminal runtime", async () => {
    vi.resetModules();
    vi.doMock("@lydell/node-pty", () => {
      throw new Error("native terminal runtime unavailable");
    });

    await expect(import("../../../src/adapters/cli-supervisor/supervisor.js"))
      .resolves.toMatchObject({ attachSupervisor: expect.any(Function) });
  });
});
