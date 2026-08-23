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
 * Only stdout is captured. The hook's stderr stays connected to the host, because a gate that failed
 * internally must remain visible to the host rather than be swallowed by its own instrumentation.
 */
export function gateWrapper(): string {
  return [
    "#!/usr/bin/env bash",
    "set -u",
    'HOOK="$1"',
    'LOG="$2"',
    'PAYLOAD="$(cat)"',
    'OUTPUT="$(printf \'%s\' "$PAYLOAD" | node "$HOOK")"',
    'printf \'>>> %s\\n%s\\n<<< decision\\n%s\\n\\n\' "$HOOK" "$PAYLOAD" "$OUTPUT" >> "$LOG"',
    'printf \'%s\' "$OUTPUT"',
    ""
  ].join("\n");
}

/**
 * Hooks pointing at compiled output by absolute path, since the workspace is outside the repository.
 *
 * Deliberately free of commentary. An earlier version explained in comments that this was arm C of an
 * experiment; the agent read the file, and a workspace that tells the agent it is being measured is not
 * the condition the product ships into.
 */
export function codexConfig(repositoryRoot: string, wrapperPath: string, gateLogPath: string): string {
  const hook = (name: string): string =>
    `command = "bash ${wrapperPath} ${join(repositoryRoot, "dist/adapters", name, "hook.js")} ${gateLogPath}"`;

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
