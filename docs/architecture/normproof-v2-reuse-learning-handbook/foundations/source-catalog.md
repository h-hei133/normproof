# Source Catalog

This file lists the primary upstream projects studied by the handbook. The links are intended for learning, compatibility research, and importer or adapter design.

## NormProof Internal Sources

- Repository: `https://github.com/h-hei133/normproof`
- Long-term architecture: `docs/architecture/NER_ARCHITECTURE.md`
- Current ownership map: `docs/architecture/current-implementation-system-map.md`
- Structure and dependency rules: `STRUCTURE.md`
- v2 capability plan: `docs/architecture/normproof-v2-plan/06-development-plan.md`
- v2 agent protocol validators: `src/contracts/v2/agent-protocol/validators.ts`
- Existing result-intake contracts: `src/contracts/proof/project-development-feedback/agent-result-intake-contracts/`
- Existing reconciliation adapter: `src/adapters/project-development-feedback/agent-result-reconciliation/`
- Existing controlled proof re-evaluation runtime: `src/runtime/project-development-feedback/controlled-proof-reevaluation/`
- Existing software norm source pack: `norm-sources/software-development-v0/source-pack.json`

## Agent Communication and Orchestration

### OpenAI Codex

- Repository: `https://github.com/openai/codex`
- App Server documentation: `codex-rs/app-server/README.md`
- Reusable surface: version-matched JSON-RPC/JSONL protocol, generated TypeScript and JSON Schema, thread/turn/item lifecycle events.

### Agent Client Protocol

- Repository: `https://github.com/agentclientprotocol/agent-client-protocol`
- Reusable surface: negotiated agent/client protocol, versioned JSON Schema, official TypeScript SDK.

### XState

- Repository: `https://github.com/statelyai/xstate`
- Reusable surface: explicit state-machine, statechart, and actor-model patterns for bounded orchestration.

## Norm Engineering

### Gemara

- Repository: `https://github.com/gemaraproj/gemara`
- Reusable surface: machine-readable control catalogs, assessment requirements, applicability groups, mappings, lifecycle state, and CUE schemas.

### OpenSSF OSPS Baseline

- Repository: `https://github.com/ossf/security-baseline`
- Reusable surface: Gemara-based machine-readable software project security controls organized by maturity and control family.

### CUE

- Repository: `https://github.com/cue-lang/cue`
- Reusable surface: schema validation, configuration composition, constrained authoring, and deterministic export.

### CEL-ES

- Repository: `https://github.com/bufbuild/cel-es`
- Reusable surface: embedded Common Expression Language evaluator for controlled applicability expressions.

### Privateer

- Runtime repository: `https://github.com/privateerproj/privateer`
- SDK repository: `https://github.com/privateerproj/privateer-sdk`
- Reusable surface: catalog-to-plugin generation pattern, provider boundaries, and standardized machine-readable validation results.

## Verification

### dependency-cruiser

- Repository: `https://github.com/sverweij/dependency-cruiser`
- Reusable surface: JavaScript and TypeScript dependency graph rules and architecture-boundary verification.

### Spectral

- Repository: `https://github.com/stoplightio/spectral`
- Reusable surface: JSON and YAML linting with custom rulesets and functions.

### Semgrep

- Repository: `https://github.com/semgrep/semgrep`
- Reusable surface: multi-language structural code rules and machine-readable findings.

### SARIF

- SDK and schema repository: `https://github.com/microsoft/sarif-sdk`
- Reusable surface: Static Analysis Results Interchange Format, especially the SARIF 2.1.0 JSON Schema.

## Proof Export

### in-toto Attestation Framework

- Repository: `https://github.com/in-toto/attestation`
- Reusable surface: verifiable statements, subjects, predicates, and software production attestations.

### Sigstore JS

- Repository: `https://github.com/sigstore/sigstore-js`
- Reusable surface: JavaScript and TypeScript signing, verification, and bundle utilities.

## Source Use Rule

Always consult the exact upstream revision, release, schema, and license used by an integration. This catalog is an index, not a version lock.
