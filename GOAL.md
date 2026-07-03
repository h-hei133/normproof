# v0.42 Goal: Data-analysis Source Expansion

NormProof v0.42 should expand the data-analysis Norm Source Pack from a small seed into a stronger source-backed design base.

This milestone expands metadata, norm atoms, mappings, and gap analysis only.

This is not a runtime proof change.

1. Purpose

Add a compact set of authoritative data-analysis sources that cover the missing parts of the data-analysis workflow.

The goal is to make future data-analysis Norm Pack upgrades source-backed instead of opinion-backed.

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

Do not add runtime verifier behavior.

Do not add a new norm pack version that affects current benchmark behavior.

Do not let source pack data become proof evidence.

Do not write source pack data into ledger evidenceRegistry or evidenceBindings.

Do not let source cards, norm atoms, or source-to-gate mapping close obligations.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Expansion

3.1 Add source cards.

Expand norm-sources/data-analysis-v0/source-pack.json with compact source cards for the following areas:

- data-analysis process model
- data mining process model
- tabular data structure
- data quality dimensions
- web data metadata and provenance
- validation split and data leakage
- model evaluation metric selection
- feature engineering and transformation traceability
- limitations and assumption reporting

Prefer stable public sources with clear author, locator, scope, and sourceQuality note.

Use the existing sourceType enum only:

- formal_standard
- official_guideline
- professional_society_statement
- peer_reviewed_paper
- industry_framework
- tool_documentation
- textbook_or_course
- internal_case

Use sourceAuthorityLevel S0 to S4 consistently.

Keep each source card compact.

Do not copy long source text.

3.2 Add norm atoms.

Add source-backed norm atoms for at least these gaps:

- analysis_task_type_declared
- data_understanding_completed
- variable_roles_declared
- tabular_structure_declared
- data_quality_dimensions_checked
- preprocessing_steps_logged
- feature_transformation_rationale_present
- validation_design_declared
- leakage_risk_checked
- evaluation_metric_matches_task
- limitations_and_assumptions_declared
- claim_to_artifact_traceability

Each norm atom must include:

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

3.3 Expand source-to-gate mapping.

Every new source card must map to at least one usable design asset.

Every new norm atom must be connected to at least one source.

Every gate candidate id must be compact and stable.

Every benchmark case idea id must be compact and stable.

3.4 Update gap analysis.

Update norm-sources/data-analysis-v0/gap-analysis.json.

It must explain:

- what current data-analysis-review-v0 covers
- which new source-backed norm atoms are not yet represented
- which gaps are future blocking gate candidates
- which gaps should stay warning or human review
- which evidence candidates should be considered in a later Norm Pack upgrade
- which benchmark cases should be added later

Keep it compact.

State clearly that v0.42 implements no new obligations and no runtime proof behavior.

3.5 Update versions.

Set Norm Source Pack contract version to 0.42 only if contract validation shape changes.

If contract shape does not change, keep the contract version unchanged.

Set source-pack.json version to 0.42.

Set gap-analysis.json version to 0.42.

Keep GOAL.md as this v0.42 milestone document.

4. Required Tests

Add or update tests proving:

- real expanded source-pack.json validates
- source card count is at least 8
- norm atom count is at least 12
- every source card has a compact sourceQuality note
- every source card connects to at least one design asset
- every norm atom links to existing source ids
- every source-to-gate map entry points only to existing source ids and norm atom ids
- old sourceType values remain rejected
- raw content sentinels remain rejected
- source pack ids remain absent from proof evidence surfaces
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable

5. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

6. Commit

Commit only after all required expansion is implemented and all verification commands pass.

Use a concise v0.42 data-analysis source expansion commit message.
