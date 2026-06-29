# v0.29.1 Goal: Gate Engine v0 Semantic Fixes

This is a narrow patch milestone on top of v0.29.

Do not expand product scope.
Do not add new runtime layers.
Do not add new domains.
Do not add host adapter work.
Do not change proof-kernel verdict behavior.

Purpose:

Fix the Gate Engine v0 semantic gaps found during review.

Required fixes:

1. Gate source field.

GateDefinition and GateResult must include compact source metadata.

Rules:

- source must be a small controlled string or compact object
- source must identify where the gate definition or result came from
- source must not contain raw evidence text
- source must not contain command output
- source must not contain report text
- source must not contain host final answer text
- source must not contain arbitrary artifact body text

Add tests proving source is present in GateResult and remains metadata-only.

2. Blocking human review authority.

human_review_required with blocking severity must pass only with explicit A2 evidence.

Rules:

- A2 passes
- A0 fails
- A1 fails
- A3 fails
- A4 fails
- missing evidence fails
- advisory human_review_required without A2 may warn, not pass as blocking approval

Do not treat deterministic tool or filesystem evidence as a substitute for human approval.
Do not let host final answer evidence satisfy human review.

Update tests that currently expect A0 to pass.

3. command_passed evidence binding.

command_passed must pass only when all conditions are true:

- commandStatus exists
- commandStatus.evidenceId is listed in gate.requiredEvidenceIds
- matching evidence pointer exists
- matching evidence pointer is present
- matching evidence authority satisfies blocking deterministic rules
- exitCode is 0

It must fail when:

- commandStatus is missing
- commandStatus.evidenceId is not required by the gate
- matching evidence pointer is absent
- matching evidence pointer is present false
- exitCode is nonzero
- A3 or A4 is used for a blocking deterministic command gate

Add focused tests for each failure.

4. schema_valid evidence binding.

schema_valid must not pass on a bare true validation result.

It must pass only when all conditions are true:

- validatorResult is true
- every required evidence id is present
- required evidence authority satisfies blocking deterministic rules

It must fail when:

- validatorResult is false
- validatorResult is true but required evidence is absent
- validatorResult is true but required evidence is present false
- A3 or A4 is used for a blocking deterministic schema gate

It may return not_applicable only when no validation result is provided.

5. Preserve boundaries.

Do not change:

- RunInputs
- sidecar input contract
- sidecar output contract
- verdict semantics
- proof ledger semantics
- closure rule semantics
- norm pack semantics
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark artifacts

Gate results remain diagnostics.
Gate results must not close proof obligations.
Gate results must not decide terminal truth.

6. Metadata-only safety.

Strengthen tests proving GateResult does not contain:

- raw evidence body
- raw command output
- raw diff body
- host final answer body
- report body
- context bundle body
- arbitrary long copied artifact text

If needed, cap or control reason and description text in GateResult.
Keep the implementation small and deterministic.

7. Allowed files.

Keep changes limited to:

- GOAL.md
- src/contracts/gate-contracts.ts
- src/engine/gate-engine.ts
- src/contracts/index.ts only if export needs adjustment
- src/engine/index.ts only if export needs adjustment
- test/engine/gate-engine.test.ts
- test/contracts only if contract tests are added

Do not add files or content containing the user-specified development-only wording.

8. Verification.

Run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

If any command fails, the milestone is not complete.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.29.1 Gate Engine semantic fixes.
