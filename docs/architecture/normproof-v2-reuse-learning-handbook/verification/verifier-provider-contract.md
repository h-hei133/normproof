# Verifier Provider Contract

## Purpose

NormProof needs a uniform way to execute and normalize external verification tools.

A verifier provider is an adapter between:

```text
verification requirement
and
external verification implementation
```

It does not own proof closure.

## Responsibilities

A provider may validate its configuration, determine whether it supports a requirement, prepare a controlled invocation, execute through an approved executor, parse bounded output, normalize findings and status, bind the result to checkpoint and workspace revision, and emit provenance metadata.

A provider may not:

- execute arbitrary agent instructions;
- read unrestricted paths;
- admit its own output as proof;
- close an obligation;
- derive the terminal verdict;
- write `verdict.json` or `ledger.json`.

## Suggested Interface

```ts
interface VerifierProvider {
  metadata(): VerifierProviderMetadata;
  validateConfig(config: unknown): ConfigValidationResult;
  prepare(input: VerificationContext): VerificationInvocation;
  normalize(input: RawVerificationCapture): NormalizedVerificationResult;
}
```

The controlled executor, not the provider, should own actual process lifecycle when possible.

## Provider Metadata

```json
{
  "providerId": "architecture-dependency-verifier",
  "providerVersion": "1.0.0",
  "tool": {
    "name": "dependency-cruiser",
    "supportedVersions": ["..."]
  },
  "supportedRequirementIds": [
    "software.architecture.boundary"
  ],
  "supportedEvidenceKinds": [
    "dependency_graph_result"
  ],
  "deterministicOffline": true,
  "authorityCeiling": "A0",
  "rawContentPolicy": "bounded-pointers-only"
}
```

## Verification Context

The provider should receive only required context:

- run ID;
- checkpoint ID;
- workspace revision;
- repository root;
- allowlisted paths;
- requirement IDs;
- command definition;
- configuration pointer and digest;
- output limits;
- timeout;
- environment projection.

## Invocation

A controlled invocation should use argv arrays rather than shell strings.

Record:

- executable identity;
- argv;
- cwd;
- environment allowlist;
- timeout;
- output limit;
- input pointers;
- expected output format.

The provider should not accept a command invented by the agent.

## Normalized Result

A tool-neutral result may include:

- result ID;
- provider identity;
- tool identity and version;
- checkpoint and workspace binding;
- status: passed, failed, errored, unsupported;
- finding summaries;
- affected relative paths;
- rule IDs;
- output pointers and hashes;
- invocation metadata;
- truncation status;
- configuration digest;
- normalization version;
- diagnostics.

`passed` means the provider observed no configured failure under that invocation. It does not mean the task is proven.

## Authority Ceiling

Each provider should declare the maximum authority its result can reach after admission.

Factors include:

- deterministic execution;
- controlled inputs;
- reproducible configuration;
- stable output;
- checkpoint binding;
- tool suitability;
- false-positive and false-negative limits.

A provider integration can be useful even when its authority ceiling is below A0.

## Failure Separation

Distinguish:

- verifier found a violation;
- verifier tool failed;
- verifier output was invalid;
- verifier result was truncated;
- verifier did not support the target;
- verifier result became stale.

These conditions should produce different normalized statuses and gate behavior.

## Provider Registry

The runtime can use a registry keyed by provider ID.

The registry should validate unique identity, compatible provider version, supported requirement mapping, configuration schema, authority ceiling, and allowed executor policy.

## Testing Contract

Every provider should have fixtures for:

- passing result;
- violation result;
- tool error;
- invalid output;
- unsupported requirement;
- oversized output;
- stale checkpoint;
- configuration digest mismatch;
- changed tool version;
- deterministic repeated normalization.

## Learning Outcome

The provider contract allows NormProof to reuse many verification tools while preserving a single evidence and proof model.
