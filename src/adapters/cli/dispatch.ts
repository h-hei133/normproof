/**
 * The installed command's subcommand dispatcher.
 *
 * NormProof ships three tiers — a judge over a workspace, a completion gate, and a per-write gate —
 * and before this module each was reachable only by an explicit `node dist/…` path. That is the
 * expert tier's interface, and `docs/product-direction/product-thesis.md` names a second user who
 * configures nothing. A user who cannot invoke the judge is not served by a better norm pack.
 *
 * Dispatch only. Every subcommand delegates to the entry point that already owns that tier, so there
 * is no second judge path and no second gate decision. What lives here is the mapping from a name to
 * an owner, plus the help text that makes the names discoverable.
 */

export type CliIo = {
  stdout: { write(text: string): void };
  stderr: { write(text: string): void };
};

/**
 * What a subcommand needs to run.
 *
 * The entries are injected rather than imported at module scope so dispatch stays testable without
 * spawning a process, and so an unused tier's module is not loaded on every invocation — startup cost
 * is a gate constraint measured in `docs/product-direction/checkpoint-architecture.md`.
 */
export type CliEntries = {
  /**
   * Returns the judge's exit code, which reports the verdict rather than whether the process ran.
   *
   * Returned rather than left on `process.exitCode` for the dispatcher to read back: the sidecar entry
   * reports through that global, and knowledge of that belongs in the thunk that calls it. A
   * dispatcher reading a global a tier happened to set cannot tell an unset code from a zero one.
   */
  judge: (argv: readonly string[], io: CliIo, cwd: string) => Promise<number>;
  /**
   * Records the workspace's accepted baseline and reports its exit code.
   *
   * Separate from `judge` rather than a flag on it: accepting a baseline is the act that moves every
   * future verdict, and a value a judgement writes as a side effect is a value nobody reviewed.
   */
  baselineAccept: (argv: readonly string[], io: CliIo, cwd: string) => Promise<number>;
  gateWrite: (argv: readonly string[]) => Promise<void>;
  gateStop: (argv: readonly string[]) => Promise<void>;
  init: (argv: readonly string[], io: CliIo, cwd: string) => Promise<number>;
  prose: (argv: readonly string[], io: CliIo, cwd: string) => Promise<number>;
};

export const CLI_COMMAND = "normproof";

const HELP = `${CLI_COMMAND} — judge whether work is proven, not whether an agent claimed it.

Usage:
  ${CLI_COMMAND} init                 Generate .normproof/ for this workspace and print hook setup
  ${CLI_COMMAND} judge [options]      Judge the workspace against its norm pack
  ${CLI_COMMAND} prose [options]      Print, check, or synchronize compiled workspace instructions
  ${CLI_COMMAND} baseline accept      Record the measurements a later judgement compares against
  ${CLI_COMMAND} gate write           Per-write gate; reads a hook payload on stdin
  ${CLI_COMMAND} gate stop            Completion gate; reads a hook payload on stdin

Run '${CLI_COMMAND} <command> --help' for a command's own options.

The gates are invoked by an agent host, not by hand. '${CLI_COMMAND} init' prints the configuration
that wires them up.
`;

const GATE_HELP = {
  write: `Usage: ${CLI_COMMAND} gate write [--emit-result | --stdio]\n\n` +
    "Read a write hook payload on stdin. --emit-result returns the explicit result; --stdio serves newline-delimited write requests.\n",
  stop: `Usage: ${CLI_COMMAND} gate stop [--emit-result]\n\n` +
    "Read a completion hook payload on stdin. --emit-result returns the explicit result.\n"
};

/**
 * Runs one invocation and returns its exit code.
 *
 * An unknown subcommand exits non-zero. That matters more than it looks: a typo that exited 0 would
 * read to a host hook as a gate that allowed the action, which is a silent failure in exactly the
 * place the project promises not to have one.
 */
export async function runCli(input: {
  argv: readonly string[];
  io: CliIo;
  cwd: string;
  entries: CliEntries;
}): Promise<number> {
  const [command, ...rest] = input.argv;

  if (command === undefined || command === "--help" || command === "-h" || command === "help") {
    input.io.stdout.write(HELP);
    return command === undefined ? 1 : 0;
  }

  if (command === "--version" || command === "-v") {
    // Read from the package rather than duplicated here: a version constant in source drifts from
    // the one npm publishes, and the published one is what a user reports in an issue.
    const { readFile } = await import("node:fs/promises");
    const { fileURLToPath } = await import("node:url");
    const { dirname, join } = await import("node:path");
    const here = dirname(fileURLToPath(import.meta.url));
    const text = await readFile(join(here, "..", "..", "..", "package.json"), "utf8");
    const { version } = JSON.parse(text) as { version: string };
    input.io.stdout.write(`${version}\n`);
    return 0;
  }

  switch (command) {
    case "init":
      return await input.entries.init(rest, input.io, input.cwd);

    case "prose":
      return await input.entries.prose(rest, input.io, input.cwd);

    case "judge":
      // Passed through rather than normalized: the verdict lives in the exit code, and that is the
      // contract a continuous-integration step depends on.
      return await input.entries.judge(rest, input.io, input.cwd);

    case "baseline": {
      const tier = rest[0];
      if (tier === "accept") {
        return await input.entries.baselineAccept(rest.slice(1), input.io, input.cwd);
      }
      input.io.stderr.write(
        `${CLI_COMMAND} baseline: expected 'accept', received ${tier === undefined ? "nothing" : `'${tier}'`}\n`
      );
      return 1;
    }

    case "gate": {
      const [tier, ...args] = rest;
      if (tier === "write" || tier === "stop") {
        if (args.includes("--help") || args.includes("-h")) {
          input.io.stdout.write(GATE_HELP[tier]);
        } else if (tier === "write") {
          await input.entries.gateWrite(args);
        } else {
          await input.entries.gateStop(args);
        }
        return 0;
      }
      input.io.stderr.write(
        `${CLI_COMMAND} gate: expected 'write' or 'stop', received ${tier === undefined ? "nothing" : `'${tier}'`}\n`
      );
      return 1;
    }

    default:
      input.io.stderr.write(`${CLI_COMMAND}: unknown command '${command}'\n\n${HELP}`);
      return 1;
  }
}
