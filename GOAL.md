Project Milestone: v0.16 - Enforce Closure Module Boundaries and Profile-Owned Authority

1. Purpose

v0.15.2 completed the required proof semantics cleanup.

v0.16 is a structure cleanup milestone.

The goal is to make the project easier to maintain by enforcing two boundaries:

- closure implementations must be split into focused modules
- required authority must be declared by norm profiles, not guessed by engine or ledger code

This milestone must not add new product capability.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- closure implementation code is split out of the single large closure file
- norm-engine imports only the closure registry or a narrow closure dispatch surface
- closure modules are grouped by proof capability
- norm profiles declare requiredAuthority for each obligation template
- norm profile parser requires requiredAuthority
- norm profile schema requires requiredAuthority
- compiled obligations receive requiredAuthority from the profile
- compileNormProfile no longer guesses authority from obligation id
- proof-ledger no longer guesses required authority from obligation id
- final answer obligation still uses A4
- deterministic proof obligations still use A0
- existing verdict behavior remains unchanged
- all required tests pass

3. Closure Module Boundary

Create a focused closure module structure under src/engine/closures.

Required shape:

- src/engine/closures/types.ts
- src/engine/closures/registry.ts
- src/engine/closures/presence.ts
- src/engine/closures/final-answer.ts
- src/engine/closures/verification.ts
- src/engine/closures/mutation.ts
- src/engine/closures/package-scripts.ts

The old closure file must not remain a large implementation bucket.

Acceptable options:

- delete the old closure file after moving exports
- keep it only as a thin compatibility export file

The old closure file must not contain parser helpers, command matching, mutation logic, or closure evaluator implementations after this milestone.

4. Closure Module Ownership

Each module must own only its proof capability.

presence.ts:
- evidence_presence_only only
- no content reading
- no verification semantics

final-answer.ts:
- final answer existence and final answer coverage checks

verification.ts:
- verification command matching
- verification run parsing
- verification pass or fail logic
- manifest-declared verification closure

mutation.ts:
- mutation policy checks
- no-mutation checks
- controlled mutation evidence checks
- path constraint checks

package-scripts.ts:
- package scripts evidence parsing and validation

registry.ts:
- closure id to evaluator mapping
- no proof logic beyond registration

types.ts:
- closure evaluator type and shared closure-only types

5. Norm Profile Authority Declaration

Add requiredAuthority to every obligation template.

Allowed values:

- A0
- A1
- A2
- A3
- A4

The parser must reject missing or invalid requiredAuthority.

The schema must require requiredAuthority.

All current norm packs must be updated.

Expected authority choices:

- final_answer_exists uses A4
- final_answer_mentions_verification_if_required uses A4 if its closure depends on final answer text
- deterministic verification, mutation, presence, package scripts, and manifest verification obligations use A0
- data-analysis and paper-writing presence obligations use A0 unless they are explicitly final-answer-only obligations

Do not add per-evidence authority maps in this milestone.

Do not introduce a complex authority expression system.

6. Engine and Ledger Authority Rules

compileNormProfile must copy requiredAuthority from the norm profile template.

It must not inspect obligation id to decide requiredAuthority.

proof-ledger must use authority from compiled obligations when available.

It must not inspect obligation id to decide requiredAuthority for compiled runs.

Legacy fallback behavior may keep a small compatibility helper only when compiled obligations are absent.

The compatibility helper must be clearly limited to legacy fallback behavior.

7. Evidence Binding Authority Rules

Evidence binding must continue to enforce authority.

It should use the compiled obligation requiredAuthority.

Do not weaken authority checks.

A4 host final answer must not close A0 deterministic proof obligations.

A0 deterministic proof evidence may close A0 obligations.

Missing or weak evidence must continue to produce proof gaps.

8. Tests Required

Add or update tests proving:

- norm profile parsing rejects missing requiredAuthority
- norm profile parsing rejects invalid requiredAuthority
- all current norm packs declare requiredAuthority
- compileNormProfile preserves requiredAuthority from profile templates
- compileNormProfile does not hardcode final_answer_exists authority logic
- proof-ledger uses compiled requiredAuthority when compiled obligations are present
- final answer cannot close A0 deterministic obligations
- A4 final answer obligation remains valid
- closure registry still dispatches every current closure id
- old closure file is not a large implementation bucket
- existing v0.15.2 behavior is preserved

These tests are required.

9. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, UI, daemon, or server behavior.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not relax not_proven behavior.

Do not weaken evidence pointer rules.

Do not weaken evidence registry metadata-only behavior.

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

Use a concise commit message for v0.16 closure module boundary and profile-owned authority.
