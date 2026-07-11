# Research Sources

This file lists the primary upstream and internal materials studied for the handbook. Implementations must pin immutable releases or commits before integration.

## NormProof internal sources

- Repository: `h-hei133/normproof`
- v2 development plan: `docs/architecture/normproof-v2-plan/06-development-plan.md`
- current system map: `docs/architecture/current-implementation-system-map.md`
- architecture: `docs/architecture/NER_ARCHITECTURE.md`
- structure baseline: `STRUCTURE.md`
- v2 agent protocol validators: `src/contracts/v2/agent-protocol/validators.ts`
- compatibility result-intake contracts:
  `src/contracts/proof/project-development-feedback/agent-result-intake-contracts/`
- compatibility reconciliation adapter:
  `src/adapters/project-development-feedback/agent-result-reconciliation/`
- controlled proof re-evaluation tests:
  `test/runtime/project-development-feedback-controlled-proof-reevaluation.test.ts`
- current software source pack:
  `norm-sources/software-development-v0/source-pack.json`

## OpenAI Codex

- Repository: https://github.com/openai/codex
- App Server documentation:
  `codex-rs/app-server/README.md`
- Integration mode: local process protocol over stdio JSONL/JSON-RPC
- Reuse target: generated schemas, transport, lifecycle events, structured request/response
- Pin the installed Codex version and generated schema artifacts.

## XState

- Repository: https://github.com/statelyai/xstate
- Integration mode: design-pattern reuse for statechart modeling and tests
- Reuse target: states, events, guards, effects, terminal states, actor boundaries
- v2 does not require XState to own proof or gate semantics.

## Gemara

- Repository: https://github.com/gemaraproj/gemara
- Control catalog guide:
  `docs/tutorials/controls/control-catalog-guide.md`
- Reuse the published control-catalog and mapping schema artifacts through a pinned importer.
- Integration mode: machine-readable norm-source format and importer reference

## OpenSSF OSPS Baseline

- Repository: https://github.com/ossf/security-baseline
- Primary content: `baseline/*.yaml`
- Integration mode: external software-project norm source
- Reuse target: stable requirement IDs, control families, applicability, recommendations, mappings

## Privateer

- Framework: https://github.com/privateerproj/privateer
- SDK: https://github.com/privateerproj/privateer-sdk
- Integration mode: design-pattern reuse
- Reuse target: plugin descriptors, catalog-to-plugin scaffolding, normalized validation output
- NormProof should implement a TypeScript-native provider boundary rather than embed the Go runtime.

## SARIF

- SDK and schema reference: https://github.com/microsoft/sarif-sdk
- Standard: SARIF 2.1.0
- Integration mode: result-format reuse
- Reuse target: rules, findings, levels, locations, tool metadata
- NormProof adds run, checkpoint, workspace, invocation, configuration, and hash binding.

## dependency-cruiser

- Repository: https://github.com/sverweij/dependency-cruiser
- Integration mode: external CLI verifier
- Reuse target: TypeScript/JavaScript dependency graph rules and JSON output

## Spectral

- Repository: https://github.com/stoplightio/spectral
- Integration mode: external CLI or adapter-owned JavaScript API
- Reuse target: JSON/YAML rulesets and diagnostics

## Semgrep

- Repository: https://github.com/semgrep/semgrep
- Integration mode: external CLI verifier
- Reuse target: code-pattern rules and JSON/SARIF results
- Community analysis limitations must be reflected in closure semantics.

## Source governance

For every implementation snapshot, record:

- repository;
- immutable revision or release;
- source path;
- retrieval date;
- file hash;
- license review;
- integration mode;
- generated schema/config hash;
- internal adapter/provider version.
