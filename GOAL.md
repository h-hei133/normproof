# v0.32.1 Goal: NormReviewResult Output Validation and Requirement Source Fix

Purpose:

Patch all v0.32 blockers without expanding scope.

Core rule:

norm-review-result.json is an audit artifact only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, or RunInputs.

Required fixes:

1. Add strict NormReviewResult validation.

Add a focused validator for NormReviewResult.

Required behavior:

- required fields must exist
- unknown fields must be rejected
- reviewId must be string
- taskId must be string
- normProfileId must be string
- taskIrSummary must have only taskId, domain, mode, riskLevel, mutationAllowed, normProfileId
- artifactRequirementSummary must have only total, present, missing, invalid, artifactIds
- gateSummary must have only total, pass, fail, warn, notApplicable, blockingFail
- proofSummary must be absent or compact with only status, verdictStatus, gapCount
- traceEventIds must be an array of strings
- status must be one of the five ReviewStatus values
- source must be compact source metadata
- raw content carrier fields must be rejected
- compact text guards must be enforced by construction and tests

Raw content carriers include:

- raw evidence body
- command output
- diff body
- report body
- context bundle body
- host final answer body
- adapter-local state

2. Validate emitted artifact.

During sidecar file execution, norm-review-result.json must be built and validated before it is written.

If validation fails, sidecar execution must fail as an output contract error.
Do not silently write invalid audit artifacts.

3. Fix artifact requirement source.

artifactRequirementSummary must be derived from compact obligation requirements, not from evidence pointer keys.

Rules:

- collect required artifact ids from ledger compiled obligations or compact ledger obligations
- use obligation requiredEvidence as the required artifact source
- use evidence pointers only to determine presence and observed authority
- missing required evidence that has no pointer must still appear as missing
- do not use Object.keys(input.evidences) as the list of required artifacts
- preserve obligation ids when available
- preserve required authority when available
- use A0 fallback only when no authority metadata exists

4. Keep sidecar-result path-only behavior.

sidecar-result.json must expose:

- artifactPaths.normReviewResult equals norm-review-result.json

sidecar-result.json must not inline:

- NormReviewResult body
- norm-review-result.json contents
- report body
- context bundle body
- host final answer body
- command output
- diff body
- raw evidence body

5. Strengthen public sidecar tests.

Update public sidecar CLI tests so required artifacts include:

- norm-review-result.json

The tests must read norm-review-result.json and prove:

- it validates
- it contains reviewId
- it contains taskId
- it contains normProfileId
- it contains taskIrSummary
- it contains artifactRequirementSummary
- it contains gateSummary
- it contains proofSummary
- it contains traceEventIds
- it contains status
- it contains source
- it does not contain raw evidence body
- it does not contain command output
- it does not contain diff body
- it does not contain report body
- it does not contain context bundle body
- it does not contain host final answer body
- it does not change terminal verdict
- it does not close obligations

6. Strengthen sidecar contract tests.

Tests must prove:

- SIDECAR_ARTIFACT_PATHS includes normReviewResult
- validateSidecarCheckOutput requires artifactPaths.normReviewResult
- stale outputs without normReviewResult are rejected
- sidecar-result artifact paths include normReviewResult
- sidecar-result does not include the NormReviewResult body

7. Strengthen benchmark tests.

Cross-domain benchmark tests must prove:

- all 23 case artifact directories contain norm-review-result.json
- every norm-review-result.json validates
- every norm-review-result.json is metadata-only
- benchmark verdict totals remain unchanged
- generated benchmark verdict meaning remains unchanged

Do not add new benchmark metrics in this patch.
Only add validation assertions needed for v0.32 correctness.

8. Update README.

Add a short current-behavior note only.

It must say:

- sidecar runs emit norm-review-result.json
- norm-review-result.json is an audit artifact
- norm-review-result.json is not proof evidence
- verdict.json and ledger.json remain the proof truth surface

Do not add broad architecture rewrites.

9. Preserve boundaries.

Do not change:

- RunInputs
- sidecar input contract
- verdict semantics
- proof ledger semantics
- proof gap semantics
- closure rule semantics
- norm pack semantics
- Gate Engine status semantics
- Task IR builder semantics
- Artifact Requirement Compiler status semantics except compact input use
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark verdict meaning

10. Allowed files.

Keep changes focused in:

- GOAL.md
- README.md
- src/contracts/norm-review-result-contracts.ts
- src/contracts/sidecar-contracts.ts
- src/contracts/sidecar-result-contracts.ts
- src/runtime/sidecar-check-run.ts
- src/engine/norm-review-result.ts only if validation integration requires it
- test/contracts
- test/runtime
- test/benchmark

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or remote service work.
Do not add files or content containing the user-specified development-only wording.

11. Verification.

Run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

Then verify GitHub Actions:

gh workflow run CI --ref main
gh run watch
gh run list --limit 5
gh run view

If local checks fail, the milestone is not complete.
If GitHub Actions cannot be confirmed passing, report the exact output and do not claim CI passed.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.32.1 NormReviewResult validation.
