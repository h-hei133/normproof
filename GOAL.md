Project Milestone: v0.24.1 - ProofGap Evidence Identity Contract Cleanup

1. Purpose

v0.24.1 must clean up proof gap evidence identity semantics before the project expands further.

This is a narrow contract cleanup milestone.

Do not add a new domain.

Do not add new review rules.

Do not change proof semantics.

Do not build an agent loop.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- ledger-level ProofGap has explicit requiredEvidenceId and requiredEvidenceIds fields
- requiredEvidenceKind no longer carries concrete evidence pointer names in new code
- existing artifacts remain backward compatible
- old requiredEvidenceKind consumers keep working during migration
- compiled proof gap identity projects cleanly into ledger proof gaps
- ledger proof gaps preserve concrete missing evidence names
- context bundle proof gap cards preserve concrete missing evidence names
- next action requested evidence preserves concrete missing evidence names
- software benchmark summary preserves concrete missing evidence names
- data analysis review fixtures preserve concrete missing evidence names
- sidecar-result.json remains metadata-only
- context-bundle.json remains artifact-only and not proof source
- all existing verdict counts remain stable
- all required checks pass

3. Contract Cleanup

Update the proof gap contract carefully.

Add explicit fields:

- requiredEvidenceId
- requiredEvidenceIds

Keep existing fields compatible:

- evidenceId
- requiredEvidenceKind
- declaredCommand

Semantics:

- evidenceId means evidence that was captured or bound
- requiredEvidenceId means one concrete missing required evidence pointer name
- requiredEvidenceIds means multiple concrete missing required evidence pointer names
- requiredEvidenceKind means a category of evidence, not a concrete pointer name

Do not remove existing fields in this milestone.

Do not break old fixtures without intentional fixture regeneration.

4. Ledger Projection Rules

When compiled proof gap contains requiredEvidenceId:

- ledger proof gap must contain requiredEvidenceId
- ledger proof gap may also include requiredEvidenceKind only when it is truly a category

When compiled proof gap contains requiredEvidenceIds:

- ledger proof gap must preserve all concrete ids
- either keep one proof gap with requiredEvidenceIds or split into multiple proof gaps with requiredEvidenceId
- choose one approach and test it strictly

Do not use report text to derive proof gaps.

Do not use final answer text to derive proof gaps.

5. Context Bundle and Next Action

Context bundle proof gap cards must use concrete missing evidence ids when available.

Next action requested evidence must use concrete missing evidence ids when available.

Do not request host final answer as proof for blocking deterministic obligations.

Do not include raw evidence content.

Do not include raw dataset content.

Do not include report body.

6. Tests Required

Add or update tests proving:

- ProofGap type supports requiredEvidenceId
- ProofGap type supports requiredEvidenceIds
- ledger proof gaps preserve requiredEvidenceId
- ledger proof gaps preserve requiredEvidenceIds
- requiredEvidenceKind is not used as a concrete evidence pointer name in new proof gaps
- context bundle proof gap cards show concrete missing evidence names
- next action requests concrete missing evidence names
- denied evidence identity survives to ledger and context bundle
- unreadable evidence identity survives to ledger and context bundle
- data analysis unsupported claim requests concrete missing evidence
- software benchmark requested evidence stays stable
- software benchmark verdict counts stay 2 proven, 3 not_proven, 1 failed
- sidecar-result.json stays metadata-only
- context-bundle.json remains artifact-only and not proof source

7. Fixture Updates

Update fixtures only when required by the contract cleanup.

Generated fixture changes must be deterministic.

Do not create broad fixture churn.

Do not hand-edit generated report values independently from their machine artifacts.

8. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not build an agent loop.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

Do not add files or content containing the user specified banned terms.

9. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

10. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.24.1 proof gap evidence identity contract cleanup.
