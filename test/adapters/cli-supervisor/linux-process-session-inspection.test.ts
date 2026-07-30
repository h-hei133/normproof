import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return {
    ...actual,
    readdirSync: vi.fn(() => ["101", "202"]),
    readFileSync: vi.fn()
  };
});

import { inspectLinuxProcessSession } from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";

const inaccessible = Object.assign(new Error("permission denied"), { code: "EACCES" });

beforeEach(() => {
  vi.mocked(readFileSync).mockImplementation((path) => {
    if (String(path).includes("/101/")) throw inaccessible;
    return "202 (controlled) S 1 202 4242 0 202";
  });
});

describe("Linux process-session inspection", () => {
  it("finds a controlled session despite an unrelated inaccessible proc entry", () => {
    expect(inspectLinuxProcessSession(4242)).toEqual({
      status: "present",
      processGroupIds: [202],
      foregroundProcessGroupId: 202
    });
  });

  it("confirms absence despite an unrelated inaccessible proc entry", () => {
    vi.mocked(readFileSync).mockImplementation((path) => {
      if (String(path).includes("/101/")) throw inaccessible;
      return "202 (other) S 1 202 9999 0 202";
    });

    expect(inspectLinuxProcessSession(4242)).toEqual({ status: "absent" });
  });
});
