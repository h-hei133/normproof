# Interoperability Contract Design

## Purpose

NormProof will interact with coding agents, norm catalogs, schema compilers, applicability evaluators, static analyzers, CI systems, and attestation systems.

Each interaction should terminate at a NormProof-owned normalized contract. External objects should not flow unbounded through the runtime.

## Contract Layers

### External contract

The upstream protocol or model, such as Codex App Server JSON-RPC, ACP messages, Gemara catalogs, SARIF logs, or in-toto statements.

### Adapter input contract

The bounded subset NormProof accepts.

### Normalized NormProof contract

A tool-neutral representation such as `AgentLifecycleObservation`, `ImportedNormCatalog`, `NormalizedVerificationResult`, or `ProofExportStatement`.

### Proof-facing projection

A controlled projection that may be considered for evidence admission. It excludes raw tool-specific state and cannot bypass closure rules.

## Unknown Fields and Extensibility

External protocols evolve. NormProof should distinguish:

- unknown optional fields that are safe to ignore;
- unknown enum values that alter meaning and must fail;
- unsupported message types that can be recorded diagnostically;
- unsupported schema versions that must be rejected.

The normalized contract should remain strict even when the external protocol is extensible.

## Identity and Correlation

Every cross-boundary object should carry enough identity to prevent accidental mixing:

- run ID;
- task or packet ID;
- delivery ID;
- agent session, thread, or turn ID;
- checkpoint ID;
- workspace revision;
- verification command ID;
- verifier result ID;
- norm source and requirement ID;
- reconciliation ID;
- proof preview ID.

Correlation must be validated, not assumed from directory placement.

## Raw Content Boundaries

Raw agent output, command output, source files, diffs, and secrets are high-risk payloads.

Preferred contracts use bounded text projections, hashes, byte sizes, relative controlled paths, typed summaries, selected identifiers, and explicit truncation flags.

A normalized result should not automatically carry raw content merely because the upstream format supports it.

## Adapter Error Model

Use structured error classes:

```text
invalid_input
unsupported_version
launch_failed
transport_failed
timeout
output_limit_exceeded
malformed_output
binding_mismatch
stale_result
ambiguous_outcome
storage_failed
```

A tool failure and a norm violation are different conditions.

## Capability Negotiation

Agent capabilities may include structured turn completion, streamed events, interruption, resume, file-edit reporting, command reporting, and schema generation.

Verifier capabilities may include supported languages, requirement IDs, output formats, location precision, deterministic offline execution, and configuration validation.

NormProof should select behavior from negotiated capabilities rather than assuming all integrations are identical.

## Compatibility Fixtures

Maintain fixtures for minimal valid input, maximal supported input, unknown optional fields, unsupported versions, malformed identity, oversized payload, stale binding, ambiguous transport outcome, and normalized output snapshots.

## Contract Ownership Rule

The module that owns the external side should own parsing and normalization.

- agent adapters parse Codex or ACP;
- norm importers parse Gemara or OSPS;
- verifier providers parse tool output or SARIF;
- proof export adapters generate in-toto or Sigstore structures.

The proof kernel should see only NormProof-owned contracts.

## Interoperability Without Authority Transfer

- ACP standardizes communication, not completion proof.
- Gemara standardizes controls, not obligation closure.
- SARIF standardizes findings, not evidence admission.
- in-toto standardizes verifiable statements, not verdict derivation.
- Sigstore verifies signature integrity and identity, not task completion.
