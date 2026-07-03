# v0.45 Goal: Project Development Feedback Profile Seed

NormProof v0.45 should add a metadata-only project development feedback profile.

This milestone starts applying the host feedback contract to NormProof project development tasks.

This is not active loop execution.

1. Purpose

Define how project development work can produce structured host feedback before final completion.

This profile should describe common project development obligations, required compact evidence, and feedback templates that can later be used by a host feedback loop.

This version should help NormProof move toward self-development support without changing current proof truth.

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

Do not let feedback profile obligations close current obligations.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Residual Cleanup

Fix the old norm source mock authority mismatch.

The mock source pack in norm source contract tests must not pair sourceType formal_standard with sourceAuthorityLevel S2.

Use S0 for formal_standard, or change the mock sourceType to a type whose expected authority is S2.

Prefer the smallest clear edit.

4. Required Profile Artifact

Add a compact metadata-only project development feedback profile.

Suggested path:

- norm-packs/project-development-v0/feedback-profile.json

The artifact must include:

- profileVersion
- profileId
- domain
- status
- hostFeedbackContractVersion
- noRuntimeProofBehavior
- currentBenchmarkTotalsUnchanged
- obligations
- evidenceRequirements
- feedbackTemplates
- activationPolicy

Use profileVersion 0.45.

Use profileId project-development-feedback-v0.

Use domain project-development.

Use status profile_only.

Use hostFeedbackContractVersion 0.44.1.

Set noRuntimeProofBehavior to true.

Set currentBenchmarkTotalsUnchanged to true.

5. Obligations

Add project development obligations for common NormProof development tasks.

At minimum include:

- goal_understood
- scope_bounded
- changed_files_declared
- contract_impact_checked
- test_plan_declared
- typecheck_evidence_present
- test_evidence_present
- benchmark_evidence_present
- public_artifact_impact_checked
- proof_surface_unchanged_or_declared
- diff_reviewed
- known_notes_reported
- commit_readiness_declared

Each obligation must include:

- id
- severity
- description
- evidenceRequirementIds
- feedbackTemplateIds
- machineCheckCandidate
- humanReviewRequired
- currentEnforcement

Severity values:

- blocking
- warning
- human_review
- info

currentEnforcement must be none for every obligation.

Use blocking only for compact deterministic evidence candidates.

Use warning or human_review for judgment-heavy obligations.

6. Evidence Requirements

Add compact evidence requirements.

At minimum include:

- goal_summary
- scope_note
- changed_files_summary
- contract_impact_note
- test_plan_note
- typecheck_command
- typecheck_exit_code
- test_command
- test_exit_code
- benchmark_command
- benchmark_exit_code
- public_artifact_impact_note
- proof_surface_note
- diff_review_note
- known_notes
- commit_readiness_note

Each evidence requirement must include:

- id
- evidenceKind
- authority
- compactOnly
- rawContentAllowed
- description

compactOnly must be true.

rawContentAllowed must be false.

7. Feedback Templates

Add feedback templates that can produce GateFeedbackPacket items later.

Each template must include:

- id
- obligationId
- severity
- reasonCode
- message
- missingEvidenceIds
- repairInstruction
- resumeHint
- requiresHumanApproval

Templates must be compact.

Templates must not include raw command output, raw file body, raw diff body, final answer body, dataset rows, or paper body.

Include templates for at least:

- missing typecheck evidence
- missing test evidence
- missing benchmark evidence
- undeclared contract impact
- undeclared public artifact impact
- missing proof surface note
- missing known notes
- commit readiness not declared

8. Activation Policy

Add activationPolicy explaining:

- this profile is metadata-only
- no active project-development enforcement exists in this milestone
- future use requires explicit host feedback loop integration
- future use requires compact evidence pointers, not raw content
- current benchmark totals remain unchanged

9. Required Contract Support

Add a parser or validator for the project development feedback profile.

Keep it compact.

Export it from the central contracts index only if that matches existing contract organization.

The validator must reject:

- unknown top-level fields
- unknown obligation fields
- unknown evidence requirement fields
- unknown feedback template fields
- unknown severity values
- currentEnforcement values other than none
- noRuntimeProofBehavior values other than true
- currentBenchmarkTotalsUnchanged values other than true
- rawContentAllowed values other than false
- compactOnly values other than true
- feedback template evidence ids that do not exist
- feedback template obligation ids that do not exist
- obligation evidenceRequirementIds that do not exist
- obligation feedbackTemplateIds that do not exist
- duplicate ids
- raw content sentinel strings

10. Required Tests

Add or update tests proving:

- old mock authority mismatch is fixed
- project development feedback profile validates
- profileVersion is 0.45
- profileId is project-development-feedback-v0
- domain is project-development
- status is profile_only
- hostFeedbackContractVersion is 0.44.1
- noRuntimeProofBehavior is true
- currentBenchmarkTotalsUnchanged is true
- every obligation currentEnforcement is none
- every obligation evidenceRequirementIds exists
- every obligation feedbackTemplateIds exists
- every feedback template obligationId exists
- every feedback template missingEvidenceIds exists
- every evidence requirement is compactOnly true
- every evidence requirement rawContentAllowed false
- raw content sentinel strings are rejected
- profile ids do not enter ledger evidenceRegistry or evidenceBindings
- profile ids do not enter context bundle evidenceCards or requiredEvidence fields
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable

11. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

12. Commit

Commit only after all required profile work is implemented and all verification commands pass.

Use a concise v0.45 project development feedback profile commit message.
