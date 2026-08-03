# Boundaries and Decisions

## Core decisions

1. Start with terminal agents.
2. Keep desktop integrations out of the first line.
3. Keep MCP as a later integration, not the first product surface.
4. Keep agent-facing payloads JSON-first.
5. Keep proof truth in `verdict.json` and `ledger.json`.
6. Keep checkpoints and repair packets as process records, not truth surfaces.
7. Keep v1 self-development commands as compatibility and internal surfaces.
8. Do not expand manual JSON handoff as the primary user experience.

## Current source ownership

The implemented v2 source ownership is:

```text
src/contracts/v2/
src/runtime/checkpoint/
src/runtime/agent-gate/
src/runtime/operator-handoff/
src/runtime/agent-reconciliation/dispatch.ts
src/adapters/cli-supervisor/
src/adapters/cli-supervisor/operator-handoff/
src/policy/v2-repair/
```

## Current test ownership

The implemented v2 test ownership is:

```text
test/contracts/v2-agent-protocol.test.ts
test/contracts/v2-checkpoint-contracts.test.ts
test/runtime/checkpoint/
test/runtime/agent-gate/
test/runtime/operator-handoff/
test/runtime/repair-control/operator-handoff-dispatch.test.ts
test/adapters/cli-supervisor/
test/policy/v2-repair/
```

These are current ownership paths. Only genuinely unimplemented capabilities remain planned.

## Terminal source ownership

Linux terminal integration stays inside the existing command-line Supervisor adapter:

| Current area | Ownership |
| --- | --- |
| `src/adapters/cli-supervisor/session-lifecycle/agent-session/session.ts` | narrow common Agent session transport identity, input ownership, and cleanup contract. |
| `src/adapters/cli-supervisor/session-lifecycle/agent-session/terminal.ts` | PTY creation, exact child execution, raw bytes, resize, signals, process-group inspection, and descriptor cleanup. |
| `src/adapters/cli-supervisor/session-lifecycle/agent-session/outer-terminal.ts` | TTY preflight, raw outer input, resize forwarding, listener cleanup, and restoration. |
| `src/adapters/cli-supervisor/session-lifecycle/agent-session/settlement.ts` | shared confirmed or fail-closed settlement facts. |
| `src/runtime/operator-handoff/` | deterministic preparation and confirmation records with exact packet, session, and repair-round binding. |
| `src/adapters/cli-supervisor/operator-handoff/` | active packet selection, typed handoff operations, safe public detail, status projection, and repair dispatch integration. |

Core and engine do not know about PTY, terminal state, or terminal escape sequences. Runtime does not
own PTY backends or raw terminal mode. The command-line Supervisor adapter owns those host concerns,
while proof truth and publication authority remain owned by the existing proof runtime. Owner-local
control may prepare and confirm an operator handoff from a second terminal; it does not inject bytes
into the native terminal.

## Naming decisions

Use short, stable, lowercase, kebab-case file names.

Prefer names based on ownership and durable capability:

- `agent-protocol`
- `checkpoint-store`
- `workspace-revision`
- `gate-result`
- `repair-packet`
- `cli-supervisor`

Avoid names tied to temporary implementation mechanics.

## Proof boundaries

Do not allow:

- metadata as proof evidence;
- agent output as A0 evidence;
- completion claim as proof;
- checkpoint as proof truth;
- repair packet as proof truth;
- preview output as final proof;
- ledger patching outside proof-owned runtime;
- obligation closure by adapter logic.

## Execution boundaries

Do not allow:

- arbitrary shell execution;
- unbounded file reads;
- secret reads;
- unrestricted diff capture;
- verification commands outside the task policy;
- automatic human approval;
- automatic dependency changes without policy.

## v1 compatibility

Keep existing v1 commands and examples. They should remain valid, but they should not define the main v2 user experience.

The v2 supervisor can reuse existing proof kernel, ledger builder, artifact validation, and safe local reader ideas. It should not copy the v1 manual handoff pattern.

## Documentation boundaries

Planning documents must not describe planned v2 behavior as already implemented.

Implementation documents must clearly distinguish:

- implemented behavior;
- planned behavior;
- test-only fixtures;
- proof truth;
- metadata and diagnostics.

Transport changes must synchronize the product definition, capability summary, Supervisor design,
adapter capability protocol, development sequence, source ownership, current implementation map,
user-facing support statement, and operator runbook. The operator runbook may list only implemented
commands, must describe implemented terminal behavior accurately, and must keep terminal-local
injection, remote control, and additional-platform behavior explicit alongside the implemented
owner-local handoff workflow.
