# Architecture and Structured-Document Verification

## Two Complementary Capabilities

NormProof needs deterministic verification for both source-code architecture and structured configuration or contract documents.

dependency-cruiser and Spectral provide useful reusable engines for these capabilities.

## dependency-cruiser

dependency-cruiser analyzes JavaScript and TypeScript dependency graphs and evaluates custom rules.

It is well suited for repository architecture obligations such as:

- core must not depend on runtime or adapters;
- engine must not depend on runtime or adapters;
- policy must not depend on adapters;
- contracts must remain low-level;
- adapters may call runtime but may not become proof owners;
- production code must not import test-only helpers;
- circular dependencies are prohibited;
- undeclared dependencies are prohibited.

## Architecture Rule Model

Keep architecture rules in a versioned configuration.

A normalized rule mapping should identify:

- NormProof requirement ID;
- dependency-cruiser rule ID;
- source and target patterns;
- severity;
- applicability;
- expected evidence ID;
- repair guidance.

```yaml
requirementId: software.architecture.core_is_host_neutral
providerId: architecture-dependency-verifier
toolRuleId: core-no-runtime-or-adapters
evidenceId: dependency_cruiser_result
```

## Evidence Binding

A dependency graph result should be bound to:

- exact workspace checkpoint;
- configuration digest;
- dependency-cruiser version;
- TypeScript or module-resolution settings;
- invocation argv;
- result output hash.

Architecture rules should not rely only on a developer's statement that boundaries were preserved.

## Spectral

Spectral is a JSON and YAML linter with custom rulesets and custom functions.

It is useful for validating:

- task manifests;
- Norm Pack source documents;
- source locks;
- imported catalog projections;
- packet fixtures;
- verifier provider manifests;
- OpenAPI and AsyncAPI documents;
- structured database migration manifests;
- final proof export metadata.

## Spectral Rule Layers

Separate:

1. schema validation;
2. style and consistency;
3. reference integrity;
4. NormProof semantic lint rules.

Examples:

- every imported requirement has source provenance;
- every compiled obligation has a closure ID;
- every evidence ID is unique;
- every provider reference resolves;
- every source lock has a digest and license;
- every packet fixture excludes prohibited raw fields;
- every attestation references verdict and ledger digests rather than embedding unrestricted content.

## Custom Function Boundary

Spectral custom functions can contain executable logic. Keep them deterministic, side-effect free, filesystem-independent where possible, versioned, tested with fixtures, and unable to write proof artifacts.

For more complex runtime verification, use a dedicated provider rather than hiding execution inside a lint rule.

## Combined Self-Development Use

A strong self-development verification plan can include:

```text
TypeScript typecheck
focused tests
full tests
dependency-cruiser architecture rules
Spectral structured-document rules
```

Each command remains a separate verification result. A gate or proof closure can require the appropriate combination.

## Result Normalization

Both tools should normalize into the common verifier provider result.

Important fields include:

- tool rule ID;
- NormProof requirement ID;
- relative path;
- message;
- severity;
- pass, fail, or error;
- checkpoint binding;
- configuration digest;
- output pointer.

## Learning Outcome

dependency-cruiser turns documented module ownership into executable architecture evidence. Spectral turns structured-document conventions into executable schema and semantic evidence. Both remain verifier providers rather than proof authorities.
