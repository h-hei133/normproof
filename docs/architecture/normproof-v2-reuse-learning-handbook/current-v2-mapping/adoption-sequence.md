# Adoption Sequence

## Purpose

This document explains dependency and learning order. It is not a release schedule and does not assign capability names to version numbers.

The sequence is based on architectural prerequisites.

## 1. Reuse Existing NormProof Semantics First

Before introducing external runtime dependencies, connect the internal capability chain:

```text
claim intake
→ controlled post-work observation
→ reconciliation
→ gate
→ repair or completion candidate
→ controlled proof preview
→ final proof
```

Reuse:

- existing result-intake and reconciliation semantics;
- current checkpoint, verification, gate, repair, delivery, ownership, and restoration mechanisms;
- existing controlled proof re-evaluation;
- existing proof kernel.

This establishes a complete internal authority chain.

## 2. Add Rich Agent Protocol Adapters

After the normalized agent adapter contract is stable:

1. implement a Codex App Server adapter;
2. generate and lock schema fixtures for the supported Codex version;
3. map thread, turn, and item events to normalized lifecycle observations;
4. retain the pipe adapter as a fallback;
5. add ACP when the common contract is proven across more than one agent protocol.

Protocol integrations should not change checkpoint, reconciliation, or proof semantics.

## 3. Establish the Verifier Provider Contract

Before adding many tools:

1. define provider metadata;
2. define controlled invocation;
3. define normalized result;
4. define authority ceiling;
5. define checkpoint and configuration binding;
6. define tool failure versus norm failure;
7. define compatibility fixtures.

Then add providers.

## 4. Dogfood Deterministic Verifiers

Adopt tools that directly protect NormProof development:

1. dependency-cruiser for repository dependency direction;
2. Spectral for structured NormProof documents;
3. Semgrep for code-level proof-boundary and security rules;
4. SARIF normalization for interoperable findings.

These tools should run through the same provider and verification-record model intended for other domains.

## 5. Establish Machine-Readable Norm Import

Build the source side:

1. define imported catalog contract;
2. define source-lock contract;
3. implement Gemara-compatible validation;
4. import a pinned OSPS Baseline revision;
5. preserve requirement IDs, applicability, recommendations, mappings, and attribution;
6. classify integration coverage without claiming compliance.

## 6. Establish the Norm Compiler

Introduce CUE at build time:

1. define authoring schemas;
2. compose imported and native sources;
3. validate verifier and closure references;
4. detect conflicts;
5. compile deterministic JSON;
6. lock compiler and output digests;
7. keep runtime independent of CUE.

## 7. Generalize Applicability

Introduce CEL-ES behind a NormProof-owned evaluator after the context schema and compiled-pack contract are stable.

Migrate hard-coded applicability into:

- versioned context;
- validated expressions;
- deterministic expression and context digests;
- fail-closed evaluation.

Do not mix applicability evaluation with obligation closure.

## 8. Add Catalog-to-Verifier Generation

After both catalog and provider contracts exist:

1. generate provider scaffolds from mapped requirements;
2. generate fixtures and metadata;
3. require human approval for authority, closure, and command policy;
4. maintain a requirement coverage registry.

## 9. Add Portable Proof Export

After final proof publication is stable:

1. define a compact NormProof in-toto predicate;
2. export verdict, ledger, task, pack, and workspace digests;
3. validate exported statements;
4. optionally sign and verify them through Sigstore JS;
5. keep export failures separate from proof derivation.

## Sequencing Invariant

Every later stage should depend on a stable normalized boundary from the earlier stage.

```text
agent protocol
→ AgentAdapter contract

verification tool
→ VerifierProvider contract

external catalog
→ ImportedNormCatalog contract

authoring language
→ CompiledNormPack contract

attestation and signing
→ FinalProofExport contract
```

This keeps external change at the edges and NormProof proof semantics stable at the center.
