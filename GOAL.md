# v0.41.4 Goal: Exact Source Type Enum

NormProof v0.41.4 should finish the Norm Source Pack cleanup by enforcing the exact sourceType enum required by v0.41.3.

This milestone is a tiny contract and test repair.

This is not a runtime proof change.

1. Purpose

Replace the remaining mixed sourceType enum with the exact sourceType enum used by the active Norm Source Pack direction.

After this milestone, v0.41.x cleanup should be considered complete unless verification reveals a new issue.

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

3. Required Repair

3.1 Replace sourceType enum with this exact set:

- formal_standard
- official_guideline
- professional_society_statement
- peer_reviewed_paper
- industry_framework
- tool_documentation
- textbook_or_course
- internal_case

Remove these old sourceType values from the contract and tests:

- standard
- authoritative_reference
- regulatory_requirement
- industry_practice
- academic_research
- institutional_policy
- scientific_guideline

3.2 Update tests.

Update the valid sourceType test so it accepts only the exact 8 values.

Add or keep tests proving old values are rejected.

Keep the existing regression tests for:

- legacy authorityLevel rejection
- A0 to A4 rejection
- empty sourceQuality.note rejection
- invalid sourceAuthorityLevel rejection
- invalid sourceQuality status rejection
- source linkage checks
- source-to-gate linkage checks
- raw content sentinel rejection
- structural proof-boundary checks

3.3 Update real source pack if needed.

The current real source cards should remain:

- ASA Statement: professional_society_statement, S1
- FAIR Guiding Principles: peer_reviewed_paper, S2
- IEEE reproducible research source: peer_reviewed_paper, S2, needs_verification

Do not add new sources in this milestone.

3.4 Update versions.

Set Norm Source Pack contract version to 0.41.4.

Set source-pack.json version to 0.41.4.

Set gap-analysis.json version to 0.41.4.

Keep GOAL.md as this v0.41.4 milestone document.

4. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

5. Commit

Commit only after all required repairs are implemented and all verification commands pass.

Use a concise v0.41.4 exact sourceType enum commit message.
