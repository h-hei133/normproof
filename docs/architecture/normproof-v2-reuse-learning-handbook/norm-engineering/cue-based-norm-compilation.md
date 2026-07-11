# CUE-Based Norm Compilation

## Purpose

Norm authoring requires composition and validation. Runtime proof requires stable, narrow, deterministic inputs.

CUE is useful as a build-time authoring and compilation language because it combines schema constraints, data validation, defaults, unification and composition, JSON and YAML interoperability, and deterministic export.

```text
human-authored and imported sources
        ↓
CUE schemas and composition
        ↓
validation and conflict detection
        ↓
compiled JSON Norm Pack
        ↓
NormProof runtime
```

## Build-Time, Not Proof-Time

The proof runtime should not execute arbitrary CUE evaluation while deriving a verdict.

Instead:

1. author or import norm source data;
2. validate and compose it with CUE;
3. export a compiled JSON artifact;
4. hash and lock the artifact;
5. load only the compiled artifact at runtime.

This keeps proof evaluation deterministic and reduces runtime dependencies.

## Source Layers

A CUE-based authoring model may separate:

```text
base schema
external imported catalog
domain profile
technology tailoring
project tailoring
evidence and verifier mappings
closure mappings
```

Example composition:

```text
software-development-base
+ typescript-project
+ terminal-agent-supervision
+ project-specific architecture boundaries
= normproof-self-development pack
```

## Compiler Responsibilities

The Norm Compiler should:

- validate source schemas;
- resolve imported IDs;
- apply approved tailoring;
- reject duplicate or conflicting obligation IDs;
- validate applicability expressions;
- validate evidence IDs;
- validate authority values;
- validate verifier provider references;
- validate closure IDs;
- normalize ordering;
- produce source and output hashes;
- emit compiler diagnostics separately from runtime artifacts.

## Conflict Detection

Conflicts should be explicit.

Examples:

- one source marks an obligation blocking while another marks it advisory;
- two mappings assign incompatible authority requirements;
- an obligation references a missing verifier;
- a deprecated requirement is selected by an active profile;
- two imported requirements collapse to the same native ID;
- applicability conditions are contradictory;
- a waiver policy attempts to bypass a non-waivable requirement.

Do not resolve semantic conflicts through last-write-wins behavior.

## Compiled Pack Shape

```json
{
  "id": "software.architecture.boundary",
  "title": "Architecture boundaries remain valid",
  "severity": "blocking",
  "sourceRefs": [
    {
      "sourceId": "normproof-native",
      "requirementId": "architecture-boundary"
    }
  ],
  "applicability": {
    "language": "cel",
    "expression": "workspace.changedFiles.exists(p, p.startsWith('src/'))"
  },
  "requiredEvidence": [
    "dependency_cruiser_result"
  ],
  "requiredAuthority": "A0",
  "closureId": "dependency_rules_pass",
  "repair": {
    "kind": "architecture_boundary",
    "messageId": "repair_architecture_boundary"
  }
}
```

The exact contract remains NormProof-owned.

## Source Lock and Compiler Lock

Record:

- CUE version;
- compiler implementation version;
- schema version;
- imported source revisions;
- tailoring input digests;
- compiled output digest;
- diagnostics digest.

This supports replay and compatibility analysis.

## Testing

Compiler tests should include:

- valid composition;
- missing field;
- invalid external reference;
- duplicate ID;
- source lifecycle rejection;
- conflicting authority;
- invalid applicability expression;
- unknown verifier provider;
- unknown closure ID;
- deterministic repeated export;
- source update diff.

## Relationship to Gemara

Gemara already uses CUE schemas for control catalogs. NormProof can reuse those schemas at the import boundary while maintaining a separate NormProof schema for compiled obligations.

The compiler should transform between models rather than forcing the proof runtime to consume Gemara directly.

## Learning Outcome

CUE is the authoring and compilation tool. The compiled JSON pack is the runtime contract. The proof kernel remains independent of CUE and of the original source authoring format.
