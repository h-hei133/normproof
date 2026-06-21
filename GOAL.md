Project Milestone: v0.15.2 - Pure Presence Closure and Semantic Wording Cleanup

1. Purpose

v0.15.2 is a mandatory cleanup.

v0.15.1 tightened closure contracts, but one contract is still not strict enough.

The closure id evidence_presence_only must mean evidence presence only.

It must not perform verification exit code semantics.

It must not imply that complex domain claims are semantically proven.

This milestone is not optional hardening. It is required before moving to any new capability.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- evidence_presence_only checks only required evidence presence
- evidence_presence_only does not read verification exit code content
- evidence_presence_only does not fail because verification exit code is nonzero
- verification exit code semantics live only in explicit verification closure logic
- generic_evidence_rules is removed from the active closure evaluator map
- no current norm profile uses generic_evidence_rules
- data-analysis and paper-writing presence-only obligations use wording that says inputs or evidence are present
- data-analysis and paper-writing presence-only obligations do not claim deep semantic proof
- tests prove the separation between presence-only closure and verification closure
- all required checks pass

3. Evidence Presence Closure Contract

The evidence_presence_only closure must do exactly this:

- inspect each required evidence id
- confirm that a matching evidence pointer is present
- collect present evidence ids
- report missing evidence ids
- return satisfied only when all required evidence pointers are present
- return missing when any required evidence pointer is absent

It must not:

- parse file content
- read verification exit code content
- decide whether tests passed
- decide whether claims are true
- decide whether charts are traceable
- decide whether causal logic is rigorous
- decide whether citations are valid
- decide whether ethics declarations are sufficient
- use final answer text as semantic proof

If required evidence includes verification_exit_code, evidence_presence_only may confirm that the pointer exists, but it must not inspect whether the value is zero.

4. Verification Closure Contract

Verification pass or fail semantics belong only in explicit verification closure logic.

The verification closure may read verification exit code content.

The verification closure may return failed when exit code is nonzero.

The verification closure may return missing when exit code is missing, unreadable, oversized, or invalid.

This behavior must not be shared with evidence_presence_only.

5. Remove Generic Alias

generic_evidence_rules must not remain as an active accepted closure id.

Remove it from the evaluator map.

Remove the wrapper function if it exists only for alias compatibility.

Add tests that a profile using generic_evidence_rules does not become proven.

The acceptable behavior is a clear not_proven result with an unknown closure reason, or a validation failure if closure validation is centralized.

Do not keep compatibility for this alias.

6. Profile Wording Cleanup

Update data-analysis and paper-writing profiles so presence-only obligations do not overclaim.

Use wording that makes the obligation clearly about captured inputs or review evidence being present.

Examples of acceptable meaning:

- analysis input evidence is present
- provenance review inputs are present
- claim review evidence is present
- ethics review evidence is present
- figure source review evidence is present

Do not claim that causal logic, claim truth, ethics compliance, or figure provenance is fully proven by evidence presence alone.

7. Tests Required

Add or update tests proving:

- evidence_presence_only returns satisfied when required evidence pointers are present even if verification_exit_code content is nonzero
- evidence_presence_only does not call the evidence reader for verification_exit_code content
- explicit verification closure returns failed when verification_exit_code content is nonzero
- generic_evidence_rules is not accepted as a successful active closure id
- data-analysis and paper-writing profiles use evidence_presence_only and do not use the removed alias
- missing required evidence under evidence_presence_only returns not_proven through the terminal verdict
- all existing compatibility tests still pass

These tests are required. Do not skip them.

8. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add new runtime services.

Do not perform a broad rewrite.

Do not change RunInputs.

Do not relax not_proven behavior.

Do not weaken obligations to make tests pass.

Do not reintroduce implicit closure fallback.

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

Use a concise commit message for v0.15.2 pure presence closure cleanup.
