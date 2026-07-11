# Capability-to-Reuse Map

## Purpose

This map connects v2 capabilities to reusable internal knowledge and selected external projects. The organization is capability-based rather than release-based.

## Structured Repair Result Intake

### Internal reuse

- v2 repair result validator;
- canonical repair packet store;
- delivery binding and sent outcome;
- run ownership;
- checkpoint identity;
- claim-only boundaries from existing result-intake contracts.

### External learning

- Codex App Server structured turn and item lifecycle;
- ACP typed message and capability negotiation patterns.

### Boundary

The result is a process claim. It cannot prove repair success.

## Post-Repair Reconciliation

### Internal reuse

- existing claim and observation reconciliation semantics;
- checkpoint capture;
- verification store;
- gate builder;
- reconciliation audit pattern.

### External learning

- explicit normalized adapter contracts;
- state-machine transition modeling.

### Boundary

Reconciliation may produce a review-ready or repair-required state. It cannot close proof obligations.

## Bounded Repair Orchestration

### Internal reuse

- repair packet construction;
- explicit delivery;
- ownership and settlement;
- stale packet checks;
- checkpoint, verification, and gate records.

### External learning

- XState-style statecharts and actor separation.

### Boundary

The loop is finite, record-driven, and cannot infer execution from delivery.

## Completion Claim Intake

### Internal reuse

- existing completion claim validator;
- claim-only result semantics;
- final-candidate checkpoint;
- reconciliation boundaries.

### External learning

- structured agent result channels from Codex App Server and ACP.

### Boundary

A completion claim is a trigger for final observation and preview, not a verdict.

## Proof Preview

### Internal reuse

- controlled proof re-evaluation;
- existing proof evaluator;
- existing ledger builder;
- evidence admission metadata;
- preview delta.

### Boundary

Preview output is metadata, does not write final proof artifacts, and must be bound to a candidate checkpoint.

## Final Proof

### Internal reuse

- final checkpoint and freshness mechanisms;
- proof kernel;
- verdict and ledger builders;
- artifact validation;
- atomic storage patterns.

### External export reuse

- in-toto statement model for optional proof export;
- Sigstore JS for optional later signing and verification.

### Boundary

Only the NormProof proof kernel determines the final verdict.

## Agent Adapter Expansion

### Internal reuse

- existing direct-child lifecycle;
- packet projection;
- delivery records;
- normalized session settlement.

### External reuse

- Codex App Server for a rich Codex adapter;
- ACP for a broader protocol adapter.

### Boundary

Agent protocol events remain process observations or claim candidates.

## Norm Catalog Expansion

### Internal reuse

- existing norm sources and norm packs;
- source cards;
- compiled obligations;
- closure registry;
- authority model.

### External reuse

- Gemara control-catalog model;
- OSPS Baseline as the first machine-readable external catalog;
- CUE for build-time validation and composition;
- CEL-ES for runtime applicability evaluation.

### Boundary

Imported controls do not automatically become active obligations. Compilation and approved mappings are required.

## Verifier Ecosystem

### Internal reuse

- allowlisted command execution;
- verification records;
- checkpoint binding;
- output pointers;
- evidence admission;
- closure rules.

### External reuse

- Privateer catalog-to-plugin pattern;
- dependency-cruiser;
- Spectral;
- Semgrep;
- SARIF.

### Boundary

Verifier results are observations. Authority and closure remain NormProof-owned.

## Self-Development Verification

A useful capability combination is:

```text
typecheck
+ focused and full tests
+ dependency-cruiser architecture verification
+ Spectral structured-document verification
+ Semgrep code-level norm verification
```

Each produces a separate record tied to the same checkpoint. The gate and proof kernel determine how those records satisfy obligations.
