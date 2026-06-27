Project Milestone: v0.27 - Cross-domain Review Benchmark

1. Purpose

v0.27 must add a clean cross-domain review benchmark that proves NormProof behaves consistently across software, data analysis review, and paper writing review.

This milestone evaluates existing proof behavior.

Do not add a new domain.

Do not add host adapters.

Do not build an agent loop.

Do not add automatic repair execution.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- cross-domain benchmark exists
- benchmark covers software, data analysis review, and paper writing review
- benchmark uses public sidecar file contract
- benchmark records per-domain verdict counts
- benchmark records expected versus actual verdict status
- benchmark records terminal blocking proof gap counts
- benchmark records concrete requested evidence names
- benchmark records affected claim ids when claim proof gaps exist
- benchmark records raw content exclusion checks
- benchmark records repair usefulness metrics
- benchmark proves missing proof remains not_proven across domains
- benchmark proves final answer alone is not proof across domains
- benchmark proves context-bundle.json is not a proof source
- benchmark proves sidecar-result.json remains metadata-only
- software benchmark verdict counts remain 2 proven, 3 not_proven, 1 failed
- existing data analysis review fixtures still pass
- existing paper writing review fixtures still pass
- project structure remains clean and isolated
- all required checks pass

3. Benchmark Scope

Create a cross-domain benchmark under a clean benchmark area.

Suggested structure:

- test/benchmark/cross-domain
- test/benchmark/cross-domain/summary.json
- test/benchmark/cross-domain/report.md

The benchmark must include:

- existing software benchmark cases
- data analysis review cases
- paper writing review cases

Do not duplicate large fixture bodies.

Prefer reusing existing fixture directories and sidecar inputs.

4. Required Metrics

The cross-domain benchmark summary must include:

- totalCaseCount
- domainCounts
- provenCount
- notProvenCount
- failedCount
- falseCompleteCaughtCount
- missingProofSurfacedCount
- failedVerificationSurfacedCount
- rawContentExcludedCount
- contextBundleNotProofSourceCount
- sidecarMetadataOnlyCount
- repairUsefulness

Each case record must include:

- id
- domain
- normProfile
- expectedStatus
- actualStatus
- publicSidecarExitCode
- proofGapCount
- terminalBlockingGapCount
- proofGapKinds
- requestedEvidence
- requestedClaimIds
- claimGapCount
- hostFinalAnswerAcceptedAsProof
- rawContentExcluded
- contextBundleUsedAsProof
- sidecarResultMetadataOnly
- manualCorrectionNeeded

5. Required Domains

Software domain:

- reuse existing software benchmark cases
- keep existing verdict counts stable
- do not change software fixtures unless required by a failing test

Data analysis review domain:

- include existing data-analysis-review-v0 cases
- cover sufficient review
- cover missing dataset declaration
- cover missing data dictionary
- cover missing value policy
- cover unsupported numeric claim
- cover unsupported causal claim
- cover final-answer-only
- cover analysis-report-only

Paper writing review domain:

- include existing paper-writing-review-v0 cases
- cover sufficient review
- cover missing claim map
- cover citation unbound
- cover citation list only
- cover unsupported major claim
- cover missing limitations
- cover novelty claim unproven
- cover final-answer-only
- cover paper-draft-only

6. Raw Content Rules

The benchmark must check compact artifacts for raw content leakage.

At minimum check:

- sidecar-result.json
- context-bundle.json

They must not contain:

- raw dataset content
- raw paper body
- raw source snippet body
- raw review note body
- raw command output
- raw diff body
- host final answer body
- full report body
- full context bundle body

Do not copy raw evidence into benchmark summary.

Only store compact metadata and boolean checks.

7. Proof Rules

The benchmark must prove these behaviors across domains:

- final answer alone is not proof
- missing deterministic evidence becomes not_proven
- unsupported claims remain not_proven
- claim ids survive into ledger and context bundle when claim proof gaps exist
- next action requests concrete missing evidence
- context bundle is a projection, not a proof source
- sidecar result is metadata, not raw evidence storage

8. Project Structure Rules

Keep the project structure clean.

Allowed areas:

- test/benchmark
- test/fixtures only if a fixture is strictly required
- src only if benchmark runner needs small reusable helpers
- README.md only for concise benchmark documentation
- package.json only if adding a script is necessary
- GOAL.md

Do not scatter benchmark logic across unrelated files.

Do not add new root-level folders.

Do not edit archived or historical planning docs.

Do not change old fixture artifacts unless required by a failing test.

Do not add files or content containing the user specified banned terms.

9. Scope Limits

Do not add a new norm pack.

Do not add a new domain.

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

10. Tests Required

Add or update tests proving:

- cross-domain benchmark runner loads all intended cases
- cross-domain benchmark writes summary.json
- cross-domain benchmark writes report.md
- per-domain counts are recorded
- expected versus actual verdict status is recorded
- requested evidence names are concrete
- requested claim ids are recorded when claim gaps exist
- raw content exclusion is checked
- final answer alone is not proof across domains
- context bundle is not a proof source
- sidecar result remains metadata-only
- software benchmark counts remain stable
- data analysis review fixtures still pass
- paper writing review fixtures still pass

11. Documentation

Update README briefly if needed.

Document:

- cross-domain benchmark purpose
- included domains
- summary artifact path
- report artifact path
- raw content exclusion checks
- proof behavior checked across domains

Keep documentation concise.

12. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- git diff --check
- git diff --cached --check

If a new benchmark command is added, run it too.

All commands must pass.

If any command fails, the milestone is not complete.

13. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.27 cross-domain review benchmark.
