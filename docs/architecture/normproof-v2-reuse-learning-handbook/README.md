# NormProof Reuse Learning Handbook

## Purpose

This handbook collects the reusable architecture knowledge, protocols, schemas, tool patterns, and interoperability formats that are useful while developing NormProof v2 and later NormProof capabilities.

It is a **learning and reuse handbook**, not a development manual. It does not prescribe task-by-task implementation steps, release procedures, issue ordering, or coding checklists. Instead, it explains:

- what knowledge should remain stable across capability development;
- which parts of existing NormProof code should be reused rather than redesigned;
- which external projects provide reusable protocols, data models, verification engines, or artifact formats;
- where each reused element belongs in the NormProof architecture;
- which proof boundaries must remain owned by NormProof.

The organization is capability-based. Permanent architecture knowledge is separated from the current v2 implementation mapping.

## Core Reuse Principle

NormProof should reuse external projects at **bounded interfaces**, while retaining ownership of normative and proof semantics.

```text
External norm sources
        ↓
Importers and source locks
        ↓
Compiled Norm Packs
        ↓
Applicable obligations and evidence requirements
        ↓
Verifier providers and observed process records
        ↓
Evidence admission
        ↓
NormProof Proof Kernel
        ↓
verdict.json + ledger.json
```

External tools may supply control catalogs, schemas, applicability evaluation, agent communication, deterministic verification results, standardized findings, attestations, and signatures.

They must not independently decide whether an obligation is satisfied, what evidence authority is sufficient, whether an agent claim is trustworthy, whether final proof is fresh, or whether `verdict.json` and `ledger.json` may be written.

## Reuse Modes

### Direct reuse

A stable implementation, protocol, schema, or command is used behind a NormProof-owned adapter.

Examples include Codex App Server transport, Agent Client Protocol schemas, dependency-cruiser, Spectral, Semgrep, and SARIF parsing.

### Pattern reuse

An external architecture pattern is studied and re-expressed using NormProof-owned contracts.

Examples include XState-style explicit state machines, Privateer-style catalog-to-plugin generation, and Gemara-style separation of controls, assessment requirements, applicability, and mappings.

### Interchange reuse

An external format is imported or exported without becoming NormProof runtime truth.

Examples include Gemara catalogs, the OpenSSF OSPS Baseline, SARIF, in-toto attestations, and Sigstore bundles.

## Directory Index

### `foundations/`

Permanent concepts that every reuse decision must preserve.

- [Architecture and Proof Boundaries](foundations/architecture-and-proof-boundaries.md)
- [Reuse Decision Model](foundations/reuse-decision-model.md)
- [Determinism, Provenance, Versioning, and Licensing](foundations/determinism-provenance-versioning-and-licensing.md)
- [Interoperability Contract Design](foundations/interoperability-contract-design.md)
- [Source Catalog](foundations/source-catalog.md)

### `agent-supervision/`

Reusable knowledge for supervising external coding agents without trusting their claims as proof.

- [Claims, Observations, and Reconciliation](agent-supervision/claims-observations-and-reconciliation.md)
- [Durable Process Records and Freshness](agent-supervision/durable-process-records-and-freshness.md)
- [Bounded Repair Orchestration](agent-supervision/bounded-repair-orchestration.md)
- [Agent Adapter Protocols](agent-supervision/agent-adapter-protocols.md)

### `norm-engineering/`

Reusable knowledge for converting external norms into executable and auditable NormProof obligations.

- [Machine-Readable Control Catalogs](norm-engineering/machine-readable-control-catalogs.md)
- [OpenSSF OSPS Baseline Import](norm-engineering/osps-baseline-import.md)
- [CUE-Based Norm Compilation](norm-engineering/cue-based-norm-compilation.md)
- [CEL Applicability Evaluation](norm-engineering/cel-applicability-evaluation.md)
- [Catalog-to-Verifier Generation](norm-engineering/catalog-to-verifier-generation.md)

### `verification/`

Reusable knowledge for executing tools, normalizing results, and preserving the distinction between observations and proof.

- [Verifier Provider Contract](verification/verifier-provider-contract.md)
- [Architecture and Structured-Document Verification](verification/architecture-and-structured-document-verification.md)
- [Code Analysis and SARIF Normalization](verification/code-analysis-and-sarif-normalization.md)
- [Proof Export, Attestation, and Signing](verification/proof-export-attestation-and-signing.md)

### `current-v2-mapping/`

A time-bounded map connecting the permanent material to the current v2 implementation. These documents may change as v2 advances; the other directories should remain useful beyond v2.

- [Current Mapping Overview](current-v2-mapping/README.md)
- [Internal Reuse Map](current-v2-mapping/internal-reuse-map.md)
- [Capability-to-Reuse Map](current-v2-mapping/capability-to-reuse-map.md)
- [Adoption Sequence](current-v2-mapping/adoption-sequence.md)

## Suggested Reading Paths

### Agent supervision

1. Architecture and Proof Boundaries
2. Claims, Observations, and Reconciliation
3. Durable Process Records and Freshness
4. Bounded Repair Orchestration
5. Agent Adapter Protocols
6. Current Capability-to-Reuse Map

### Norm engineering

1. Reuse Decision Model
2. Machine-Readable Control Catalogs
3. OSPS Baseline Import
4. CUE-Based Norm Compilation
5. CEL Applicability Evaluation
6. Catalog-to-Verifier Generation

### Verification and final proof

1. Interoperability Contract Design
2. Verifier Provider Contract
3. Architecture and Structured-Document Verification
4. Code Analysis and SARIF Normalization
5. Proof Export, Attestation, and Signing

## Stable Architectural Statement

NormProof is a host-neutral Norm Engineering Runtime with a detachable proof kernel.

- Agents perform domain work.
- Adapters communicate with agents and external systems.
- Runtime components store validated process records and coordinate bounded workflows.
- Verifier providers produce deterministic observations.
- Norm compilation determines applicable obligations and required evidence.
- Evidence admission controls what may enter proof evaluation.
- The proof kernel alone owns verdict derivation, obligation closure, proof gaps, and the ledger.
