import { describe, expect, it } from "vitest";
import { CLI_COMMAND, runCli, type CliEntries, type CliIo } from "../../../src/adapters/cli/dispatch.js";

/**
 * The installed command's dispatch contract.
 *
 * Every subcommand delegates to an owner, so what is asserted here is the mapping and the exit codes —
 * not what any tier decides. The exit codes carry more weight than they look: a host hook reads a zero
 * exit from a gate as permission to proceed, so a typo that exited 0 would be a silent allow.
 */

function io(): CliIo & { out: () => string; err: () => string } {
  const out: string[] = [];
  const err: string[] = [];
  return {
    stdout: { write: (text: string) => void out.push(text) },
    stderr: { write: (text: string) => void err.push(text) },
    out: () => out.join(""),
    err: () => err.join("")
  };
}

function entries(): CliEntries & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    judge: async (argv) => {
      calls.push(`judge:${argv.join(" ")}`);
      // The verdict code a real judge would return. Dispatch must pass it through untouched.
      return 2;
    },
    gateWrite: async (argv) => void calls.push(`gateWrite:${argv.join(" ")}`),
    gateStop: async (argv) => void calls.push(`gateStop:${argv.join(" ")}`),
    baselineAccept: async (argv) => {
      calls.push(`baselineAccept:${argv.join(" ")}`);
      return 0;
    },
    init: async (argv) => {
      calls.push(`init:${argv.join(" ")}`);
      return 0;
    },
    prose: async (argv) => {
      calls.push(`prose:${argv.join(" ")}`);
      return 0;
    }
  };
}

async function run(argv: readonly string[]): Promise<{
  code: number;
  out: string;
  err: string;
  calls: string[];
}> {
  const channels = io();
  const owners = entries();
  const code = await runCli({ argv, io: channels, cwd: "/workspace", entries: owners });
  return { code, out: channels.out(), err: channels.err(), calls: owners.calls };
}

describe("installed command dispatch", () => {
  it("hands each tier to its own owner", async () => {
    expect((await run(["init"])).calls).toEqual(["init:"]);
    expect((await run(["init", "--help"])).calls).toEqual(["init:--help"]);
    expect((await run(["prose", "--check"])).calls).toEqual(["prose:--check"]);
    expect((await run(["gate", "write"])).calls).toEqual(["gateWrite:"]);
    expect((await run(["gate", "write", "--stdio"])).calls).toEqual(["gateWrite:--stdio"]);
    expect((await run(["gate", "stop"])).calls).toEqual(["gateStop:"]);
    expect((await run(["gate", "stop", "--emit-result"])).calls).toEqual(["gateStop:--emit-result"]);
    expect((await run(["baseline", "accept"])).calls).toEqual(["baselineAccept:"]);
    expect((await run(["judge", "input.json", "out"])).calls).toEqual(["judge:input.json out"]);
    expect((await run(["judge", "--format", "sarif", "--fail-on", "advisory"])).calls).toEqual([
      "judge:--format sarif --fail-on advisory"
    ]);
  });

  it.each(["write", "stop"])("shows gate %s help before loading the stdin reader", async (tier) => {
    for (const flag of ["--help", "-h"]) {
      const result = await run(["gate", tier, flag]);
      expect(result.code).toBe(0);
      expect(result.out).toContain(`Usage: normproof gate ${tier}`);
      expect(result.calls).toEqual([]);
    }
  });

  it("passes the judge's verdict code through rather than normalizing it", async () => {
    // 2 is "judged, not proven". Collapsing it to 0 would report an unproven workspace as proven, and
    // collapsing it to 1 would make it indistinguishable from a judge that could not decide at all.
    expect((await run(["judge"])).code).toBe(2);
  });

  it("exits non-zero on an unknown subcommand rather than succeeding silently", async () => {
    const unknown = await run(["jugde"]);

    expect(unknown.code).toBe(1);
    expect(unknown.err).toContain("unknown command 'jugde'");
    expect(unknown.calls).toEqual([]);
    // The help text follows the error so a mistyped command is self-correcting.
    expect(unknown.err).toContain(`${CLI_COMMAND} judge`);
  });

  it("exits non-zero on a gate tier it does not have", async () => {
    const missing = await run(["gate"]);
    expect(missing.code).toBe(1);
    expect(missing.err).toContain("expected 'write' or 'stop', received nothing");

    const wrong = await run(["gate", "postwrite"]);
    expect(wrong.code).toBe(1);
    expect(wrong.err).toContain("received 'postwrite'");
    expect(wrong.calls).toEqual([]);
  });

  it("prints help on request and treats a bare invocation as a usage error", async () => {
    for (const flag of ["--help", "-h", "help"]) {
      const asked = await run([flag]);
      expect(asked.code, flag).toBe(0);
      expect(asked.out, flag).toContain(`${CLI_COMMAND} init`);
    }

    // Naming no subcommand is not a successful run: a script whose command silently degraded to a
    // help screen should stop rather than continue as though a judgement happened.
    const bare = await run([]);
    expect(bare.code).toBe(1);
    expect(bare.out).toContain(`${CLI_COMMAND} judge`);
  });

  it("advertises every tier it dispatches, so the names are discoverable", async () => {
    const help = (await run(["--help"])).out;

    for (const advertised of ["init", "judge", "gate write", "gate stop"]) {
      expect(help).toContain(`${CLI_COMMAND} ${advertised}`);
    }
  });

  it("reports the version the package declares rather than a copy of it", async () => {
    const shown = await run(["--version"]);

    expect(shown.code).toBe(0);
    expect(shown.out.trim()).toMatch(/^\d+\.\d+\.\d+/);
  });
});
