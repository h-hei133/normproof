# Goal: Current Technical Solution Documentation Refresh

NormProof needs a current technical solution documentation refresh across the project architecture layers.

This is a documentation and verification task.

This is not a feature version.

Do not assign a new project version number.

Do not change product behavior.

Do not change proof runtime behavior.

Do not change contracts, validators, runtime code, adapters, fixtures, or benchmark logic unless a focused documentation test needs a minimal assertion update.

1. Purpose

Refresh the current technical solution documents after the v0.72 through v0.76 metadata-chain work.

The updated documentation should explain the current layered technical plan as it exists now.

It should separate current implementation, metadata-only planning surfaces, test harnesses, source packs, and explicitly not implemented capabilities.

It should mark old planning material as historical when it has already been fulfilled.

It should not treat old planning material as current target behavior.

2. Required Document Scope

Inspect and update the current documentation set as needed:

- README.md
- STRUCTURE.md
- GOAL.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture existing direction and planning documents
- src/contracts public exports
- project-development feedback contracts
- runtime and adapter boundary files
- norm-packs
- norm-sources
- focused contract tests

Main durable document to update:

- docs/architecture/current-implementation-system-map.md

Capability status document to update:

- docs/architecture/project-development-feedback-capability-map.md

Structure document to update only if ownership or layer boundaries are stale:

- STRUCTURE.md

README update only if public status is stale.

Old direction documents should not be rewritten into current target docs unless they need a short historical note.

3. Required Current Coverage

The refreshed technical solution documentation must cover:

- project identity
- proof truth surfaces
- sidecar proof kernel
- RunInputs boundary
- sidecar input and output boundary
- task manifest workflow
- command line and file-run workflow
- capture and verification adapters
- sidecar file command path
- context bundle implementation
- review norm packs
- claim and citation metadata contracts
- generic claim binding behavior
- norm review and advisory artifacts
- enforcement, repair, and open obligations
- context cost telemetry
- artifact validation metadata
- project-development feedback profile
- feedback packet builder
- exchange harness
- loop harness
- adapter boundary contracts
- evidence handoff contracts
- adapter shell harness
- self-development dogfood scenario
- source-backed dogfood scenario v2
- active integration decision and design chain
- host adapter invocation contract
- host resume protocol contract
- host resume response consistency audit
- host observation intake contract
- host observation intake consistency audit
- workspace observation design contract
- workspace observation dry-run audit
- evidence adapter bridge plan contract
- evidence adapter bridge plan builder
- evidence adapter bridge plan audit
- bridge pointer descriptor audit
- controlled scaffold metadata verifier
- controlled scaffold chain
- context budget and compact delta policy
- norm source contracts
- data-analysis source pack
- software-development source pack
- project-development profile source alignment
- alignment link audit
- capability map status
- tests and benchmark guards
- current project progress
- safe next-use rules

4. Required Layer Separation

Clearly distinguish these layers:

- proof-runtime
- contract-level
- metadata-only
- test-harness
- source-pack
- proposal-only
- documentation-lock
- not-implemented

The documentation must make these boundaries clear:

- verdict.json and ledger.json are proof truth surfaces
- report.md is human projection
- run-trace.jsonl is diagnostics
- context-bundle.json is compact downstream context
- norm-review-result.json is audit output
- feedback-to-norm-proposal.json is advisory output
- sidecar-result.json is command envelope
- feedback metadata is not proof evidence
- controlled scaffold metadata is not proof evidence
- source-pack metadata is not proof evidence
- alignment metadata is not proof evidence
- context budget metadata is not proof evidence
- dogfood metadata is not proof evidence
- bridge plan metadata is not proof evidence
- pointer descriptor metadata is not proof evidence
- metadata verifier output is not proof evidence
- metadata verifier cannot finalize completion

5. Required Current Project Progress Section

Add or update a concise project progress section.

It should summarize:

- proof kernel and sidecar runtime are the stable core
- review norm packs exist for current domains
- project-development feedback metadata chain is now closed through verifier
- real production active loop is not implemented
- real command execution adapter is not implemented
- real file scanning adapter is not implemented
- real file reading adapter is not implemented
- real diff validation adapter is not implemented
- real Continuous Integration invocation is not implemented
- feedback metadata as proof evidence is not implemented
- controlled scaffold metadata as proof evidence is not implemented
- full database-development source pack is not implemented
- full academic-research source pack is not implemented
- full reverse-research source pack is not implemented

6. Required Next Direction Section

Add or update a concise next direction section.

It should describe the safest next implementation direction after the v0.72 through v0.76 chain:

- read-only workspace inventory adapter contract
- safety policy for path containment
- no file body reading
- no proof artifact writing
- no obligation closure
- future file reader adapter only after inventory safety is locked
- future command execution adapter only after evidence pointer handoff is proof-owned
- future diff validation adapter only after deterministic diff evidence policy exists
- future Continuous Integration status adapter only after declared status pointers are isolated
- production active runtime loop only after adapter safety and proof-owned handoff are complete

This section should be directional only.

It must not authorize implementation of those future adapters in this task.

7. Capability Map Requirements

Update the capability map if needed so it reflects v0.76.

It must include implemented rows for:

- host resume protocol contract
- host resume response consistency audit
- host observation intake contract
- host observation intake consistency audit
- workspace observation design contract
- workspace observation dry-run audit
- evidence adapter bridge plan contract
- evidence adapter bridge plan builder
- evidence adapter bridge plan audit
- bridge pointer descriptor audit
- controlled scaffold metadata verifier

It must keep these not implemented rows:

- production active runtime loop
- real command execution adapter
- real file scanning adapter
- real file reading adapter
- real diff validation adapter
- real Continuous Integration invocation
- feedback metadata as proof evidence
- controlled scaffold metadata as proof evidence
- full database-development source pack
- full academic-research source pack
- full reverse-research source pack

8. Tests

Update focused documentation tests only if needed.

Tests should prove:

- current implementation system map names the v0.72 through v0.76 chain
- current implementation system map includes current project progress
- current implementation system map includes next direction
- proof truth surfaces remain verdict.json and ledger.json
- metadata surfaces are not proof evidence
- metadata verifier cannot finalize completion
- capability map reflects v0.76 implemented rows
- capability map keeps future real adapters not implemented
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup
- documentation does not contain user specified reserved terms

9. Boundaries

Do not change product behavior.

Do not change proof runtime behavior.

Do not change RunInputs.

Do not change sidecar input shape.

Do not change sidecar result shape.

Do not change verdict semantics.

Do not change ledger semantics.

Do not change proof gap semantics.

Do not change repair request semantics.

Do not change project-development feedback profile behavior.

Do not change context budget semantics.

Do not change controlled scaffold semantics.

Do not change host resume protocol semantics.

Do not change host observation intake semantics.

Do not change workspace observation design semantics.

Do not change evidence adapter bridge semantics.

Do not change metadata verifier semantics.

Do not scan directories.

Do not read files as product behavior.

Do not execute commands as product behavior.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not close obligations.

Do not mark proof complete.

Do not introduce user specified reserved terms in file names or file contents.

Do not add large new dependencies.

10. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

11. Commit

Commit only after all required documentation and verification work is complete and all verification commands pass.

Use a concise documentation refresh commit message.
