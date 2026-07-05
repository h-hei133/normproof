# Goal: Current Implementation System Map Cleanup

NormProof needs a cleanup pass for the current implementation system map.

This is a documentation and verification task.

This is not a feature version.

Do not assign a new project version number.

The goal is to expand the existing implementation system map so it covers wider sidecar runtime implementation areas that were only summarized in the first system map.

1. Purpose

The current system map already covers the project-development feedback chain and proof boundaries.

This cleanup should add missing wider implementation areas:

- task manifest workflow
- command line workflows
- capture and verification paths
- sidecar file command path
- context bundle implementation
- data-analysis review norm pack
- paper-writing review norm pack
- claim map contract
- citation map contract
- generic claim binding behavior
- norm review result artifact
- feedback-to-norm proposal artifact
- enforcement policy
- repair request behavior
- open obligations summary
- context cost telemetry
- artifact validation metadata

The document should stay current-state only.

2. Required Document Update

Update:

docs/architecture/current-implementation-system-map.md

Add or expand sections for:

- Task manifest workflow
- Command line and file-run workflow
- Capture and verification adapters
- Sidecar file command path
- Context bundle implementation
- Review norm packs
- Claim and citation metadata contracts
- Generic claim binding behavior
- Norm review and advisory artifacts
- Enforcement, repair, and open obligations
- Context cost telemetry and artifact validation

3. Required Accuracy

Use current repository files as source of truth.

Inspect README.md, package scripts, sidecar contracts, runtime files, adapter files, engine files, core files, norm packs, context bundle contracts, claim map contracts, citation map contracts, tests, and tracked benchmark summaries.

The document must distinguish:

- proof-runtime behavior
- contract-level behavior
- adapter-owned input and output behavior
- diagnostics and audit artifacts
- advisory artifacts
- compact context behavior
- review-only norm behavior
- not-implemented behavior

4. Required Coverage Details

The document must explain:

- task.json manifest role
- manifest-based run initialization
- before capture
- after capture
- verification capture
- check run
- legacy workflow support
- no-mutation workflow
- controlled mutation workflow
- sidecar input validation
- sidecar output validation
- stable artifact paths
- process exit code versus proof verdict
- evidence pointer containment and denied path behavior
- lazy evidence content loading
- context bundle blocking-only mode
- context bundle full-cards mode
- raw content exclusion in context bundle
- claim map compact contract
- citation map compact contract
- claim binding to evidence pointers
- data-analysis-review-v0 review-only behavior
- paper-writing-review-v0 review-only behavior
- norm-review-result as audit artifact
- feedback-to-norm-proposal as advisory artifact
- enforcement result as diagnostic and blocking policy output
- open-obligations-summary as diagnostic output
- repair request next-action behavior
- context cost telemetry as approximate deterministic accounting
- artifact validation metadata as contract validation output

5. Boundaries

Do not change product behavior.

Do not change contracts.

Do not change validators.

Do not change runtime behavior.

Do not change adapters.

Do not change fixtures unless a documentation test requires only a document path update.

Do not change benchmark expected totals.

Do not change RunInputs.

Do not change sidecar input shape.

Do not change sidecar result shape.

Do not change verdict semantics.

Do not change ledger semantics.

Do not change proof gap semantics.

Do not change repair request semantics.

Do not add production project-development feedback integration.

Do not add active host loop execution.

Do not add active project-development enforcement.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not introduce user specified reserved terms in file names or file contents.

6. Required Tests

Update focused documentation tests.

Tests should prove:

- the updated document keeps all existing required sections
- the updated document names task manifest workflow
- the updated document names command line and file-run workflow
- the updated document names capture and verification paths
- the updated document names sidecar file command path
- the updated document names context bundle implementation
- the updated document names data-analysis review norm pack
- the updated document names paper-writing review norm pack
- the updated document names claim map contract
- the updated document names citation map contract
- the updated document names generic claim binding behavior
- the updated document names norm review result artifact
- the updated document names feedback-to-norm proposal artifact
- the updated document names enforcement, repair, and open obligations
- the updated document names context cost telemetry and artifact validation metadata
- the document still names proof truth surfaces
- the document still names explicitly not implemented areas
- the document still does not imply metadata artifacts are proof evidence
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup

7. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

8. Commit

Commit only after the document and focused tests are complete and all verification commands pass.

Use a concise documentation cleanup commit message.
