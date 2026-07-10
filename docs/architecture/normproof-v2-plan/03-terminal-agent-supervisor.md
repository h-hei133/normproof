# Terminal Agent Supervisor

## Goal

`np attach <agent-cli>` should let users keep the normal terminal-agent feel while NormProof supervises proof checkpoints and repair flow.

Users should still type prompts into the agent session. They should not run many long internal commands.

## Session model

Input flow:

```text
user input
  -> NormProof session controller
  -> NormProof command handler or agent stdin
```

Output flow:

```text
agent stdout and stderr
  -> NormProof output stream
  -> terminal
```

NormProof should not treat agent output as strong proof. Agent output can be a transcript pointer, a completion claim, or a turn signal candidate.

## Control command namespace

NormProof should use a dedicated command prefix to avoid collisions with agent commands.

Implemented v2.6 commands:

- `/np status`
- `/np checkpoint`
- `/np gate`
- `/np repair`
- `/np verify <command-id>`
- `/np exit`

The repair command stores a process record only. It is not sent to the agent and is not executed. This supervisor flow does not write `verdict.json` or `ledger.json`.

The current internal attach entry is:

```bash
tsx src/adapters/cli-supervisor/cli.ts --manifest path/to/task.json -- agent-command agent-arg
```

It reads the existing task manifest format, initializes the task packet record, derives the verification allowlist, and starts the existing supervisor. It is an internal entry, not a stable external release, and it does not send the task packet to the child agent.

Repair delivery, finalization, pause, and resume are planned commands. They must not be exposed until their underlying boundaries are implemented.

## Session files

A supervised session should write under:

```text
.normproof/runs/<run-id>/
```

Expected layout:

```text
session.json
task.json
checkpoints/
observations/
verification/
repair/
artifacts/
```

`artifacts/verdict.json` and `artifacts/ledger.json` are reserved for a future final-proof flow and are not written by the implemented supervisor.

## Agent compatibility

The first version should target simple terminal agents that accept stdin and print stdout. Complex full-screen terminal interfaces can be handled later through a different mode.

## Failure handling

The supervisor should handle:

- agent launch failure;
- agent process exit;
- unsupported terminal behavior;
- invalid NormProof command;
- stale repair packet;
- proof gate failure;
- verification timeout.

## User experience rule

The user interface should display concise status. Full JSON should be stored and sent to the agent, not forced on the human user.
