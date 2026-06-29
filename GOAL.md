# v0.32 Goal: NormReviewResult Output Integration

Purpose:

Turn the accepted v0.31 audit layer into a real sidecar output artifact.

Core rule:

NormReviewResult is an audit artifact only.
It is not a proof source.
It does not close obligations.
It does not decide terminal truth.
It must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, or RunInputs.

Required work:

1. Add sidecar artifact output.

Add a stable sidecar artifact path for:

- norm-review-result.json

Update the sidecar artifact path contract.

If the sidecar public output contract shape changes, bump the sidecar contract version.

The sidecar result may expose the artifact path.
The sidecar result must not inline the NormReviewResult body.

2. Emit norm-review-result.json.

During sidecar file execution, write norm-review-result.json under the output directory.

The artifact must be built from compact runtime state only.

Allowed inputs:

- compact task identity
- compact norm profile identity
- compact artifact requirement summary
- compact gate summary
- compact proof summary
- compact trace event ids
- compact source metadata

Forbidden inputs:

- raw evidence body
- raw command output
- raw diff body
- report body
- context bundle body
- host final answer body
- adapter-local state
- RunInputs shape changes

3. Build compact audit data.

Use the existing NormReviewResult contract and builder where possible.

If sidecar runtime does not yet naturally produce every v0.31 field, derive compact deterministic values without changing proof behavior.

Rules:

- proof summary must derive from the terminal proof result
- review status must follow proof summary when proof summary exists
- diagnostics must not override proof summary
- artifact requirement summary must stay compact
- gate summary must stay compact
- trace event ids must be ids only
- no full trace event bodies inside sidecar-result.json

4. Validate the artifact.

Add a strict validator or focused validation tests for norm-review-result.json.

Validation must prove:

- required fields exist
- unknown fields are rejected or not produced
- compact text guards are applied
- raw content carrier fields are absent
- proof summary is compact
- traceEventIds contains ids only
- artifact is metadata-only

5. Preserve proof behavior.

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
- Artifact Requirement Compiler status semantics
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark verdict meaning

6. Update public docs.

Update README only with a short current-behavior note.

The note must say:

- norm-review-result.json is emitted by sidecar runs
- it is an audit artifact
- it is not proof evidence
- verdict.json and ledger.json remain the proof truth surface

Do not add broad architecture rewrites.

7. Tests required.

Add or update focused tests proving:

- sidecar artifact paths include norm-review-result.json
- sidecar output writes norm-review-result.json
- sidecar-result exposes the artifact path but not the body
- norm-review-result.json validates required fields
- norm-review-result.json includes reviewId, taskId, normProfileId, taskIrSummary, artifactRequirementSummary, gateSummary, proofSummary, traceEventIds, status, source
- proof summary controls proof statuses
- diagnostics do not override proof summary
- norm-review-result.json does not contain raw evidence body
- norm-review-result.json does not contain command output
- norm-review-result.json does not contain diff body
- norm-review-result.json does not contain report body
- norm-review-result.json does not contain context bundle body
- norm-review-result.json does not contain host final answer body
- NormReviewResult does not change terminal verdict
- NormReviewResult does not close obligations
- benchmark verdict totals remain unchanged
- cross-domain benchmark still passes

8. Allowed files.

Keep changes focused in:

- GOAL.md
- README.md
- src/contracts
- src/runtime
- src/adapters/sidecar-file
- src/engine
- test/runtime
- test/adapters
- test/contracts
- test/engine
- test/benchmark only if generated artifact assertions need updates

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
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

Then verify GitHub Actions:

gh workflow run CI --ref main
gh run watch
gh run list --limit 5
gh run view

If local checks fail, the milestone is not complete.
If GitHub Actions cannot be confirmed passing, report the exact output and do not claim CI passed.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.32 NormReviewResult sidecar output.
