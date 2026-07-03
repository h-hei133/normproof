# v0.43 Goal: Data-analysis Review v1 Design Proposal

NormProof v0.43 should compile the v0.42.1 data-analysis source-backed norm atoms into a proposed data-analysis-review-v1 design.

This milestone creates a metadata-only design proposal.

This is not a runtime proof change.

1. Purpose

Turn the curated data-analysis source pack into a concrete v1 design proposal.

The proposal should define which source-backed norm atoms become candidate obligations, which stay warnings, which require human review, and which can be checked by deterministic evidence later.

This version must not enforce v1 behavior.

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

Do not add active data-analysis-review-v1 enforcement.

Do not let proposal data become proof evidence.

Do not write proposal data into ledger evidenceRegistry or evidenceBindings.

Do not let proposal obligations close current obligations.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Design Artifact

Add a compact metadata-only proposal for data-analysis-review-v1.

Suggested path:

- norm-sources/data-analysis-v0/review-v1-proposal.json

Use a clear schema in TypeScript contract code if needed.

The proposal must include:

- proposalVersion
- sourcePackVersion
- profileId
- status
- proposedObligations
- severityPolicy
- evidenceRequirements
- gateDesign
- humanReviewPolicy
- benchmarkExpansionPlan
- migrationNotes
- noRuntimeProofBehavior

Use proposalVersion 0.43.

Use sourcePackVersion 0.42.1.

Use profileId data-analysis-review-v1.

Use status proposal_only.

Set noRuntimeProofBehavior to true.

4. Proposed Obligations

Create proposed obligations from the v0.42.1 norm atoms.

Each proposed obligation must include:

- id
- normAtomId
- sourceIds
- severity
- rationale
- evidenceRequirementIds
- gateCandidateId
- verifiability
- humanReviewRequired
- currentV0Coverage
- migrationRisk
- benchmarkCaseIdeaIds

Severity values:

- blocking
- warning
- human_review

Verifiability values:

- machine_verifiable
- hybrid
- human_review

Migration risk values:

- low
- medium
- high

Use conservative severity.

Candidate blocking obligations should only be those likely to be deterministic later, such as:

- analysis_task_type_declared
- variable_roles_declared
- tabular_structure_declared
- preprocessing_steps_logged
- validation_design_declared
- claim_to_artifact_traceability

Candidate warning or human review obligations should include:

- data_understanding_completed
- data_quality_dimensions_checked
- feature_transformation_rationale_present
- leakage_risk_checked
- evaluation_metric_matches_task
- statistical_claim_context_declared
- limitations_and_assumptions_declared

5. Evidence Requirements

Define proposed evidence requirements for v1.

Each evidence requirement must include:

- id
- description
- acceptedEvidenceKinds
- deterministicCheckCandidate
- humanReviewNeeded
- currentV0Equivalent

Evidence requirement ids should align with the source pack candidates where possible.

At minimum include:

- analysis_plan
- task_type_declaration
- data_understanding_note
- variable_role_map
- table_structure_note
- data_quality_report
- preprocessing_log
- feature_transformation_log
- validation_design_note
- leakage_check_note
- metric_selection_note
- statistical_claim_context_note
- limitations_note
- assumptions_note
- claim_map
- calculation_artifact

6. Gate Design

Define proposed gates for v1.

Each gate must include:

- id
- obligationId
- gateType
- expectedEvidenceRequirementIds
- failureMode
- repairInstructionTemplate
- enforcementStage

Gate types:

- deterministic_presence
- deterministic_linkage
- hybrid_review
- human_review

Enforcement stages:

- proposed_only
- future_warning
- future_blocking

All v0.43 gates must have enforcementStage proposed_only.

7. Benchmark Expansion Plan

Define benchmark case ideas for v1.

Each benchmark case idea must include:

- id
- targetObligationId
- expectedFutureSeverity
- shouldPassWhen
- shouldFailWhen
- requiredArtifacts
- notes

Do not add active benchmark cases in this milestone unless they are proposal-only fixtures that do not affect current benchmark totals.

8. Migration Notes

Add migration notes explaining:

- v0 remains unchanged
- v1 is proposal-only
- which obligations can be implemented first
- which obligations need human review design first
- which obligations need new deterministic evidence before enforcement
- which benchmark cases should be added before enforcement

9. Required Tests

Add or update tests proving:

- review-v1 proposal validates
- proposalVersion is 0.43
- sourcePackVersion is 0.42.1
- profileId is data-analysis-review-v1
- status is proposal_only
- noRuntimeProofBehavior is true
- every proposed obligation points to an existing v0.42.1 norm atom
- every proposed obligation source id exists in the source pack
- every proposed obligation evidenceRequirementIds exist in the proposal
- every gate points to an existing proposed obligation
- every gate uses enforcementStage proposed_only
- every benchmark case idea points to an existing proposed obligation
- at least 6 proposed obligations are present
- at least 4 proposed blocking obligations are present
- at least 4 warning or human review obligations are present
- proposal ids do not enter ledger evidenceRegistry or evidenceBindings
- proposal ids do not enter context bundle evidenceCards or requiredEvidence fields
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable

10. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

11. Commit

Commit only after all required design work is implemented and all verification commands pass.

Use a concise v0.43 data-analysis-review-v1 proposal commit message.
