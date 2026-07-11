# NormProof v2 Reuse Study Handbook

## Purpose

This handbook documents the open-source components, protocol surfaces, data models, and internal compatibility capabilities that are worth reusing or studying while completing NormProof v2.

It is **not** a product development manual, release plan, task checklist, or replacement for the authoritative implementation documents in the NormProof repository. The authoritative sources remain:

- current code and tests;
- `docs/architecture/current-implementation-system-map.md`;
- `docs/architecture/normproof-v2-plan/`;
- `docs/runbooks/internal-supervisor.md`;
- `STRUCTURE.md`;
- `docs/architecture/NER_ARCHITECTURE.md`.

The handbook answers a narrower question:

> Which existing implementations and standards can reduce duplicated work while preserving NormProof's proof ownership, fail-closed behavior, and host-neutral architecture?

The research scope is intentionally limited to reuse that is relevant during the v2 line. Technologies that are not expected to contribute to v2 are omitted.

## Current v2 context

The current capability line is:

| Version | Capability |
| --- | --- |
| v2.8–v2.8.3 | Controlled packet delivery and settlement closeout |
| v2.9 | Repair result intake and one reconciliation pass |
| v2.10 | Bounded repair loop |
| v2.11 | Completion claim and proof preview |
| v2.12 | Final checkpoint and final proof |

The current supervisor can deliver task and repair packets, capture checkpoints, run allowlisted verification commands, build gates, and store repair packets. It cannot yet accept repair results, reconcile claims with new observations, run a bounded repair loop, accept completion claims, preview proof as a terminal result, or publish final proof artifacts.

## Non-negotiable boundary

All reuse described in this handbook must preserve the following rule:

```text
Agent statement, adapter event, scanner output, delivery record,
checkpoint, reconciliation, preview, and report
    are not proof truth.

Only the NormProof proof kernel may derive terminal proof truth
and publish verdict.json and ledger.json.
```

External projects may provide:

- transport;
- process lifecycle events;
- normative source catalogs;
- verifier execution;
- structured findings;
- state-machine modeling patterns;
- reusable schemas and interchange formats.

They may not become the owner of:

- evidence authority;
- obligation closure;
- terminal verdict derivation;
- proof ledger derivation;
- final proof publication.

## Reuse modes

This handbook uses three reuse modes.

### Direct integration

NormProof invokes or communicates with the external project through a stable interface.

Examples:

- Codex App Server over JSONL/JSON-RPC;
- dependency-cruiser as an allowlisted verifier;
- Semgrep as an allowlisted verifier.

### Format reuse

NormProof consumes or produces an established machine-readable format without embedding the upstream runtime.

Examples:

- Gemara control catalogs;
- OpenSSF OSPS Baseline YAML;
- SARIF results.

### Design-pattern reuse

NormProof reuses a mature architecture or modeling approach while keeping its own implementation and contracts.

Examples:

- the older NormProof project-development reconciliation semantics;
- XState-style explicit state machines;
- Privateer's catalog-to-plugin and normalized-result pattern.

## Document index

### [01 — Reuse Scope and Proof Boundaries](01-reuse-scope-and-proof-boundaries.md)

Defines the architectural tests every reused component must pass. Read this first. It explains ownership, trust levels, freshness, deterministic binding, source pinning, and why process records must remain separate from proof truth.

### [02 — Internal Semantic Reuse for Repair Intake and Reconciliation](02-internal-reuse-repair-intake-and-reconciliation.md)

Explains how v2.9 should reuse the repository's existing project-development result-intake and post-work reconciliation semantics without reviving the older workflow as a second architecture.

### [03 — Codex App Server Adapter Study](03-codex-app-server-adapter-study.md)

Describes the part of `openai/codex` that is relevant to NormProof: a Codex-specific transport adapter, structured lifecycle events, schema generation, controlled task/repair delivery, and completion-claim intake. It explicitly excludes reuse of the Codex agent loop as NormProof core logic.

### [04 — Bounded Repair Loop State-Machine Study](04-bounded-repair-loop-state-machine-study.md)

Uses XState's state-machine vocabulary as a design reference for v2.10. It defines transitions, stop conditions, progress fingerprints, durable recovery, and test obligations without requiring XState to own proof semantics.

### [05 — Internal Semantic Reuse for Completion Claims and Proof Preview](05-internal-reuse-completion-claim-and-proof-preview.md)

Explains how v2.11 should reuse the existing controlled proof re-evaluation capability to produce a non-terminal preview while preserving immutable baseline inputs and preventing preview artifacts from becoming final proof.

### [06 — Gemara and OSPS Baseline as Norm Sources](06-gemara-and-osps-norm-source-study.md)

Studies Gemara and the OpenSSF OSPS Baseline as the first serious machine-readable external norm source for software-development norms. It maps controls and assessment requirements into NormProof obligations while identifying the proof-specific fields NormProof must add.

### [07 — Privateer Verifier Provider Pattern](07-privateer-verifier-provider-pattern.md)

Studies Privateer's plugin architecture and catalog-to-plugin generation workflow. It derives a TypeScript-native `VerifierProvider` boundary suitable for NormProof without embedding Privateer's Go runtime.

### [08 — SARIF Verification Result Interchange](08-sarif-verification-result-interchange.md)

Defines how NormProof can normalize findings from static-analysis tools through SARIF while retaining checkpoint, invocation, configuration, hash, and authority validation in NormProof.

### [09 — First Software-Development Verifier Integrations](09-first-software-development-verifiers.md)

Covers dependency-cruiser, Spectral, and Semgrep as the first practical verifier providers for NormProof self-development and software-development norm packs.

### [10 — v2 Reuse Adoption Sequence](10-v2-reuse-adoption-sequence.md)

Provides a compact learning and adoption sequence. It identifies what should be reused in each v2 stage and which experiments can proceed in parallel without changing the critical supervisor/proof path.

## Recommended reading order

For v2.9 work:

```text
01 → 02 → current v2 protocol/tests
```

For Codex support:

```text
01 → 03 → Codex App Server generated schema
```

For v2.10:

```text
01 → 04
```

For v2.11 and v2.12:

```text
01 → 05 → existing proof evaluator and ledger tests
```

For software norm expansion:

```text
01 → 06 → 07 → 08 → 09
```

## Research snapshot

This handbook was prepared from the NormProof repository state and project discussion available on 2026-07-11. External interfaces must be pinned and revalidated before implementation because protocol and schema repositories may evolve.
