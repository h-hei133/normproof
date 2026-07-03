# v0.45.1 Goal: Project Development Feedback Profile Cleanup

NormProof v0.45.1 should tighten the v0.45 project development feedback profile boundaries.

This milestone is a cleanup patch.

This is not active loop execution.

1. Purpose

Make the project development feedback profile safer before any feedback packet fixture work.

This version should close remaining validation and proof-surface gaps from v0.45.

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

Do not let feedback profile metadata become proof evidence.

Do not write feedback profile metadata into ledger evidenceRegistry or evidenceBindings.

Do not let feedback profile obligations or templates close current obligations.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Cleanup

3.1 Keep profile behavior metadata-only.

Do not change profileVersion unless the profile artifact shape changes.

Expected profileVersion remains 0.45.

Do not change hostFeedbackContractVersion.

Expected hostFeedbackContractVersion remains 0.44.1.

Do not change HOST_FEEDBACK_CONTRACT_VERSION.

Expected HOST_FEEDBACK_CONTRACT_VERSION remains 0.44.1.

3.2 Add feedback template proof-surface exclusion.

Update project development feedback profile proof-surface tests so forbidden ids include:

- profileId
- obligation ids
- evidence requirement ids
- feedback template ids

Verify none of these ids appear in:

- ledger evidenceRegistry item ids
- ledger evidenceBindings evidence ids
- context bundle evidenceCards
- context bundle requiredEvidence fields

Use existing generated benchmark artifacts only.

Do not generate benchmark artifacts as a hidden fallback inside contract tests.

3.3 Add template severity linkage validation.

The project development feedback profile validator must reject a feedback template when its severity does not match the severity of its target obligation.

Add a focused negative test for this rule.

3.4 Process-only document cleanup.

Remove process-only Superpowers draft files added in v0.45 unless they are part of an established project convention.

Files to review:

- docs/superpowers/specs/2026-07-03-project-development-feedback-profile-design.md
- docs/superpowers/plans/2026-07-03-project-development-feedback-profile-plan.md

Prefer removing them if they are only temporary development notes.

Do not remove user-facing architecture or contract documentation.

4. Required Tests

Add or update tests proving:

- project development feedback profile validates
- profileVersion remains 0.45
- hostFeedbackContractVersion remains 0.44.1
- HOST_FEEDBACK_CONTRACT_VERSION remains 0.44.1
- every feedback template obligationId exists
- every feedback template missingEvidenceIds exists
- every feedback template severity matches its target obligation severity
- severity mismatch is rejected
- feedback template ids are included in proof-surface exclusion tests
- profile id, obligation ids, evidence requirement ids, and feedback template ids do not enter ledger evidenceRegistry or evidenceBindings
- profile id, obligation ids, evidence requirement ids, and feedback template ids do not enter context bundle evidenceCards or requiredEvidence fields
- no contract test imports or runs benchmark runners as hidden setup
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

Commit only after all required cleanup is implemented and all verification commands pass.

Use a concise v0.45.1 project development feedback profile cleanup commit message.
