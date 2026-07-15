# NormProof v2 Planning Package

This package supersedes the earlier v2 planning package. It keeps the same product decision, but removes excessive detail, non-English planning text, and the long version line.

## Product decision

NormProof v2 is a terminal-first proof sidecar and agent supervisor for norm-governed development work.

It should wrap a terminal agent session, preserve the agent's normal interaction style, create proof checkpoints, collect bounded evidence, run a gate, and send structured repair packets back to the agent.

## Reading order

1. `01-product-definition.md` — what NormProof v2 is and is not.
2. `02-v2-capabilities.md` — the current capability boundary and remaining work.
3. `03-terminal-agent-supervisor.md` — how `np attach <agent-cli>` should work.
4. `04-checkpoint-gate.md` — checkpoint, gate, stale detection, and proof-boundary rules.
5. `05-json-protocol-and-artifacts.md` — agent-facing JSON and stored files.
6. `06-development-plan.md` — compact established product line and next capability.
7. `07-boundaries-and-decisions.md` — rules that protect the proof kernel and project structure.

## Replacement intent

The previous package spread one direction across many documents and a long version line. This
package keeps the stable product decision and points implementation status to
`06-development-plan.md`, the current implementation map, and the runbook. The completed line is
the terminal supervisor with checkpoint, bounded verification, gate evaluation, repair storage,
explicit task and repair delivery, repair result intake, single reconciliation, bounded repair
control, manual generation-bound advancement, and deterministic intent fulfilment and execution
readiness. Controlled execution is next; automatic advancement and final proof remain outside the
current boundary.
