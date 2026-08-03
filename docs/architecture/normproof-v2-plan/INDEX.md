# NormProof v2 Planning Package

This index defines the active v2 planning package and its current implementation boundary.

## Product decision

NormProof v2 is a terminal-first proof sidecar and agent supervisor for norm-governed development work.

It should wrap a terminal agent session, preserve the agent's normal interaction style, create proof checkpoints, collect bounded evidence, run a gate, and send structured repair packets back to the agent.

## Reading order

1. `01-product-definition.md` — what NormProof v2 is and is not.
2. `02-v2-capabilities.md` — the current capability boundary and remaining work.
3. `03-terminal-agent-supervisor.md` — how the implemented
   `np attach --manifest <task-manifest> -- <agent-cli> [args...]` contract works.
4. `04-checkpoint-gate.md` — checkpoint, gate, stale detection, and proof-boundary rules.
5. `05-json-protocol-and-artifacts.md` — agent-facing JSON and stored files.
6. `06-development-plan.md` — current implementation line and remaining boundary.
7. `07-boundaries-and-decisions.md` — rules that protect the proof kernel and project structure.

## Current implementation line

The terminal supervisor implements checkpoint, bounded verification, gate evaluation, repair
storage, explicit task and repair delivery, task and repair operator handoff, repair result intake,
single reconciliation, bounded repair control, manual generation-bound advancement, deterministic
readiness, controlled execution, automatic bounded repair advancement, completion-claim intake,
Supervisor evidence admission, read-only proof preview, sealed proof publication, and bounded
publication recovery.
The stable source-level and installed `np attach` command delegate to the same lifecycle. Private
local packaging, isolated installation acceptance, and automated installed workflow dogfood are
implemented for Node.js 24 on Linux. Enforcement, registry publication, public release readiness,
additional platform support, and completed human usability acceptance remain outside the current
boundary.

Pipe transport remains the default. Explicit Linux PTY transport is implemented with raw-byte
ownership, complete Linux procfs preflight, resize, outer-terminal restoration, and controlled
process-group settlement. Terminal mode has no terminal-local Supervisor command parsing or packet
injection; owner-local control can perform explicit handoff from a second terminal without writing
PTY bytes. Proof truth and publication authority remain independent of transport.
