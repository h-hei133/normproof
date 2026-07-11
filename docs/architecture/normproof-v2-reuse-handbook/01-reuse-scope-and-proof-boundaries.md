# Reuse Scope and Proof Boundaries

## 1. Why reuse is valuable for NormProof

NormProof should avoid rebuilding mature infrastructure when an existing implementation already provides a stable, reviewable solution. Reuse can reduce:

- implementation volume;
- Codex token consumption;
- debugging surface;
- cross-platform edge cases;
- protocol ambiguity;
- maintenance of common tooling;
- duplicated normative source research.

However, NormProof is not a conventional orchestration tool. Its value depends on a narrow authority model. A reused component that silently becomes a second truth source can save code while destroying the product.

The decision is therefore not:

> Does this project provide a useful feature?

The decision is:

> Can this feature be placed behind a NormProof-owned boundary without allowing it to decide proof truth?

## 2. The ownership test

Every candidate must be assigned to an existing NormProof ownership layer.

| Capability | Correct owner |
| --- | --- |
| Wire protocol and DTO validation | `src/contracts` |
| Evidence authority and proof gaps | `src/core` |
| Obligation evaluation and gate semantics | `src/engine` |
| Validated process-record orchestration | `src/runtime` |
| Filesystem, process, terminal, and host integration | `src/adapters` |
| Enforcement and repair/resume policy | `src/policy` |
| External norm material | `norm-sources` |
| Compiled domain obligations | `norm-packs` |

A reused component must not create a new top-level owner unless the existing architecture cannot express the responsibility.

Examples:

- Codex App Server belongs behind an agent adapter.
- SARIF parsing belongs behind a verifier adapter.
- Gemara import belongs in norm-source tooling.
- dependency-cruiser execution belongs behind verification runtime plus an adapter.
- an external scanner must not write `ledger.json`.
- an agent transport must not close obligations.

## 3. The trust test

Every external input must receive an explicit trust classification.

### Agent-originated input

Examples:

- repair result;
- completion claim;
- reported changed files;
- reported command result;
- turn completion;
- agent summary.

Classification:

```text
claim-only or process-record-only
```

Required response:

- strict shape validation;
- canonical binding to the packet that caused the work;
- independent workspace observation;
- independent verification where required;
- no direct proof admission.

### Tool-originated input

Examples:

- dependency-cruiser report;
- Semgrep findings;
- Spectral diagnostics;
- SARIF log;
- Git status output;
- test-run output.

Classification:

```text
candidate evidence or verification observation
```

Required response:

- tool identity and version;
- exact invocation;
- configuration digest;
- checkpoint and workspace revision;
- bounded output;
- pointer integrity;
- result normalization;
- verifier-specific closure rule.

A tool result is stronger than an agent claim only when NormProof controlled or independently validated the execution.

### Norm-source input

Examples:

- Gemara catalog;
- OSPS Baseline control;
- project-specific norm source.

Classification:

```text
normative source material
```

Required response:

- source repository and revision;
- stable external requirement ID;
- source hash;
- license metadata;
- import transformation version;
- explicit tailoring;
- no automatic obligation closure.

Normative authority and evidentiary authority are different. A respected standard can define what should be required, but it cannot prove that the current workspace satisfies the requirement.

## 4. The freshness test

Reuse must preserve NormProof's checkpoint and workspace-revision model.

Any observation used in reconciliation, gate evaluation, preview, or final proof must be bound to:

- `runId`;
- checkpoint ID;
- workspace revision;
- relevant packet or claim;
- verifier invocation;
- capture time;
- pointer hash.

A result becomes stale when the workspace changes after the result was captured unless the applicable rule explicitly proves that the change is irrelevant.

External projects often expose useful events, but their event timestamp is not enough. For example:

```text
Codex reports that a file was changed
```

does not replace:

```text
NormProof captures the actual changed-file set
and binds it to a workspace revision.
```

## 5. The canonical-binding test

Every reusable protocol must distinguish canonical data from presentation.

NormProof already treats canonical JSON packets as packet truth and child-facing text as a deterministic projection. The same rule should apply to future integrations.

For Codex:

```text
canonical NormProof task/repair packet
        ↓ deterministic adapter mapping
Codex turn input
```

For a verifier:

```text
canonical verification declaration
        ↓ deterministic invocation builder
argv + cwd + config + environment projection
```

For a norm source:

```text
pinned external catalog
        ↓ deterministic importer
NormProof imported catalog
        ↓ explicit tailoring/compiler
compiled Norm Pack
```

Hashes should be computed over the canonical representation, not terminal formatting or human-readable summaries.

## 6. The fail-closed test

A reused component must have defined behavior for:

- malformed input;
- unsupported version;
- partial output;
- missing files;
- excessive output;
- timeout;
- process termination;
- unknown settlement;
- stale workspace;
- configuration mismatch;
- source revision mismatch;
- duplicate IDs;
- nondeterministic normalization.

The default result must be one of:

```text
blocked
failed
needs_observation
not_proven
```

It must never silently become success.

## 7. The replacement test

NormProof must remain structurally valid if a provider is removed.

Examples:

- removing the Codex adapter must not affect the proof kernel;
- removing the SARIF adapter must not change obligation semantics;
- replacing Semgrep with another scanner must not change the evidence contract;
- replacing OSPS with another catalog must not change proof ownership.

This implies small interfaces and normalized outputs.

## 8. Source and license pinning

Every external reuse entry should record:

```yaml
source:
  repository: owner/repository
  revision: immutable-commit-or-release
  path: optional/source/path
  retrievedAt: ISO-8601
  license: SPDX-expression-or-reviewed-note
  contentHash: sha256
integration:
  mode: protocol | cli | format | design-pattern
  adapterVersion: internal-version
```

The repository default branch should be used for exploration only. Implementation fixtures and generated schemas should be pinned to a release or immutable commit.

When the reuse mode is external CLI invocation, NormProof should normally avoid copying upstream source into the repository.

## 9. Review questions

Before accepting a reused component, answer:

1. Which NormProof layer owns the integration?
2. Is the input a claim, observation, candidate evidence, or normative source?
3. What canonical object is being bound?
4. How is freshness established?
5. What exact failures cause fail-closed behavior?
6. Can the component write or influence proof truth directly?
7. Can it be replaced without modifying the proof kernel?
8. Is the upstream revision pinned?
9. Are output limits and timeouts bounded?
10. Are tests written for negative and stale cases?

A candidate should not be integrated until these answers are explicit.
