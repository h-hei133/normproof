# v0.42.1 Goal: Data-analysis Source Curation Cleanup

NormProof v0.42.1 should clean up the v0.42 data-analysis source expansion before any further source growth.

This milestone improves source authority consistency, source quality notes, proof-boundary coverage, and statistical claim coverage.

This is not a runtime proof change.

1. Purpose

Make the expanded data-analysis Norm Source Pack more reliable as a source-backed design base.

This version should fix curation quality issues found after v0.42 review.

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

3. Required Cleanup

3.1 Calibrate sourceAuthorityLevel.

Use this mapping consistently:

- formal_standard: S0
- official_guideline: S1
- professional_society_statement: S1
- peer_reviewed_paper: S2
- industry_framework: S3
- tool_documentation: S3
- textbook_or_course: S3
- internal_case: S4

Update source-pack.json where needed.

Add a test proving every real source card follows this mapping.

3.2 Clean sourceQuality notes.

Every sourceQuality note must be compact, specific, and explain why the source status is assigned.

Do not use vague notes that only say stable locator or public provenance.

For verified sources, the note should mention the concrete basis for verification, such as official standards catalog, named professional society, journal DOI, W3C public technical report, maintained tool documentation, or named textbook authors.

For needs_verification sources, the note must clearly state what is not yet confirmed.

3.3 Recheck CRISP-DM source quality.

If the CRISP-DM locator cannot be treated as a durable primary or official source inside this task, mark it as needs_verification.

Keep the source if useful, but do not overstate its quality.

3.4 Restore statistical claim context coverage.

Add or restore a source-backed norm atom for ASA p-value interpretation.

Suggested atom id:

- statistical_claim_context_declared

It should cover statistical claim context such as effect size, uncertainty, assumptions, and interpretation boundaries.

Connect it to ASA and map it to evidence, gate, and benchmark candidates.

Keep limitations_and_assumptions_declared if still useful.

3.5 Strengthen proof-boundary tests.

Update proof-boundary tests to check all generated cross-domain data-analysis-review cases if practical.

At minimum, dynamically find generated data-analysis-review artifact directories and check each one.

Parse ledger.json and context-bundle.json as JSON.

Check source pack ids and norm atom ids do not appear in:

- ledger evidenceRegistry
- ledger evidenceBindings
- context bundle evidenceCards
- context bundle requiredEvidence fields

3.6 Update gap analysis.

Set gap-analysis.json version to 0.42.1.

Update it to include the statistical claim context atom.

Keep noRuntimeProofBehavior true.

Keep it compact.

3.7 Update data version.

Set source-pack.json version to 0.42.1.

Keep contract version unchanged unless contract shape changes.

Keep GOAL.md as this v0.42.1 milestone document.

4. Required Tests

Add or update tests proving:

- real source-pack.json validates
- source-pack.json version is 0.42.1
- source card count remains at least 8
- norm atom count remains at least 13
- every source card follows the sourceType to sourceAuthorityLevel mapping
- every sourceQuality note is non-empty and compact
- CRISP-DM is not over-marked verified unless its note explains durable source basis
- statistical_claim_context_declared exists and maps to ASA
- every source card connects to at least one design asset
- every norm atom links to existing source ids
- every source-to-gate map entry points only to existing source ids and norm atom ids
- old sourceType values remain rejected
- raw content sentinels remain rejected
- source pack ids remain absent from proof evidence surfaces across generated data-analysis-review cases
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

Use a concise v0.42.1 data-analysis source curation cleanup commit message.
