# v0.41 Goal: Data-analysis Norm Source Pack v0

NormProof v0.41 should establish a data-analysis Norm Source Pack v0.

This milestone is not a runtime proof change.

The goal is to create a compact, auditable source asset that explains where data-analysis norms come from and how they can become future NormProof norm atoms, evidence requirements, gate candidates, verifier candidates, and benchmark case ideas.

1. Core Purpose

Build a curated data-analysis norm source pack that contains:

- source cards
- norm atoms
- source-to-gate mapping
- gap analysis against current data-analysis-review-v0
- contract validators
- focused tests

The pack must help future versions upgrade data-analysis-review-v0 without relying on subjective rule invention.

2. Hard Boundaries

Do not change RunInputs.

Do not change sidecar input shape.

Do not change sidecar result shape.

Do not change verdict semantics.

Do not change ledger semantics.

Do not change proof gap semantics.

Do not change repair request semantics.

Do not change benchmark expected totals.

Do not change data-analysis-review-v0 proof behavior.

Do not add a runtime verifier.

Do not add a new norm pack version that affects current benchmark behavior.

Do not let source pack data become proof evidence.

Do not write source pack data into ledger evidenceRegistry or evidenceBindings.

Do not let source cards, norm atoms, or source-to-gate mapping close obligations.

Do not add a server, daemon, database, UI, or network service.

Do not add heavy dependencies.

Do not add files or content that violate user specified banned wording constraints.

3. Source Pack Scope

Focus only on data-analysis.

Create a small v0 pack with a curated set of authoritative public sources.

Prefer sources that can support at least one of:

- data-analysis process stages
- data quality checks
- tabular data structure
- dataset metadata and provenance
- reproducible analysis
- statistical practice
- model evaluation
- claim-to-evidence traceability
- limitations and assumptions

Each accepted source must map to at least one norm atom, evidence requirement candidate, gate candidate, verifier candidate, or benchmark case idea.

Reject sources that only provide generic advice and cannot be converted into NormProof design assets.

4. Required Data Structures

Add contract definitions and validators for:

Source card:

- id
- title
- sourceType
- authorityLevel
- maintainerOrAuthor
- locator
- domainScope
- coveredStages
- acceptedUse
- limitations
- inclusionReason

Norm atom:

- id
- domain
- sourceIds
- stage
- statement
- appliesTo
- doesNotApplyTo
- evidenceRequirementCandidates
- verifiability
- humanReviewRequired
- gateCandidateIds
- benchmarkCaseIdeaIds
- currentPackGap

Source-to-gate map entry:

- sourceId
- normAtomIds
- evidenceRequirementCandidateIds
- gateCandidateIds
- verifierCandidateIds
- benchmarkCaseIdeaIds
- currentPackGap

Use compact metadata only.

Do not include long copied source text.

Do not include raw report bodies.

Do not include raw dataset content.

Do not include raw command output.

5. Suggested Files

Keep the implementation small and localized.

Suggested areas:

- src/contracts/norm-sources
- norm-sources/data-analysis-v0
- test/contracts
- test/fixtures/norm-sources
- README.md only if concise documentation is useful
- GOAL.md

Use clearer names if existing project conventions point to a better location.

6. Required Tests

Add tests proving:

- valid source cards are accepted
- unknown fields are rejected
- duplicate ids are rejected
- empty ids and empty required strings are rejected
- invalid authority levels are rejected
- invalid verifiability values are rejected
- missing source linkage in norm atoms is rejected
- source-to-gate map entries cannot point to missing source ids
- source-to-gate map entries cannot point to missing norm atom ids
- accepted sources must connect to at least one usable design asset
- raw content sentinels are rejected
- source pack data is compact metadata only
- source pack data is not written into ledger evidenceRegistry
- source pack data is not written into ledger evidenceBindings
- benchmark totals remain stable

7. Gap Analysis

Add a concise data-analysis gap analysis.

It should explain:

- what current data-analysis-review-v0 already covers
- which source-backed norm atoms are not yet represented
- which gaps are candidates for a future data-analysis norm pack upgrade
- which candidates are machine-verifiable
- which candidates require human review
- which benchmark cases should be added later

Keep it concise and tied to the source pack data.

8. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

9. Commit

If and only if all requirements are implemented and all checks pass, commit the work with a concise v0.41 message.
