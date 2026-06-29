# v0.30.2 Goal: Artifact Requirement Metadata Safety Patch

This is a narrow patch milestone on top of v0.30.1.

Do not expand product scope.
Do not add new runtime layers.
Do not add new domains.
Do not add host adapter work.
Do not change proof-kernel verdict behavior.

Purpose:

Fix the remaining v0.30.1 metadata-only gap in Artifact Requirement Compiler.

Required fixes:

1. Compact validation reason guard.

CompilerValidationMeta.reason must never be copied directly into ArtifactRequirement.reason.

Rules:

- validation reason must pass through compactText
- forbidden content in validation reason must become sanitized marker
- long validation reason must become truncated marker
- short controlled validation reason must remain usable
- validation reason must not carry raw artifact text
- validation reason must not carry raw evidence body
- validation reason must not carry command output
- validation reason must not carry diff body
- validation reason must not carry report body
- validation reason must not carry context bundle body
- validation reason must not carry host final answer body

2. Preserve observed authority metadata.

ArtifactRequirement should preserve observed authority when evidence exists.

Rules:

- add observedAuthority as optional metadata
- present A0 evidence records observedAuthority A0
- present A3 evidence records observedAuthority A3 and still has status present
- present A4 evidence records observedAuthority A4 and still has status present
- missing evidence may omit observedAuthority
- present false evidence may record observedAuthority only if already available, but status remains missing
- observed authority must not decide terminal truth
- observed authority must not close proof obligations
- observed authority must not turn present evidence into invalid

3. Keep invalid status strict.

ArtifactRequirement status invalid must only come from explicit compact validation failure metadata.

Rules:

- valid false metadata may produce invalid
- valid true metadata must not produce invalid
- missing validation metadata must not produce invalid
- A3 or A4 authority alone must not produce invalid
- missing evidence must stay missing even if validation metadata exists
- present false evidence must stay missing even if validation metadata exists

4. Preserve layer boundaries.

Do not move Task IR builder back into contracts.
Task IR contracts must remain type-only.
Task IR builder must remain in engine.
Artifact Requirement Compiler remains diagnostic only.
Gate Engine remains separate.
Proof kernel still owns verdict semantics.

5. Tests required.

Add or update focused tests proving:

- validation reason with forbidden content is sanitized in ArtifactRequirement.reason
- validation reason longer than compact limit is truncated in ArtifactRequirement.reason
- short validation reason is preserved
- valid true metadata does not produce invalid
- missing validation metadata does not produce invalid
- missing evidence remains missing even with validation metadata
- present false evidence remains missing even with validation metadata
- present A3 evidence remains present and records observedAuthority A3
- present A4 evidence remains present and records observedAuthority A4
- observedAuthority does not add terminal verdict fields
- artifact requirement output remains metadata-only
- Task IR builder is still imported from engine
- Task IR contracts remain type-only

6. Preserve boundaries.

Do not change:

- RunInputs
- sidecar input contract
- sidecar output contract
- verdict semantics
- proof ledger semantics
- closure rule semantics
- norm pack semantics
- Gate Engine status semantics
- Task IR public shape except if tests require no change
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark artifacts

7. Allowed files.

Keep changes focused in:

- GOAL.md
- src/engine/artifact-requirement-compiler.ts
- test/engine/task-ir-and-artifacts.test.ts
- src/contracts/task-ir-contracts.ts only if type-only assertion needs no behavior
- src/engine/task-ir-builder.ts only if import assertion needs no behavior
- src/contracts/compact-text.ts only if no behavior change is needed except export use

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter work.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or remote service work.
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
Use a concise commit message for v0.30.2 artifact metadata safety.
