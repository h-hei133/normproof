# NormProof v2 Planning Package

This index defines the active v2 planning package and its current implementation boundary.

## Product decision

NormProof v2 is a terminal-first proof sidecar and agent supervisor for norm-governed development work.

It should wrap a terminal agent session, preserve the agent's normal interaction style, create proof checkpoints, collect bounded evidence, run a gate, and send structured repair packets back to the agent.

## Reading order

1. `01-product-definition.md` — what NormProof v2 is and is not.
2. `02-v2-capabilities.md` — the current capability boundary and remaining work.
3. `03-terminal-agent-supervisor.md` — how `np attach <agent-cli>` should work.
4. `04-checkpoint-gate.md` — checkpoint, gate, stale detection, and proof-boundary rules.
5. `05-json-protocol-and-artifacts.md` — agent-facing JSON and stored files.
6. `06-development-plan.md` — current implementation line and remaining boundary.
7. `07-boundaries-and-decisions.md` — rules that protect the proof kernel and project structure.

## Current implementation line

The terminal supervisor implements checkpoint, bounded verification, gate evaluation, repair
storage, explicit task and repair delivery, repair result intake, single reconciliation, bounded
repair control, manual generation-bound advancement, deterministic readiness, controlled
execution, and automatic bounded repair advancement. Controlled execution and automatic bounded
repair advancement are implemented. A shared host-neutral evidence admission capability is
implemented outside the Supervisor. The internal `/np admit` Supervisor admission command is implemented for bounded non-proof process records; proof evaluation, verdict,
ledger, final proof summary, and the public stable entry remain outside the current boundary.
