# v0.30.1 Goal: Task IR and Artifact Requirement Semantic Cleanup

This is a narrow cleanup milestone on top of v0.30.

Do not expand product scope.
Do not add new runtime layers.
Do not add new domains.
Do not add host adapter work.
Do not change proof-kernel verdict behavior.

Purpose:

Fix the v0.30 layer-boundary and artifact status issues found during review.

Required fixes:

1. Move Task IR builder to engine layer.

Task IR contracts must stay in the contracts layer.
Task IR builder must live in the engine layer.

Required shape:

- src/contracts/task-ir-contracts.ts owns TaskIR, TaskIRInput, TaskRiskLevel, TaskIRSource types only
- src/engine/task-ir-builder.ts owns buildTaskIR
- tests import buildTaskIR from the engine layer

Rules:

- contracts must not own runtime construction behavior
- builder must remain deterministic
- no model classifier
- no natural language classification
- no external calls
- no file system scan
- no host tool call
- no raw evidence loading
- no change to RunInputs
- no change to terminal verdict behavior

2. Fix artifact requirement status semantics.

Artifact Requirement Compiler must follow v0.30 status rules.

Rules:

- present evidence pointer means status present
- missing evidence pointer means status missing
- present false evidence pointer means status missing
- A3 or A4 authority alone must not turn status into invalid
- invalid is allowed only when explicit compact validation failure metadata is provided
- if no validation failure metadata exists, compiler must not produce invalid

Add compact validation failure metadata only if needed to support invalid.

If added, it must be metadata-only and must not carry raw artifact text.

3. Preserve authority metadata without turning it into status.

Artifact requirements must still preserve:

- required authority
- observed authority when useful
- related obligation ids
- related gate ids

But authority mismatch must not close obligations.
Authority mismatch must not decide terminal truth.
Authority mismatch must not change present evidence into invalid unless explicit validation failure metadata says invalid.

4. Harden compact text guard order.

compactText must check forbidden content against the original input before truncation.

Rules:

- forbidden sentinel in original input returns sanitized marker
- long safe text returns truncated marker
- short safe text remains unchanged

Keep current short controlled reasons working.

5. Guard compact Task IR metadata.

Task IR builder must not spread long or unsafe task id, domain, mode, norm profile id, source detail, or non-goals into Task IR.

Apply compact metadata guards where appropriate.

Rules:

- keep metadata compact
- sanitize forbidden sentinels
- cap long metadata
- do not copy raw task body
- do not copy raw evidence body
- do not copy command output
- do not copy report body
- do not copy host final answer body

6. Tests required.

Add or update focused tests proving:

- buildTaskIR is imported from src/engine/task-ir-builder
- contracts layer exports types only for Task IR
- Task IR builder remains deterministic from compact metadata
- Task IR metadata guard caps long task id or source detail
- Task IR metadata guard sanitizes forbidden content
- present evidence with A3 or A4 authority remains present in Artifact Requirement Compiler
- missing evidence remains missing
- present false evidence remains missing
- invalid is produced only from explicit compact validation failure metadata
- artifact requirement output remains metadata-only
- artifact requirements do not contain terminal verdict fields
- compactText sanitizes forbidden original input even when forbidden text appears after the truncation point
- compactText still truncates long safe input
- compactText preserves short safe input

7. Preserve boundaries.

Do not change:

- RunInputs
- sidecar input contract
- sidecar output contract
- verdict semantics
- proof ledger semantics
- closure rule semantics
- norm pack semantics
- Gate Engine status semantics except compact guard use
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark artifacts

8. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts/compact-text.ts
- src/contracts/task-ir-contracts.ts
- src/contracts/index.ts only if exports need adjustment
- src/engine/task-ir-builder.ts
- src/engine/artifact-requirement-compiler.ts
- src/engine/index.ts only if exports need adjustment
- test/engine/task-ir-and-artifacts.test.ts
- test/contracts only if type boundary tests are useful

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter work.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or remote service work.
Do not add files or content containing the user-specified development-only wording.

9. Verification.

Run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

If any command fails, the milestone is not complete.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.30.1 Task IR cleanup.
