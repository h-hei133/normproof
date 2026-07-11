# Reuse Decision Model

## Purpose

Open-source reuse is valuable only when the reused element has a clear owner, contract, and failure boundary.

The correct question is:

> Which capability should be reused, through which interface, under whose authority, and with what compatibility controls?

## Five Questions for Every Candidate

### 1. What is the reusable unit?

A project may contain a protocol, JSON Schema, command-line tool, library, data catalog, compiler, runtime framework, or architectural pattern.

NormProof should adopt the smallest unit that solves the capability need.

Examples:

- use Codex App Server as an adapter protocol rather than adopting Codex lifecycle state as proof truth;
- import OSPS control data rather than copying prose into hard-coded obligations;
- consume SARIF rather than adopting a language-specific SDK that does not fit the TypeScript runtime;
- learn explicit state-machine modeling from XState before deciding whether the runtime library is necessary.

### 2. What kind of reuse is intended?

#### Direct implementation reuse

Use the external implementation behind a NormProof adapter when the interface is versioned, execution can be bounded, failures can be represented without guessing, and the project does not require proof authority.

#### Pattern reuse

Re-express the design using NormProof-owned contracts when the external runtime is larger than the required capability or NormProof needs different persistence and authority semantics.

#### Data or format reuse

Import or export a standard format when source provenance, versions, licenses, identifiers, and transformations can be retained.

### 3. Where does failure occur?

Typical classes include protocol incompatibility, invalid external data, unsupported schema version, tool launch failure, timeout, output truncation, malformed result, stale result, source hash mismatch, unsupported requirement mapping, and ambiguous outcome.

Unknown or ambiguous outcomes must remain unknown. They must not be rewritten as success or ordinary failure.

### 4. What is the compatibility strategy?

A stable integration should define:

- protocol or schema version;
- exact tool identity;
- supported version range;
- generated schema or fixture snapshots;
- compatibility tests;
- deprecation behavior;
- failure behavior for unknown fields;
- source revision or release digest.

Compatibility should be tested with committed fixtures, not inferred from a package name.

### 5. How does the integration prove its boundary?

The integration must demonstrate that it cannot execute unapproved domain work, read unrestricted evidence, mutate proof inputs outside the controlled path, close obligations, write proof artifacts, or reinterpret an agent claim as an observation.

## Reuse Decision Record

```yaml
capabilityId: agent_transport_codex
reuseMode: direct
sourceProject: openai/codex
reusedSurface: codex app-server JSON-RPC protocol
normproofOwner: adapter
supportedVersions:
  strategy: generated-schema-fixture
inputs:
  - task projection
  - controlled settings
outputs:
  - process notifications
  - agent claim candidates
proofAuthority: none
failureMode: fail-closed
license: Apache-2.0
```

This is an architectural reuse record, not a release plan.

## Selection Criteria

Prefer reusable elements that are machine-readable, deterministic or explicitly nondeterministic, versioned, actively maintained, documented by primary sources, license-compatible, testable behind a narrow boundary, capable of bounded output, and independent of NormProof proof semantics.

## Encapsulation Rule

Third-party APIs should not spread across the repository.

```text
external project
      ↓
one adapter or provider
      ↓
NormProof-owned normalized contract
      ↓
runtime or compiler
```

For example:

```text
Semgrep JSON or SARIF
      ↓
SemgrepVerifierProvider
      ↓
NormalizedVerificationResult
      ↓
evidence admission
```

Core and engine modules should not import a tool-specific package merely to inspect raw output.

## Replacement Test

A good integration should be replaceable.

Ask:

- Can another agent transport implement the same adapter contract?
- Can another applicability evaluator implement the same expression interface?
- Can another static analyzer produce the same normalized result?
- Can an imported catalog be recompiled without changing closure code?
- Can attestation export be disabled without changing `verdict.json`?

If replacement requires changing proof semantics, the integration boundary is too deep.

## Reuse Maturity Levels

1. Study fixture
2. Isolated adapter
3. Compatibility-locked integration
4. Provider ecosystem surface
5. Stable import or export interoperability

This staged model lets NormProof learn from projects early without prematurely making them architectural dependencies.
