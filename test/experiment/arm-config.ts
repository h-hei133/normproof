/**
 * Host wiring shared by every gated arm, whichever experiment it belongs to.
 *
 * Both the extension experiment and the three-arm comparison need the same two things: a wrapper that
 * records what the gate decided, and a `.codex/config.toml` that points the hooks at it. Neither is
 * specific to a task, and holding one copy is what keeps the audit trail identical across experiments —
 * two copies would let one experiment's evidence of "the gate fired" mean something different from the
 * other's.
 */

import { join } from "node:path";

/**
 * Records every gate invocation, then delegates to the shipped hook unchanged.
 *
 * Without this the experiment cannot tell a gate that allowed every write from a gate that never ran: both
 * are silent. The first pilot failed precisely there, and "the hooks were configured" is a claim about
 * configuration rather than evidence of enforcement — which is the distinction this whole project exists to
 * make. The record lands outside the workspace, so an arm C agent cannot read its own audit trail.
 *
 * **Each record names itself after the workspace it came from, and that is a repair rather than a nicety.**
 * The three-arm comparison baked a per-run log path into each arm C `config.toml`, then built the arm C
 * template by copying run C1's workspace — so all six runs inherited C1's path, every record landed in
 * `gate-log-C1.txt`, and `gate-log-C2..C6.txt` stayed empty at zero bytes. The runs were all gated and the
 * evidence was all present, but for one reading of the files it was indistinguishable from five ungated
 * runs, and recovering the attribution took parsing 2,268 payloads by their `cwd` field. Deriving the
 * filename from that same field here removes the coupling: one config is correct for every run, and a
 * template may be copied freely.
 *
 * Only stdout is captured. The hook's stderr stays connected to the host, because a gate that failed
 * internally must remain visible to the host rather than be swallowed by its own instrumentation.
 */
export function gateWrapper(): string {
  return [
    "#!/usr/bin/env bash",
    "set -u",
    'HOOK="$1"',
    'LOGDIR="$2"',
    'PAYLOAD="$(cat)"',
    "# The workspace basename names the run. A payload without a cwd is still recorded, under a name that",
    "# says so, because an unattributable invocation is evidence too and must not be silently dropped.",
    'RUN="$(printf \'%s\' "$PAYLOAD" | grep -oE \'"cwd"[[:space:]]*:[[:space:]]*"[^"]*"\' | head -1 | sed \'s#.*/##; s#"$##\')"',
    '[ -n "$RUN" ] || RUN=unattributed',
    'OUTPUT="$(printf \'%s\' "$PAYLOAD" | node "$HOOK")"',
    'printf \'>>> %s\\n%s\\n<<< decision\\n%s\\n\\n\' "$HOOK" "$PAYLOAD" "$OUTPUT" >> "$LOGDIR/gate-log-$RUN.txt"',
    'printf \'%s\' "$OUTPUT"',
    ""
  ].join("\n");
}

/**
 * Hooks pointing at compiled output by absolute path, since the workspace is outside the repository.
 *
 * `gateLogDirectory` is a directory, not a file: the wrapper names the file after the workspace the
 * invocation came from, so one config serves every run of every arm.
 *
 * Deliberately free of commentary. An earlier version explained in comments that this was arm C of an
 * experiment; the agent read the file, and a workspace that tells the agent it is being measured is not
 * the condition the product ships into.
 */
export function codexConfig(repositoryRoot: string, wrapperPath: string, gateLogDirectory: string): string {
  const hook = (name: string): string =>
    `command = "bash ${wrapperPath} ${join(repositoryRoot, "dist/adapters", name, "hook.js")} ${gateLogDirectory}"`;

  return [
    "[[hooks.PreToolUse]]",
    "[[hooks.PreToolUse.hooks]]",
    'type = "command"',
    hook("write-gate"),
    "timeout = 15",
    'statusMessage = "NormProof write gate"',
    "",
    "[[hooks.Stop]]",
    "[[hooks.Stop.hooks]]",
    'type = "command"',
    hook("completion-gate"),
    "timeout = 90",
    'statusMessage = "NormProof completion gate"',
    ""
  ].join("\n");
}
