# NormProof v2 Planning Package

This package supersedes the earlier v2 planning package. It keeps the same product decision, but removes excessive detail, non-English planning text, and the long version line.

## Product decision

NormProof v2 is a terminal-first proof sidecar and agent supervisor for norm-governed development work.

It should wrap a terminal agent session, preserve the agent's normal interaction style, create proof checkpoints, collect bounded evidence, run a gate, and send structured repair packets back to the agent.

## Reading order

1. `01-product-definition.md` — what NormProof v2 is and is not.
2. `02-v2-capabilities.md` — what the completed v2 line must do.
3. `03-terminal-agent-supervisor.md` — how `np attach <agent-cli>` should work.
4. `04-checkpoint-gate.md` — checkpoint, gate, stale detection, and final proof rules.
5. `05-json-protocol-and-artifacts.md` — agent-facing JSON and stored files.
6. `06-development-plan.md` — compact implementation stages and completion bar.
7. `07-boundaries-and-decisions.md` — rules that protect the proof kernel and project structure.

## Replacement intent

The previous package spread one direction across many documents and a long `v1.0` to `v1.100` line. This package uses a shorter line:

- v2.0 replaces and locks the planning package.
- v2.1 defines contracts and storage shapes.
- v2.2 introduces the terminal supervisor shell.
- v2.3 adds checkpoint and workspace evidence capture.
- v2.4 adds verification capture and gate result.
- v2.5 adds repair packet flow.
- v2.6 runs the first real multi-turn self-development session.
- v2.7 hardens the internal release.

The product enters v2 when the terminal supervisor can run a real self-development task through checkpoint, gate, repair, and final proof. It does not need a hundred numbered steps before it counts as v2.
