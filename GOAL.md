Project Milestone: v0.25 - Cross-domain Claim Binding Runtime

1. Purpose

v0.25 must extract claim binding into a clean cross-domain runtime capability.

This milestone must make claim proof reusable across data analysis review and future review norm packs.

This is not a new domain milestone.

Do not add paper writing review yet.

Do not add host adapters.

Do not build an agent loop.

Do not change proof semantics.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- generic claim map contract exists
- generic claim binding runtime exists
- data-analysis-review-v0 uses generic claim binding instead of private claim logic
- claim-level proof gaps preserve claim id and concrete missing evidence ids
- ledger can expose compact claim binding records
- context bundle can expose compact claim cards
- next action requested evidence remains concrete and specific
- repair plan validation accepts all current ProofGapKind values
- old data analysis review fixtures still pass or are deterministically updated
- software benchmark verdict counts remain 2 proven, 3 not_proven, 1 failed
- sidecar-result.json remains metadata-only
- context-bundle.json remains artifact-only and not proof source
- no raw dataset content, report body, command output, diff content, or host final answer body is copied into compact artifacts
- all required checks pass

3. Claim Map Contract

Add a generic claim map contract in a clean contract module.

The contract must support:

- version
- claims

Each claim must support:

- id
- text
- claimType
- domain
- requiredEvidenceIds
- providedEvidenceIds
- supportStatus

Optional fields may include:

- causal
- citationIds
- artifactIds
- riskTags
- limitationRequired

Rules:

- unknown fields must be rejected unless the existing project contract style requires compatibility
- raw content carrier fields must be rejected
- long claim text must not be used as proof
- claim text alone cannot satisfy a blocking obligation
- supportStatus alone cannot prove a claim without required evidence
- final answer text cannot prove a claim

4. Claim Binding Runtime

Add a generic runtime module for claim binding.

It must:

- load compact claim map evidence through existing evidence reader rules
- validate claim map shape
- bind claims to required and provided evidence ids
- classify unsupported claims
- classify missing claim evidence
- classify unsupported causal claims
- produce claim-level proof gaps
- preserve claim id
- preserve concrete missing evidence ids
- avoid raw evidence content
- avoid domain-specific logic in core runtime

It must not:

- perform data analysis
- calculate results
- verify external citations
- judge claim truth by model opinion
- close blocking obligations from report text
- close blocking obligations from final answer text

5. Ledger Claim Binding Records

Add compact claim binding records to ledger output if needed.

The records must be metadata only.

Each record should include:

- claimId
- claimType
- domain
- supportStatus
- requiredEvidenceIds
- providedEvidenceIds
- missingEvidenceIds
- bindingStatus
- proofGapIds or linked obligation ids

Do not store raw claim evidence content.

Do not store raw dataset content.

Do not store long paper or report bodies.

6. Context Bundle Claim Cards

Add compact claim cards to context bundle output if needed.

Each claim card should include:

- claimId
- claimType
- domain
- supportStatus
- requiredEvidence
- missingEvidence
- linkedObligationIds
- terminalBlocking

Claim cards must be compact.

Claim cards must not carry raw evidence content.

Claim cards must not become proof sources.

Context bundle validation must reject raw content carrier fields.

7. Data Analysis Migration

Refactor data-analysis-review-v0 to use the generic claim binding runtime.

Keep the data analysis norm pack isolated.

Do not add new data analysis review rules unless required by the migration.

Existing review behavior must remain stable:

- sufficient provenance review can be proven
- missing dataset declaration is not_proven
- missing data dictionary is not_proven
- missing value policy is not_proven
- unsupported numeric claim is not_proven
- unsupported causal claim is not_proven
- final-answer-only is not_proven
- report-only is not_proven

8. Repair Plan Cleanup

Fix the current repair plan gap type compatibility issue.

Repair plan validation must accept every current ProofGapKind value.

At minimum include:

- missing_file
- unreadable_file
- oversized_file
- invalid_content

Do not weaken repair plan validation.

Do not hide invalid repair plan shapes.

9. Tests Required

Add or update tests proving:

- generic claim map contract accepts valid compact claim maps
- generic claim map contract rejects raw content carrier fields
- generic claim map contract rejects invalid support status
- generic claim binding preserves claim id
- generic claim binding preserves requiredEvidenceId
- generic claim binding preserves requiredEvidenceIds
- unsupported claim creates claim-level proof gap
- missing claim evidence creates concrete missing evidence requests
- unsupported causal claim remains not_proven
- data-analysis-review-v0 uses generic claim binding
- data analysis review fixtures still pass
- ledger contains compact claim binding records when claim binding runs
- context bundle contains compact claim cards when claim binding runs
- next action requests concrete missing evidence
- repair plan validation accepts all current ProofGapKind values
- software benchmark verdict counts remain stable
- sidecar-result.json remains metadata-only
- context-bundle.json remains artifact-only and not proof source
- raw dataset content is excluded from sidecar-result.json and context-bundle.json

10. Documentation

Update README briefly.

Document:

- generic claim binding purpose
- compact claim map shape
- review-only boundary
- claim text is not proof
- supportStatus is not proof without required evidence
- raw content exclusion
- data analysis review now uses generic claim binding

Keep documentation concise.

11. Structure Rules

Keep project structure clean.

Allowed areas:

- src/contracts
- src/core
- src/runtime
- src/policy
- src/engine/closures
- test/contracts
- test/core
- test/runtime
- test/engine
- test/benchmark
- test/fixtures
- README.md
- GOAL.md

Do not scatter claim binding logic across unrelated files.

Do not add new root-level folders unless clearly necessary.

Do not add files or content containing the user specified banned terms.

12. Scope Limits

Do not add paper writing review.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not build an agent loop.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

13. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

14. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.25 cross-domain claim binding runtime.
