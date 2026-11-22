#!/usr/bin/env node
import { runCli, type CliEntries } from "./dispatch.js";

/**
 * The installed binary.
 *
 * `runCli` dispatches to the command owners and returns a process exit code.
 *
 * Every tier is imported inside its own thunk rather than at module scope. That is a measured
 * constraint, not a style choice: `docs/product-direction/checkpoint-architecture.md` records the
 * per-write gate's wall-clock budget, and a static import of the judge would pull the norm engine and
 * the evidence collector into a process whose only job is to compare a path against a glob.
 */
const entries: CliEntries = {
  judge: async (argv, io, cwd) => {
    // Written on one line each so no `import` begins a line: `test/guard/repository-boundaries.ts`
    // asserts static imports precede executable declarations, and a line-leading dynamic `import(`
    // is indistinguishable from a hoisted one to a line-oriented guard. Deferring to the guard is
    // cheaper than carving it an exception that its next reader would have to re-derive.
    const { main } = await import("../sidecar-file/cli.js");
    const { resolveJudgeArgv, workspaceProfileRoot } = await import("./judge-argv.js");
    // A workspace that ran `normproof init` has an input document, a manifest, and its own pack at
    // paths this project chose. Resolving them here is what makes `normproof judge` with no arguments
    // the whole of the second step in the quickstart.
    const resolved = await resolveJudgeArgv({ argv, cwd });
    if ("failure" in resolved) {
      io.stderr.write(`${resolved.failure}\n`);
      // Could not judge, which is distinct from judged-and-not-proven. The sidecar entry reserves 2
      // for the latter, and a check runner has to be able to tell them apart.
      return 1;
    }
    const profileRootDir = await workspaceProfileRoot(cwd);
    await main([...resolved.argv], profileRootDir === null ? {} : { profileRootDir });
    // `main` reports its verdict through `process.exitCode`. Reading it back here rather than in the
    // dispatcher keeps knowledge of that contract with the one call that depends on it.
    return typeof process.exitCode === "number" ? process.exitCode : 0;
  },
  gateWrite: async (argv) => {
    const { main } = await import("../write-gate/hook.js");
    await main(argv);
  },
  gateStop: async (argv) => {
    const { main } = await import("../completion-gate/hook.js");
    await main([...argv]);
  },
  init: async (argv, io, cwd) => {
    const { runInitCommand } = await import("./init.js");
    return await runInitCommand(argv, io, cwd);
  },
  prose: async (argv, io, cwd) => {
    const { runProseCommand } = await import("./prose.js");
    return await runProseCommand(argv, io, cwd);
  },
  baselineAccept: async (argv, io, cwd) => {
    const { runBaselineAcceptCommand } = await import("./baseline-accept.js");
    return await runBaselineAcceptCommand(argv, io, cwd);
  }
};

const code = await runCli({
  argv: process.argv.slice(2),
  io: { stdout: process.stdout, stderr: process.stderr },
  cwd: process.cwd(),
  entries
});

// Assigning rather than calling `process.exit`: a pending stdout write to a pipe can be discarded by
// an immediate exit, and a gate whose decision never reaches the host reads as silence.
process.exitCode = code;
