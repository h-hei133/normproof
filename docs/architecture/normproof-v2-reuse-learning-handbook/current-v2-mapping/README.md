# Current v2 Mapping

## Purpose

This directory maps the permanent reuse knowledge in the handbook to the current NormProof v2 implementation.

Unlike the other directories, these documents are expected to change as capabilities are implemented. They do not define permanent architecture and should not be used as the sole source for proof semantics.

Current executable truth remains in contracts, source code, tests, the current implementation system map, and the active v2 capability plan.

## Current Boundary Summary

The current supervisor already supports:

- direct child attachment;
- explicit task delivery;
- explicit repair delivery;
- checkpoints;
- allowlisted verification;
- gate construction;
- repair packet construction;
- durable ownership and restoration;
- bounded child-input delivery outcomes;
- settlement and quarantine behavior;
- structured repair result intake from a sent repair delivery;
- one controlled post-repair reconciliation pass;
- bounded repair-control state and restoration;
- manual generation-bound Supervisor advancement;
- deterministic read-only intent fulfilment and execution readiness;
- controlled intent execution and automatic bounded repair orchestration;
- completion claim intake;
- terminal proof preview;
- final checkpoint and sealed proof publication and recovery;
- stable source-level and installed attach;
- private local package installation and automated installed workflow dogfood.

The remaining product boundaries include enforcement outside the current Supervisor controls,
registry publication, public release readiness, support beyond Node.js 24 on Linux, completed
hands-on acceptance with a real interactive agent, full PTY behavior, and ownership of detached
workspace-mutating descendants.

The current process records remain non-proof records. `verdict.json` and `ledger.json` remain proof-kernel-owned truth artifacts.

## Files

- [Internal Reuse Map](internal-reuse-map.md) identifies existing NormProof components that should be reused.
- [Capability-to-Reuse Map](capability-to-reuse-map.md) maps current and future v2 capabilities to handbook topics and external reusable surfaces.
- [Adoption Sequence](adoption-sequence.md) explains sequencing constraints without turning the handbook into a release plan.

## Reading Rule

Use this directory to answer:

> Where does the reusable knowledge connect to the current implementation?

Use the permanent directories to answer:

> What architectural knowledge should remain valid as NormProof evolves?
