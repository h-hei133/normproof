import { describe, expect, it } from "vitest";
import {
  listAllowlistedCommandIds,
  resolveAllowedCommand,
  type VerificationAllowlist
} from "../../../src/runtime/verification/command-allowlist.js";

const allowlist: VerificationAllowlist = {
  commands: [
    { commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] },
    { commandId: "unit_tests", argv: ["node", "-e", "process.exit(0)"] }
  ]
};

describe("verification command allowlist", () => {
  it("resolves configured command ids to argv arrays", () => {
    const resolved = resolveAllowedCommand(allowlist, "typecheck");
    expect(resolved.status).toBe("ok");
    if (resolved.status !== "ok") return;
    expect(resolved.command.argv).toEqual(["node", "-e", "process.exit(0)"]);
    expect(listAllowlistedCommandIds(allowlist)).toEqual(["typecheck", "unit_tests"]);
  });

  it("rejects unknown command ids and empty allowlists", () => {
    expect(resolveAllowedCommand(allowlist, "missing").status).toBe("failed");
    expect(resolveAllowedCommand({ commands: [] }, "typecheck").status).toBe("failed");
    expect(resolveAllowedCommand(null, "typecheck").status).toBe("failed");
  });

  it("rejects shell-string style argv entries", () => {
    const bad: VerificationAllowlist = {
      commands: [{ commandId: "shellish", argv: ["echo hi && rm -rf /"] }]
    };
    const resolved = resolveAllowedCommand(bad, "shellish");
    expect(resolved.status).toBe("failed");
    if (resolved.status !== "failed") return;
    expect(resolved.reason).toBe("invalid_argv");
  });
});
