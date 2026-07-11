# Catalog-to-Verifier Generation

## Purpose

A machine-readable norm catalog becomes operational only when requirements are connected to observations and evidence.

Privateer demonstrates a valuable ecosystem pattern:

```text
Gemara control catalog
→ generated plugin scaffold
→ resource validation
→ standardized machine-readable result
```

NormProof can reuse this pattern while keeping its own TypeScript runtime, provider contracts, evidence authority, and proof semantics.

## Generation Targets

A NormProof generator may produce:

- verifier provider scaffold;
- supported requirement registry;
- configuration schema;
- normalization skeleton;
- fixture templates;
- evidence requirement declarations;
- repair guidance placeholders;
- capability metadata;
- unsupported requirement report.

Generation should reduce boilerplate, not generate unverifiable closure logic automatically.

## Input

The generator can consume a compiled or imported requirement containing:

- requirement ID;
- title and text;
- applicability;
- recommendation;
- group or domain;
- source mappings;
- lifecycle state.

NormProof overlays may add verifier kind, expected resource type, output format, evidence ID, authority candidate, closure mapping, and test examples.

## Output Scaffold

A generated provider scaffold may include:

```text
provider metadata
invocation builder
configuration validator
raw result parser
normalized result builder
source requirement mapping
positive fixture
negative fixture
tool failure fixture
stale result fixture
```

Generated code should be clearly marked and regenerated deterministically.

## Human Approval Boundaries

The generator should not invent:

- a closure rule;
- sufficient evidence authority;
- safe command arguments;
- path permissions;
- applicability semantics beyond the source mapping;
- whether a requirement is blocking.

Those choices require review because they define NormProof behavior.

## Requirement Coverage Registry

| Requirement | Provider | Coverage | Review |
| --- | --- | --- | --- |
| External requirement ID | Provider ID | machine, hybrid, observation-only, unsupported | Approved mapping version |

This registry helps distinguish source coverage from compliance results.

## Provider Capability Description

A provider should declare:

- provider ID and version;
- supported requirement IDs;
- supported evidence kinds;
- required tools;
- supported operating systems;
- deterministic and offline properties;
- expected configuration;
- output normalization format;
- authority ceiling;
- raw-content policy.

The authority ceiling is important. A provider may be capable of producing only a diagnostic observation, even when it supports a requirement.

## Example Generation Flow

```text
OSPS requirement: dependency list exists
        ↓
mapping approval
        ↓
generate repository-metadata provider scaffold
        ↓
implement package-manager file detection
        ↓
normalize observation
        ↓
bind to checkpoint
        ↓
closure rule evaluates evidence
```

The generator helps create the provider. It does not close the obligation.

## Tool-Agnostic Providers

Prefer capability names over tool names in the core registry.

For example, `architecture-dependency-verifier` may initially use dependency-cruiser but can later support another engine.

Tool-specific details stay in the provider implementation and provenance record.

## Learning Outcome

The catalog-to-verifier pattern creates a scalable ecosystem bridge. It allows NormProof to expand requirement coverage without embedding every external tool into the proof engine.
