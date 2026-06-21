Project Milestone: v0.17.1 - Binding Hint and Authority Strictness

1. Purpose

v0.17 cleaned up runtime contracts and evidence binding.

v0.17.1 is a mandatory tightening pass.

The goal is to remove the last hidden binding semantics:

- command binding must use compiled obligation requiredAuthority
- evidence binding must not rely on evidence name prefixes
- architecture boundary tests must reliably detect forbidden imports

This is not optional polish.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- addCommandBindings does not hardcode requiredAuthority as A0
- command binding records use the requiredAuthority from the matching compiled obligation
- evidence binding does not use git prefix matching
- proof gap binding uses explicit binding hints only
- binding hints can express more than one required evidence id when needed
- no binding record is emitted for an obligation id absent from compiled obligations
- architecture boundary tests detect multiline imports
- architecture boundary tests detect import calls
- existing v0.17 behavior remains unchanged
- all required checks pass

3. Command Binding Authority Rule

Command binding must receive the matching compiled obligation or its requiredAuthority explicitly.

It must not invent authority.

It must not assume manifest verification is always A0.

Use this rule:

- find the compiled obligation whose closureId is manifest_verification_executed
- pass that compiled obligation into command binding creation
- use compiled obligation id for binding obligationId
- use compiled obligation requiredAuthority for binding requiredAuthority

Do not write requiredAuthority as a literal A0 inside command binding logic.

4. Explicit Binding Hint Rule

Evidence binding must match compiled proof gaps to required evidence only through explicit hints.

Allowed hint fields:

- requiredEvidenceId
- requiredEvidenceIds
- capturedEvidenceId

If requiredEvidenceIds is added, it must be a narrow string array and must not carry raw evidence content.

Binding must not infer grouped evidence through string prefixes.

Remove this behavior:

- if proofGap.requiredEvidenceId starts with git and requiredEvidenceKind starts with git, treat as match

Instead, closure logic must explicitly say which required evidence id or ids the proof gap applies to.

5. Closure Updates

Update closure proof gaps so each proof gap includes precise binding hints.

For a gap that applies to exactly one required evidence id, use requiredEvidenceId.

For a gap that applies to several required evidence ids, use requiredEvidenceIds.

Do not make evidence binding guess.

Do not add broad rule expressions.

Do not add domain-specific binding logic to core.

6. Evidence Binding Rules

Evidence binding may:

- bind compiled required evidence to registry items
- check presence
- check authority
- preserve compiled proof gaps through explicit hints
- surface pointer errors as proof gaps

Evidence binding must not:

- hardcode authority
- hardcode obligation ids
- use evidence name prefixes
- create new obligation ids
- decide domain meaning
- duplicate closure proof logic

7. Architecture Boundary Test Upgrade

Strengthen architecture boundary tests.

The tests must detect:

- single-line imports
- multiline imports
- import calls
- direct imports from individual closure implementation modules in norm-engine
- core importing adapters
- contracts importing adapters
- manifest importing adapters
- engine importing adapters
- utils importing core, engine, manifest, adapters, or policy

Do not rely only on lines that start with import.

Use a small import scanner helper inside the test if needed.

8. Tests Required

Add or update tests proving:

- command binding requiredAuthority comes from the compiled manifest verification obligation
- command binding does not use literal A0 when the compiled obligation uses another authority
- evidence binding does not match git_status proof gaps to git_diff through prefix logic
- a proof gap that applies to several evidence ids uses explicit requiredEvidenceIds
- evidence binding emits no binding record for obligation ids absent from compiled obligations
- architecture boundary tests catch multiline forbidden imports
- architecture boundary tests catch import calls
- all existing v0.17 fixture tests still pass
- terminal verdict semantics remain unchanged

These tests are required.

9. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

Do not add per-evidence authority maps.

Do not add broad domain rule systems.

Do not add files or content containing the user specified banned terms.

10. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

All three must pass.

If any command fails, the milestone is not complete.

11. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.17.1 binding hint and authority strictness.
