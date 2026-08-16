import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return {
    ...actual,
    readdirSync: vi.fn(() => ["101", "202"]),
    readFileSync: vi.fn()
  };
});

import {
  inspectLinuxProcessIdentity,
  inspectLinuxProcessSession,
  inspectLinuxProcessStartIdentity,
  inspectLinuxProcessVisibility
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";

const inaccessible = (code: "EACCES" | "EPERM") => Object.assign(new Error("permission denied"), { code });
const disappeared = Object.assign(new Error("process disappeared"), { code: "ENOENT" });

function stat(
  processId: number,
  processGroupId: number,
  sessionId: number,
  foregroundProcessGroupId: number,
  processStartIdentity = processId
): string {
  const fields = Array.from({ length: 20 }, () => "0");
  fields[0] = "S";
  fields[2] = String(processGroupId);
  fields[3] = String(sessionId);
  fields[5] = String(foregroundProcessGroupId);
  fields[19] = String(processStartIdentity);
  return `${processId} (process) ${fields.join(" ")}`;
}

function setEntries(entries: string[]): void {
  vi.mocked(readdirSync).mockReturnValue(entries as never);
}

beforeEach(() => {
  setEntries(["101", "202"]);
  vi.mocked(readFileSync).mockImplementation((path) => {
    if (String(path).includes("/101/")) return stat(101, 101, 9999, 101);
    return stat(202, 202, 4242, 202);
  });
});

describe("Linux process-session inspection", () => {
  it("reports supported procfs visibility from the shared metadata scan", () => {
    expect(inspectLinuxProcessVisibility()).toEqual({ status: "available" });
  });

  it("reports the Linux process-start identity from the shared metadata scan", () => {
    expect(inspectLinuxProcessStartIdentity(202)).toEqual({
      status: "present",
      processStartIdentity: 202
    });
  });

  it.each(["EACCES", "EPERM"] as const)(
    "still identifies a process when an unrelated proc entry is unreadable (%s)",
    (code) => {
      vi.mocked(readFileSync).mockImplementation((path) => {
        if (String(path).includes("/101/")) throw inaccessible(code);
        return stat(202, 202, 4242, 202);
      });

      expect(inspectLinuxProcessStartIdentity(202)).toEqual({
        status: "present",
        processStartIdentity: 202
      });
      expect(inspectLinuxProcessIdentity(202).status).toBe("present");
    }
  );

  it("reports absence when the requested process itself has disappeared", () => {
    vi.mocked(readFileSync).mockImplementation(() => {
      throw disappeared;
    });

    expect(inspectLinuxProcessStartIdentity(202)).toEqual({ status: "absent" });
    expect(inspectLinuxProcessIdentity(202)).toEqual({ status: "absent" });
  });

  it("fails closed when the requested process itself is unreadable", () => {
    vi.mocked(readFileSync).mockImplementation(() => {
      throw inaccessible("EACCES");
    });

    expect(inspectLinuxProcessStartIdentity(202)).toEqual({ status: "inspection_failed" });
    expect(inspectLinuxProcessIdentity(202)).toEqual({ status: "inspection_failed" });
  });

  it("fails closed when the requested process reports malformed metadata", () => {
    vi.mocked(readFileSync).mockReturnValue("202 malformed");

    expect(inspectLinuxProcessStartIdentity(202)).toEqual({ status: "inspection_failed" });
    expect(inspectLinuxProcessIdentity(202)).toEqual({ status: "inspection_failed" });
  });

  it("reports the full process identity from the shared metadata scan", () => {    expect(inspectLinuxProcessIdentity(202)).toEqual({
      status: "present",
      identity: {
        processId: 202,
        processGroupId: 202,
        sessionId: 4242,
        foregroundProcessGroupId: 202,
        processStartIdentity: 202
      }
    });
  });

  it("ignores a numeric proc entry that disappears during inspection", () => {
    vi.mocked(readFileSync).mockImplementation((path) => {
      if (String(path).includes("/101/")) throw disappeared;
      return stat(202, 202, 4242, 202);
    });

    expect(inspectLinuxProcessSession(4242)).toEqual({
      status: "present",
      processGroupIds: [202],
      foregroundProcessGroupId: 202
    });
  });

  it.each(["EACCES", "EPERM"] as const)(
    "fails closed for an unreadable non-leader proc entry (%s)",
    (code) => {
      vi.mocked(readFileSync).mockImplementation((path) => {
        if (String(path).includes("/101/")) throw inaccessible(code);
        return stat(202, 202, 4242, 202);
      });

      expect(inspectLinuxProcessSession(4242)).toEqual({ status: "inspection_failed" });
    }
  );

  it("fails closed when the known session leader is unreadable", () => {
    vi.mocked(readFileSync).mockImplementation((path) => {
      if (String(path).includes("/202/")) throw inaccessible("EACCES");
      return stat(101, 101, 9999, 101);
    });

    expect(inspectLinuxProcessSession(4242)).toEqual({ status: "inspection_failed" });
  });

  it("fails closed on malformed process metadata", () => {
    vi.mocked(readFileSync).mockImplementation((path) => {
      if (String(path).includes("/101/")) return "101 malformed";
      return stat(202, 202, 4242, 202);
    });

    expect(inspectLinuxProcessSession(4242)).toEqual({ status: "inspection_failed" });
  });

  it("fails closed when procfs enumeration is unavailable", () => {
    vi.mocked(readdirSync).mockImplementation(() => {
      throw inaccessible("EACCES");
    });

    expect(inspectLinuxProcessSession(4242)).toEqual({ status: "inspection_failed" });
    expect(inspectLinuxProcessVisibility()).toEqual({ status: "inspection_failed" });
  });

  it("confirms absence when every readable process is unrelated", () => {
    vi.mocked(readFileSync).mockImplementation((path) => {
      const processId = Number(String(path).match(/\/([0-9]+)\//)?.[1]);
      return stat(processId, processId, 9999, processId);
    });

    expect(inspectLinuxProcessSession(4242)).toEqual({ status: "absent" });
  });

  it("keeps a surviving session member when its leader is absent", () => {
    setEntries(["303"]);
    vi.mocked(readFileSync).mockReturnValue(stat(303, 303, 4242, 303));

    expect(inspectLinuxProcessSession(4242)).toEqual({
      status: "present",
      processGroupIds: [303],
      foregroundProcessGroupId: 303
    });
  });

  it("reports all controlled process groups in deterministic order", () => {
    setEntries(["303", "202", "404"]);
    vi.mocked(readFileSync).mockImplementation((path) => {
      const processId = Number(String(path).match(/\/([0-9]+)\//)?.[1]);
      return stat(processId, processId, 4242, 0);
    });

    expect(inspectLinuxProcessSession(4242)).toEqual({
      status: "present",
      processGroupIds: [202, 303, 404],
      foregroundProcessGroupId: null
    });
  });

  it("fails closed on conflicting foreground process groups", () => {
    setEntries(["202", "303"]);
    vi.mocked(readFileSync).mockImplementation((path) => {
      const processId = Number(String(path).match(/\/([0-9]+)\//)?.[1]);
      return stat(processId, processId, 4242, processId);
    });

    expect(inspectLinuxProcessSession(4242)).toEqual({ status: "inspection_failed" });
  });
});
