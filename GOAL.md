Project Milestone: v0.16.1 - Strict Compiled Authority and Registry Coverage

1. Purpose

v0.16 split closure modules and moved requiredAuthority into norm profiles.

v0.16.1 is a mandatory tightening pass.

The goal is to remove the last soft fallback in compiled authority handling and make closure registry coverage tests complete.

This milestone is not optional polish.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- compiled proof ledger authority comes only from compiled obligations
- proof-ledger does not guess authority by obligation id when compiled obligations are provided
- legacy authority guessing is isolated to legacy-only fallback behavior
- compiled ledger authority mismatch fails clearly
- closure registry coverage test checks every closure id declared by current norm profiles
- the registry coverage test does not check only a handpicked subset
- existing v0.16 behavior remains unchanged
- all required checks pass

3. Proof Ledger Authority Rule

When compiled obligations are provided to buildProofLedger, requiredAuthority must come from the matching compiled obligation.

The ledger must not initialize requiredAuthority through id-based guessing and then overwrite it.

The compiled path must use this flow:

- receive verdict obligation
- find matching compiled obligation
- read requiredAuthority from compiled obligation
- use that authority in the ledger obligation

If no matching compiled obligation exists while compiled obligations were provided, fail fast with a clear contract error.

Do not silently fall back.

Do not guess A4 for final_answer_exists.

Do not guess A0 for all other obligations.

4. Legacy Authority Rule

Legacy fallback may keep a small authority helper only when compiled obligations are absent.

Rename the helper so its name clearly shows legacy-only behavior.

The helper must not be called in the compiled path.

The compiled path and legacy path must be visibly separated in code.

5. Evidence Binding Rule

Evidence binding must continue to use compiled obligation requiredAuthority.

Do not reintroduce evidence id based authority guessing.

Do not weaken authority checks.

Final answer evidence must not close A0 deterministic obligations.

A0 evidence must remain required for deterministic proof obligations.

6. Closure Registry Coverage

Replace the current partial registry coverage test.

The test must load all current norm profiles:

- software-completion-v0
- data-analysis/v0
- paper-writing/v0

It must collect every declared closureId from every obligation template.

It must assert that CLOSURE_EVALUATORS contains an evaluator for every declared closureId.

It must also assert that removed closure ids are not accepted as active successful closure ids.

Do not keep a test that checks only three selected closure ids while claiming full coverage.

7. Tests Required

Add or update tests proving:

- buildProofLedger uses compiled requiredAuthority when compiled obligations are present
- buildProofLedger throws a clear contract error if compiled obligations are provided but a verdict obligation has no compiled match
- legacy authority helper is used only when compiled obligations are absent
- final_answer_exists is not guessed as A4 in the compiled ledger path
- non-final obligations are not guessed as A0 in the compiled ledger path
- evidence binding still uses compiled requiredAuthority
- every closureId declared by all current norm profiles exists in CLOSURE_EVALUATORS
- removed closure ids do not become successful active closure ids
- existing verdict semantics remain unchanged

These tests are required.

8. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken evidence pointer rules.

Do not change norm profile authority meaning.

Do not add per-evidence authority maps.

Do not add files or content containing the user specified banned terms.

9. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

All three must pass.

If any command fails, the milestone is not complete.

10. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.16.1 strict compiled authority and registry coverage.
