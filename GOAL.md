Project Milestone: v0.17 - Runtime Contract and Evidence Binding Cleanup

1. Purpose

v0.16.1 made compiled authority strict.

v0.17 is a mandatory structure cleanup milestone.

The goal is to make the project tree cleaner, make runtime artifacts stricter, and remove remaining hidden proof semantics from evidence binding and evidence registry.

This is not optional polish.

This milestone must make the implementation match the project contract:

- core owns proof state and host-neutral proof logic
- engine owns compiled obligation evaluation
- closures own proof capability checks
- adapters own filesystem and host-specific normalization
- registry records evidence pointer metadata only
- binding binds compiled required evidence to registry items without inventing domain semantics
- runtime artifacts must carry the norm contract clearly

2. Required Outcomes

This milestone is complete only when all of the following are true:

- evidence binding no longer hardcodes specific obligation ids
- evidence binding no longer contains a proof gap attribution matrix based on domain-specific evidence names
- closure evaluation results or compiled obligations provide any binding hints needed by the ledger
- evidence registry item shape no longer includes value
- evidence registry does not store task manifest objects or run metadata objects
- evidence map key and pointer id mismatch is treated as a contract error
- compiled obligation artifact validation requires closureId
- artifact contract validation covers the current compiled obligation shape
- architecture boundary tests exist and protect layer ownership
- norm profile contract tests exist and protect current profile requirements
- runtime artifact contract tests protect ledger shape and evidence registry shape
- check-run behavior remains compatible
- terminal verdict semantics do not change
- all required checks pass

3. Evidence Binding Cleanup

Evidence binding must become a simple host-neutral binding layer.

It may:

- bind each compiled required evidence id to a matching evidence registry item
- check presence
- check requiredAuthority against actual evidence authority
- preserve proof gaps already produced by compiled obligations
- surface evidence pointer errors as proof gaps
- emit evidence binding records for ledger accounting

It must not:

- hardcode specific obligation ids
- hardcode manifest verification obligation names
- decide which proof gap belongs to which evidence through a large local matrix
- create new obligation ids not present in compiled obligations
- invent requiredAuthority values
- treat final answer as deterministic proof
- duplicate closure-specific proof logic

If command-level verification binding needs extra records, those records must be derived from compiled obligation data or explicit binding hints produced by the verification closure.

Do not keep a hidden special case for manifest verification obligation binding.

4. Binding Hint Contract

Add a small explicit binding hint contract if needed.

The contract must be narrow and machine-readable.

Allowed meaning:

- this compiled obligation produced this proof gap
- this proof gap applies to this required evidence id
- this proof gap applies to this captured evidence id
- this declared command was matched or missing

Do not add raw evidence content to binding hints.

Do not add host-specific state to binding hints.

Do not add a broad domain rule system.

5. Evidence Registry Cleanup

Evidence registry must be metadata-only.

Remove value from EvidenceRegistryItem.

Do not store task manifest objects in evidence registry items.

Do not store run metadata objects in evidence registry items.

Registry items may contain:

- id
- kind
- path
- authority
- present
- createdBy
- summary
- notes
- error

The registry must not read evidence content.

The registry must not parse task manifest content.

The registry must not parse run metadata content.

The registry must not become a hidden catalog of domain evidence keys.

Missing placeholders must come from compiled obligations or explicit caller options only.

6. Evidence Pointer Contract

When building the registry from RunInputs.evidences, the evidence map key and pointer id must agree after the supported normalization.

If they do not agree, treat it as a contract error.

Do not silently choose the map key.

Do not silently choose the pointer id.

Add a proof gap or throw a clear contract error according to the existing error style.

The behavior must be covered by a negative test.

7. Artifact Contract Tightening

Update artifact validation so compiled obligations require closureId.

The ledger artifact validator must reject a compiled obligation without closureId.

The ledger artifact validator must continue to require requiredAuthority.

The evidence registry artifact validator must reject registry items with unexpected fields such as value.

The artifact validation contract must reflect the current runtime artifact shape.

8. Architecture Boundary Tests

Add tests that scan source imports and protect layer ownership.

Required checks:

- src/core must not import src/adapters
- src/contracts must not import src/adapters
- src/manifest must not import src/adapters
- src/engine must not import src/adapters
- src/engine/norm-engine.ts must not import individual closure implementation modules
- src/engine/norm-engine.ts may import only the closure registry or narrow closure public surface
- src/adapters must not import internal proof helper files when a public runtime or core API exists
- src/utils must not import product-semantic modules

These tests must fail if the boundary is violated.

9. Norm Profile Contract Tests

Add or strengthen tests for all current norm profiles.

Required checks:

- every obligation has closureId
- every obligation has requiredAuthority
- every closureId exists in the closure registry
- every requiredAuthority is A0, A1, A2, A3, or A4
- evidence_presence_only obligation titles do not claim deep semantic proof
- blocking deterministic obligations do not use A4 unless the obligation is explicitly about final answer text
- no profile uses removed closure ids
- every required evidence id uses stable normalized naming

10. Runtime Artifact Policy

Keep the current artifact set unless a change is absolutely required.

Current artifact set remains acceptable:

- verdict.json
- ledger.json
- enforcement.json
- open-obligations-summary.json
- report.md
- evidence/run-trace.jsonl

ledger.json remains the proof accounting artifact.

It must include or validate:

- norm profile identity
- compiled obligations
- evidence registry
- evidence bindings
- proof gaps
- derivation
- schema contracts

Do not add extra artifact files in this milestone unless they are necessary for contract clarity.

11. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken evidence pointer rules.

Do not weaken authority checks.

Do not add per-evidence authority maps.

Do not add a broad domain rule system.

Do not add files or content containing the user specified banned terms.

12. Required Tests

Add or update tests proving:

- evidence binding does not emit bindings for obligation ids absent from compiled obligations
- evidence binding does not hardcode manifest verification obligation id
- evidence binding preserves compiled proof gap binding hints
- evidence binding uses compiled requiredAuthority only
- registry item shape has no value field
- registry does not store task manifest object or run metadata object
- registry detects evidence key and pointer id mismatch
- ledger validation rejects compiled obligations missing closureId
- ledger validation rejects registry items with unexpected value field
- architecture boundary tests catch forbidden imports
- norm profile contract tests cover all current profiles
- current check-run fixture tests still pass
- existing verdict semantics remain unchanged

These tests are required.

13. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

All three must pass.

If any command fails, the milestone is not complete.

14. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.17 runtime contract and evidence binding cleanup.
