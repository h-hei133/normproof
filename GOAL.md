Project Milestone: v0.27.1 - Cross-domain Benchmark Assertion Hardening

1. Purpose

v0.27.1 must tighten the cross-domain benchmark assertions without adding new product scope.

This is a narrow cleanup milestone.

Do not add a new domain.

Do not add a new norm pack.

Do not add host adapters.

Do not build an agent loop.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- cross-domain benchmark still covers 23 cases
- software domain still has 6 cases
- data analysis review domain still has 8 cases
- paper writing review domain still has 9 cases
- software benchmark verdict counts remain 2 proven, 3 not_proven, 1 failed
- cross-domain benchmark still uses the public sidecar file contract
- context bundle not proof source is checked through actual output shape or artifact derivation signals, not only hardcoded as false
- sidecar result metadata-only check is a dedicated helper
- sidecar result metadata-only helper checks all forbidden raw body sentinels
- raw content exclusion checks sidecar-result.json and context-bundle.json separately
- requested claim ids are asserted when claim proof gaps exist
- at least one data analysis claim-gap case is checked for requested claim ids
- at least one paper writing claim-gap case is checked for requested claim ids
- final answer alone remains not_proven across domains
- missing proof remains not_proven across domains
- benchmark summary remains compact metadata only
- no raw dataset body, paper body, source body, review note body, command output, diff body, host final answer body, report body, or full bundle body is copied into summary.json
- report.md remains a projection of summary.json
- all required checks pass

3. Assertion Hardening

Strengthen these benchmark checks:

- contextBundleUsedAsProof
- sidecarResultMetadataOnly
- rawContentExcluded
- requestedClaimIds

Do not create broad new abstractions.

Do not change core proof logic.

Do not change existing norm pack behavior.

Prefer small local helpers in the cross-domain benchmark runner.

4. Context Bundle Check

Replace the hardcoded contextBundleUsedAsProof false with a real check.

The check should confirm:

- verdict status comes from verdict or ledger artifacts
- context bundle is treated only as projection data
- benchmark does not use context bundle to decide actualStatus
- context bundle is never counted as proof evidence

If the current artifact model lacks a direct field for this, implement a conservative local helper that checks the benchmark code path and stored case result shape.

Document this briefly in comments.

5. Sidecar Metadata Check

Create a dedicated helper for sidecar-result.json metadata-only checks.

It must reject all known forbidden raw body sentinels, including:

- raw dataset body sentinel
- raw paper body sentinel
- raw source snippet sentinel
- raw review note sentinel
- raw command output sentinel
- raw diff body sentinel
- host final answer body sentinel
- full report body sentinel
- full bundle body sentinel

Keep the helper compact.

Do not copy raw artifact text into summary.json.

6. Raw Content Checks

Keep raw content checks separated by artifact:

- sidecar-result.json
- context-bundle.json

The case result may store:

- sidecarResultMetadataOnly
- contextBundleMetadataOnly
- rawContentExcluded

rawContentExcluded should be true only when both compact artifacts pass.

7. Claim Id Assertions

Update tests so claim id checks are meaningful.

Required behavior:

- if claimGapCount is greater than zero, requestedClaimIds must not be empty
- at least one data analysis claim-gap case must have requestedClaimIds
- at least one paper writing claim-gap case must have requestedClaimIds
- requestedClaimIds must be compact ids, not raw claim text
- requestedClaimIds must appear only as metadata

8. Tests Required

Add or update tests proving:

- cross-domain benchmark still loads 23 cases
- per-domain case counts stay fixed
- expected status equals actual status for every case
- software verdict counts stay fixed
- final-answer-only cases are not_proven
- sidecar-result.json metadata-only helper catches forbidden raw body text
- context-bundle.json metadata-only helper catches forbidden raw body text
- rawContentExcluded requires both artifact checks to pass
- contextBundleUsedAsProof is not a hardcoded placeholder
- claimGapCount greater than zero requires requestedClaimIds
- data analysis claim-gap case records requestedClaimIds
- paper writing claim-gap case records requestedClaimIds
- summary.json stores compact metadata only
- report.md is generated from summary data

9. Documentation

Update README only if needed.

Keep documentation concise.

Do not edit archived or historical planning docs.

10. Structure Rules

Allowed areas:

- test/benchmark
- README.md only if needed
- GOAL.md

Do not change source proof logic unless a test proves it is required.

Do not edit norm packs.

Do not edit old fixture artifacts.

Do not add new root-level folders.

Do not add files or content containing the user specified banned terms.

11. Scope Limits

Do not add new benchmark cases unless strictly necessary.

Do not add a new domain.

Do not add a new norm pack.

Do not add host adapters.

Do not add external literature search.

Do not verify citation truth against the outside world.

Do not verify novelty against the outside world.

Do not write papers.

Do not perform data analysis.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not build an agent loop.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

12. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

13. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.27.1 benchmark assertion hardening.
