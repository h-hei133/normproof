# v0.41.3 Goal: Norm Source Final Cleanup

NormProof v0.41.3 should finish the remaining Norm Source Pack cleanup before any source expansion work.

This milestone fixes the exact source type enum, active milestone documentation, source authority calibration, and missing regression tests.

This is not a runtime proof change.

1. Purpose

Make the data-analysis Norm Source Pack contract precise and stable enough to use as the base for future data-analysis source expansion.

This version must close the remaining issues from v0.41.2.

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

3. Required Repairs

3.1 Use exact sourceType enum.

Replace the current sourceType enum with this exact set:

- formal_standard
- official_guideline
- professional_society_statement
- peer_reviewed_paper
- industry_framework
- tool_documentation
- textbook_or_course
- internal_case

Reject old sourceType values.

Update all real source cards and tests.

Suggested migration:

- ASA Statement on Statistical Significance and P-Values: professional_society_statement
- FAIR Guiding Principles: peer_reviewed_paper
- IEEE reproducible research source: peer_reviewed_paper if kept, with needs_verification quality status

3.2 Calibrate sourceAuthorityLevel.

Keep S0 to S4.

Apply the intended meaning consistently:

- S0: formal standard or formal specification
- S1: professional society statement or official guideline
- S2: peer-reviewed methodology paper
- S3: widely used industry framework or tool documentation
- S4: internal project case or curated empirical case

Update real source cards where needed.

Suggested calibration:

- ASA Statement: S1
- FAIR Guiding Principles: S2
- IEEE reproducible research source: S2 only if kept as peer-reviewed paper, otherwise use the closest correct level with needs_verification note

3.3 Keep sourceQuality object.

Keep sourceQuality shape:

- status
- note

Allowed status values:

- verified
- needs_verification
- provisional

Require non-empty compact note.

Keep IEEE source as needs_verification unless title and locator are verified in this task.

3.4 Update versions.

Set Norm Source Pack contract version to 0.41.3.

Set source-pack.json version to 0.41.3.

Set gap-analysis.json version to 0.41.3.

Keep GOAL.md as this v0.41.3 milestone document.

3.5 Add missing regression tests.

Add explicit tests proving:

- legacy authorityLevel is rejected as unknown
- A0, A1, A2, A3, and A4 are rejected for sourceAuthorityLevel
- empty sourceQuality.note is rejected
- old sourceType values are rejected
- every exact sourceType value is accepted
- valid source packs using sourceAuthorityLevel are accepted
- invalid sourceAuthorityLevel is rejected
- invalid sourceQuality status is rejected
- source linkage checks still work
- source-to-gate linkage checks still work
- raw content sentinels are rejected

3.6 Strengthen proof-boundary test.

Parse generated ledger.json and context-bundle.json as JSON.

Check source pack ids are absent from proof evidence surfaces by structure, not only by raw text search.

At minimum check:

- ledger evidenceRegistry
- ledger evidenceBindings
- ledger proof gap required evidence fields if present
- context bundle required evidence fields if present

Prefer checking all generated cross-domain data-analysis-review cases if this is simple.

Keep benchmark total assertions unchanged.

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

Use a concise v0.41.3 final cleanup commit message.
