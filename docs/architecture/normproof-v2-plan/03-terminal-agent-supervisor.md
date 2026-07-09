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

Initial commands:

- `/np status`
- `/np checkpoint`
- `/np gate`
- `/np repair`
- `/np send-repair`
- `/np verify`
- `/np finalize`
- `/np pause`
- `/np resume`

The first implementation should start with only:

- `/np status`
- `/np checkpoint`
- `/np exit`

More commands should be added only when the underlying contract and storage are ready.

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

`artifacts/verdict.json` and `artifacts/ledger.json` are written only during final proof.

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
