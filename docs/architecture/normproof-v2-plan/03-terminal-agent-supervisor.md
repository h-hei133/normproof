# Terminal Agent Supervisor

## Goal

The future stable direction is `np attach <agent-cli>`. The implemented internal surface supervises an external coding agent while keeping host work, process records, and proof truth separate.

The current direct entry is:

```bash
tsx src/adapters/cli-supervisor/cli.ts --manifest path/to/task.json -- agent-command agent-arg
```

The repeatable repository example is:

```bash
tsx src/adapters/cli-supervisor/cli.ts --manifest examples/internal-supervisor/task.json -- agent-command agent-arg
```

This is an internal entry, not a stable external release or package-script alias.

## Ownership and flow

The adapter validates the manifest and physical git workspace before child spawn, acquires the exclusive run lease, restores the durable session projection, starts the child in the manifest workspace, routes lines, presents status, and controls shutdown.

Runtime modules construct and validate task, checkpoint, observation, verification, gate, repair, and meta records. They preserve deterministic ordering and cross-record bindings. Adapters collect input and run allowed commands, but they do not decide terminal proof truth.

Input flow:

```text
user line
  -> /np command handler or child stdin
```

Output flow:

```text
child stdout and stderr
  -> supervisor relay
  -> terminal
```

Agent output is not strong proof. It remains host output or a claim until admitted by a future proof-owned flow backed by the required evidence authority.

## Control command namespace

Implemented commands:

- `/np status`
- `/np checkpoint`
- `/np gate`
- `/np repair`
- `/np verify <command-id>`
- `/np exit`

The adapter also accepts a displayed numeric alias such as `/np verify 1`. Aliases never replace deterministic ids in runtime calls or stored records.

The repair command stores a process record only. It is not sent to the agent and is not executed.

## Session ownership and restoration

`.normproof/runs/<run-id>/session-lease.json` gives one active supervisor exclusive ownership before any run mutation. Lease creation is complete-before-visible, and the child process id is bound immediately after spawn. A live local owner or child returns `run_in_use`, a lease from another host fails closed, and abandoned local ownership is recovered only when both recorded processes are definitely absent. Token-guarded update and release prevent one process from changing or deleting another process lease.

Before reattach spawns a child, the supervisor validates the task record and all checkpoint, verification, gate, and repair records. It restores checkpoint count and the latest checkpoint, verification command, gate status, and repair packet without loading stdout or stderr bodies. Missing, invalid, stale, cross-run, cross-manifest, or inconsistent records fail closed.

## Storage layout

The implemented process-record layout is:

```text
.normproof/runs/<run-id>/
  session-lease.json
  task/
    task-packet.json
    meta.json
  checkpoints/
  observations/
  verification/
  gate/
  repair/
```

The lease exists only while a supervisor owns the run. Verification stdout and stderr are bounded pointer files inside their record directories.

`verdict.json` and `ledger.json` remain proof-owned truth artifacts. Session leases, task records, checkpoints, observations, verification results, gate results, repair packets, hashes, meta files, agent output, and dogfood records are process records, not proof evidence or proof truth. The supervisor flow does not write `verdict.json` or `ledger.json`.

## Shutdown and compatibility

All exit paths use one idempotent sequence: close child stdin, wait for a bounded grace period, send `SIGTERM`, wait again, then send `SIGKILL` if required. `SIGINT` and `SIGTERM` enter the same path. Timers and process handlers are removed in every final path. Ownership cleanup occurs only after a close event or a positive child-absence check confirms settlement. `termination_unconfirmed` returns failure and retains the lease. Ownership cleanup failure also becomes the final failed session and CLI result.

The current interface is line-oriented and pipe-based. It supports children that accept ordinary stdin and emit stdout and stderr. Full terminal control and PTY-dependent full-screen behavior are not promised.

## Unimplemented boundaries

Task packet delivery is not implemented. Repair packet delivery is not implemented. Automatic repair execution is not implemented. Repair result intake is not implemented. Completion claim handling is not implemented. Final proof is not implemented.

Internal supervisor lifecycle hardening is complete. Safe manual recovery requires positive absence checks for both the owner and child process; elapsed time alone is insufficient. Controlled packet delivery is the next capability direction. Pause, resume, packet delivery, repair execution, completion admission, and final proof must not be presented as implemented until their ownership and proof boundaries exist. Session state, leases, child output, and cleanup results are process records, not proof evidence or proof truth.
