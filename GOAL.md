# v0.46 Goal: Project Development Feedback Packet Fixture

NormProof v0.46 should add a metadata-only project development feedback packet fixture.

This milestone shows how the v0.45 project development feedback profile can shape a host-facing repair packet.

This is not active loop execution.

1. Purpose

Create a concrete example of an in-progress project development task where required verification evidence is missing and NormProof returns structured feedback before final completion.

This version should connect:

- project development feedback profile
- host step request
- gate feedback packet
- repair instructions
- resume policy

The fixture should demonstrate the intended control flow without adding active runtime behavior.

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

Do not add active host loop execution.

Do not add active runtime verifier behavior.

Do not add active project-development enforcement.

Do not let feedback packet fixture metadata become proof evidence.

Do not write feedback packet fixture metadata into ledger evidenceRegistry or evidenceBindings.

Do not let feedback packet fixture obligations, templates, or repair ids close current obligations.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Fixture

Add a compact metadata-only fixture.

Suggested path:

- test/fixtures/project-development-feedback/missing-verification-evidence-packet.json

The fixture must include:

- fixtureVersion
- fixtureId
- profileId
- profileVersion
- hostFeedbackContractVersion
- noRuntimeProofBehavior
- currentBenchmarkTotalsUnchanged
- sourceTemplateIds
- hostStepRequest
- gateFeedbackPacket

Use fixtureVersion 0.46.

Use fixtureId project-development-missing-verification-evidence.

Use profileId project-development-feedback-v0.

Use profileVersion 0.45.

Use hostFeedbackContractVersion 0.44.1.

Set noRuntimeProofBehavior to true.

Set currentBenchmarkTotalsUnchanged to true.

4. Required Scenario

The fixture must model this scenario:

- host made a partial project development claim
- changed files are present
- typecheck evidence is missing
- test evidence is missing
- benchmark evidence is missing
- final completion is not allowed yet
- host is told what compact evidence to provide before retry

The hostStepRequest must validate with the existing host feedback contract.

The gateFeedbackPacket must validate with the existing host feedback contract.

The gateFeedbackPacket must have:

- status repair_required
- noRuntimeProofBehavior true
- loopState.canFinalize false
- at least three blocking open feedback items
- one item for missing typecheck evidence
- one item for missing test evidence
- one item for missing benchmark evidence
- repair instructions for every blocking open item
- resumePolicy.requiredEvidenceBeforeRetry containing all missing verification evidence ids

5. Profile Linkage

The fixture must link back to the v0.45 profile.

Each sourceTemplateId must exist in the project development feedback profile.

Each feedback item reasonCode should match the linked profile feedback template reasonCode.

Each feedback item obligationId should match the linked profile feedback template obligationId.

Each feedback item severity should match the linked profile feedback template severity.

Each feedback item missingEvidenceIds should match or be a subset of the linked profile feedback template missingEvidenceIds.

Each repair instruction expectedEvidenceIds should match the feedback item missingEvidenceIds.

6. Required Test Support

Add tests for the fixture.

Tests must prove:

- project development feedback profile still validates
- fixture validates as metadata-only
- fixtureVersion is 0.46
- profileVersion is 0.45
- hostFeedbackContractVersion is 0.44.1
- hostStepRequest validates with validateHostStepRequest
- gateFeedbackPacket validates with validateGateFeedbackPacket
- gateFeedbackPacket status is repair_required
- gateFeedbackPacket loopState.canFinalize is false
- all blocking open feedback items have repair instructions
- all sourceTemplateIds exist in the project development feedback profile
- feedback items align with their source feedback templates
- repair instruction expectedEvidenceIds align with missingEvidenceIds
- resumePolicy.requiredEvidenceBeforeRetry contains the required missing evidence ids
- fixture ids do not enter ledger evidenceRegistry or evidenceBindings
- fixture ids do not enter context bundle evidenceCards or requiredEvidence fields
- no contract test imports or runs benchmark runners as hidden setup
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable

7. Optional Pure Helper

If useful, add a small pure test helper for fixture validation.

Do not add runtime execution.

Do not add file scanning behavior outside tests.

Do not add an active packet generator.

8. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

9. Commit

Commit only after all required fixture work is implemented and all verification commands pass.

Use a concise v0.46 project development feedback packet fixture commit message.
