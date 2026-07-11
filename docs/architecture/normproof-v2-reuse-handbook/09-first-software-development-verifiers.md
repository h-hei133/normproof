# First Software-Development Verifier Integrations

## 1. Selection criteria

The first verifier set should:

- directly help NormProof develop itself;
- support deterministic local execution;
- produce structured or normalizable output;
- have clear configuration files;
- work without a hosted service;
- fit the allowlisted verification model;
- cover different normalization layers.

The recommended first set is:

1. dependency-cruiser;
2. Spectral;
3. Semgrep.

They complement rather than replace TypeScript typecheck and Vitest.

## 2. dependency-cruiser

### Reuse mode

```text
external CLI + JSON result normalization
```

### Why it fits NormProof

dependency-cruiser validates JavaScript/TypeScript dependency graphs against project-defined rules. This directly supports the repository's documented dependency direction:

- contracts must not depend on runtime or adapters;
- core must not depend on runtime or adapters;
- engine must not depend on runtime or adapters;
- policy must not depend on adapters;
- adapters may call runtime but may not decide proof truth;
- utilities must remain product-semantic neutral.

### Initial rule pack

Suggested checks:

```text
no-core-to-runtime
no-core-to-adapters
no-engine-to-runtime
no-engine-to-adapters
no-policy-to-adapters
no-contracts-to-runtime
no-contracts-to-adapters
no-circular-dependencies
no-production-to-test
no-legacy-import-from-new-v2-runtime
```

### Evidence mapping

```text
verification command
config hash
dependency graph result
violated rule IDs
normalized paths
exit code
checkpoint
workspace revision
```

### First NormProof obligations

- architecture dependency direction preserved;
- no forbidden layer import introduced;
- no new dependency cycle introduced.

### Important limitation

Dependency direction does not prove semantic ownership. An adapter can still call a permitted function that writes inappropriate data. Semgrep or direct tests must cover semantic misuse.

## 3. Spectral

### Reuse mode

```text
external CLI or JS API behind a verifier provider
```

### Why it fits NormProof

NormProof contains many JSON/YAML-first contracts:

- task manifests;
- Norm Packs;
- norm sources;
- protocol fixtures;
- packet projections;
- future imported catalogs;
- SARIF mapping registries.

Spectral is designed for ruleset-driven validation of structured documents.

### Initial ruleset targets

#### Norm Pack quality

- every obligation has a stable ID;
- every blocking obligation declares required evidence;
- every external obligation has source provenance;
- closure IDs exist;
- duplicate external IDs are rejected;
- deprecated source requirements are not selected by new profiles;
- repairable gaps include a repair category.

#### Source-lock quality

- immutable revision required;
- source hash required;
- license note required;
- importer version required;
- no default-branch-only reference in a compiled pack.

#### Packet fixtures

- no unknown fields;
- no secret-carrier field names;
- fixed protocol type/version;
- proof flags remain false for claims.

### Output mapping

Spectral diagnostics map naturally to:

- rule code;
- JSON path;
- severity;
- message;
- document path.

Configuration and custom-function hashes must be stored.

### Important limitation

Spectral is a structured-document linter. It does not replace semantic TypeScript validators or proof closure rules.

## 4. Semgrep

### Reuse mode

```text
external CLI; optional SARIF output
```

### Why it fits NormProof

Semgrep can enforce code-level patterns across the TypeScript implementation and later across supported software-development projects.

### Initial NormProof-specific rules

- adapter code must not write `verdict.json` or `ledger.json`;
- process-record code must not import proof artifact writers;
- no `exec` or shell-string execution in verification paths;
- filesystem paths must pass through approved containment helpers;
- Agent result fields must not be assigned directly to evidence authority fields;
- completion claims must not close obligations;
- caught errors in security-sensitive storage paths must not be silently ignored;
- unknown delivery results must not be converted to sent/failed;
- raw child output must not enter compact JSON records.

### Result format

Prefer SARIF when stable for the selected Semgrep version; otherwise use Semgrep JSON through a provider-specific normalizer.

### Important limitation

Community Semgrep analysis does not prove the absence of all cross-file or data-flow problems. A no-findings result proves only that the configured rules found no matching pattern in the controlled scan.

## 5. Integration sequence

### Phase 1 — dependency-cruiser

It gives immediate self-development value and directly enforces documented architecture.

### Phase 2 — Spectral

Use it to validate the growing norm-source and packet ecosystem.

### Phase 3 — Semgrep

Add carefully reviewed semantic guardrails after architecture and document rules are stable.

## 6. Common provider requirements

All three providers should record:

- provider ID and version;
- tool version;
- exact argv;
- cwd;
- relevant environment projection;
- configuration paths and hashes;
- checkpoint;
- workspace revision;
- timeout;
- exit status;
- raw output pointers;
- normalized result hash;
- truncation status.

## 7. Allowlist examples

Conceptual task manifest entries:

```yaml
verification:
  commands:
    - id: architecture-dependencies
      argv:
        - npx
        - depcruise
        - src
        - --config
        - .dependency-cruiser.cjs
        - --output-type
        - json

    - id: norm-documents
      argv:
        - npx
        - spectral
        - lint
        - norm-packs/**/*.json
        - -r
        - .spectral.yaml

    - id: semantic-guardrails
      argv:
        - semgrep
        - scan
        - --config
        - rules/normproof
        - --sarif
        - --output
        - .normproof/tmp/semgrep.sarif
```

The final paths and invocation method must follow current path and temporary-file policy.

## 8. Closure examples

### Architecture obligation

```text
required evidence:
  dependency-cruiser normalized result

closure:
  invocation bound to final checkpoint
  config hash matches declared architecture rules
  execution valid
  no blocking rule violations
```

### Structured norm-document obligation

```text
required evidence:
  Spectral normalized result

closure:
  all selected source/pack documents scanned
  no error-level diagnostics
  output complete and not truncated
```

### Semantic ownership obligation

```text
required evidence:
  Semgrep normalized result

closure:
  configured NormProof ownership rules scanned
  no blocking finding
  rule configuration hash matches task declaration
```

## 9. Reuse decision

These tools should become verifiers, not product authorities.

Their output can support an obligation only after NormProof has established:

- controlled execution;
- complete output;
- correct configuration;
- correct checkpoint;
- correct workspace revision;
- applicable closure mapping.
