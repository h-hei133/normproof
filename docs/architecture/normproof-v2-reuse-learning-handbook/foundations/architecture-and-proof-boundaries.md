# Architecture and Proof Boundaries

## Why This Boundary Exists

NormProof supervises work performed by external agents and evaluates whether a completion claim is supported by explicit evidence. That purpose requires a stronger separation than an ordinary agent framework.

An agent can interpret a task, edit files, run tools, summarize its work, and report success or failure. Those actions are useful, but none automatically establish proof.

NormProof must separate:

```text
claim
observation
admission
evaluation
proof truth
```

This separation is the foundation for every reuse decision in this handbook.

## The Three Architectural Layers

### Host Adapter Surface

Adapters bridge NormProof to external state and execution environments.

Typical responsibilities include starting and stopping a direct child process, communicating through pipes or JSON-RPC, reading filesystem state, invoking allowlisted verification commands, converting external results into validated records, and presenting diagnostics.

Adapters do not decide proof truth. An adapter may report that Codex emitted a completed turn or that Semgrep returned no findings. It may not conclude that a blocking obligation is closed.

### Norm Engineering Runtime

The runtime coordinates domain-aware, host-neutral capabilities:

- task and norm projections;
- checkpoints and workspace observations;
- verification planning and execution;
- result reconciliation;
- gate evaluation;
- bounded repair orchestration;
- evidence admission;
- trace and replay;
- proof preview preparation.

The runtime owns validated process records and orchestration. It does not redefine the proof kernel.

### Norm-Proof Kernel

The kernel evaluates whether explicit evidence satisfies applicable obligations.

It owns evidence authority, evidence binding, closure rules, proof gaps, terminal verdict derivation, the proof obligation ledger, and the canonical meaning of `verdict.json` and `ledger.json`.

The kernel does not perform the domain task and does not operate an agent.

## Truth Surfaces

The terminal proof truth surfaces are:

- `verdict.json`
- `ledger.json`

Other artifacts can be valuable without being proof truth:

| Artifact class | Examples | Meaning |
| --- | --- | --- |
| Process records | packets, delivery records, checkpoints, verification records, reconciliation records | What the runtime attempted or observed |
| Claims | agent result, repair result, completion claim | What the agent states |
| Audit records | provenance audit, reconciliation audit | Whether internal rules and boundaries were followed |
| Advisory records | repair packet, norm proposal | What should happen next |
| Diagnostics | reports, traces, summaries | Human or machine-readable explanation |
| Proof preview | projected verdict and ledger delta | What proof evaluation would produce under controlled projected inputs |
| Proof truth | `verdict.json`, `ledger.json` | Final kernel-owned result |

A process record can later support evidence construction, but it does not become proof merely because it is durable or hashed.

## Evidence Authority

A useful conceptual scale is:

- **A0** — deterministic machine observation produced under a controlled invocation and bound to the relevant workspace state;
- **A1** — trusted task-source or externally attested evidence with explicit provenance;
- **A2/A3** — bounded supporting evidence whose trust depends on context;
- **A4** — host or agent claim evidence.

Authority is not the same as correctness. An A0 record must still be fresh, complete, bound to the correct checkpoint, produced by an allowed verifier, and interpreted by an applicable closure rule.

## Reuse Placement Rule

| External capability | Correct NormProof placement |
| --- | --- |
| Agent transport or session protocol | Adapter |
| Workflow state-machine pattern | Runtime orchestration |
| Control catalog | Norm source/import layer |
| Schema compiler | Norm build pipeline |
| Applicability expression engine | Norm applicability evaluator |
| Static analysis tool | Verifier provider |
| Findings interchange format | Verification normalization |
| Attestation or signature format | Proof export |
| Obligation closure and verdict semantics | NormProof-owned kernel |

## Boundary Tests

Every reused integration should have negative tests proving that it cannot cross the proof boundary.

Examples:

- an adapter cannot write `verdict.json`;
- a successful child-input write cannot be interpreted as agent receipt or execution;
- an agent completion message cannot close an obligation;
- a zero-exit verifier result cannot be used after the workspace revision changes;
- a SARIF file cannot be admitted without validating tool identity, invocation metadata, and checkpoint binding;
- an imported control cannot become active without successful compilation and source-lock validation;
- an attestation exporter cannot modify the verdict it exports.

## Long-Term Value

This boundary lets NormProof add new agents, domains, norm sources, and verification tools without replacing its proof semantics.

```text
many hosts
many norm sources
many verifiers
many artifact formats
        ↓
one controlled evidence model
one proof kernel
one terminal truth surface
```
