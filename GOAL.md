Project Milestone: v0.26.1 - Paper Review Contract Cleanup

1. Purpose

v0.26.1 must tighten the paper writing review norm pack before cross-domain benchmark expansion.

This is a cleanup milestone.

Do not add a new domain.

Do not add cross-domain benchmark yet.

Do not add host adapters.

Do not build an agent loop.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- paper-writing-review-v0 has explicit paper_draft presence semantics
- paper_draft alone still cannot prove completion
- citation_map has a clean contract module
- citation_map contract version policy is explicit and tested
- citation_map rejects unsupported versions
- citation_map rejects unknown fields
- citation_map rejects raw content carrier fields
- paper writing citation checks use the citation map contract module
- claim_evidence_map_present and unsupported_claims_marked_not_proven have clearly separated closure behavior or a documented intentional shared behavior with tests
- paper writing review fixtures still pass
- data analysis review fixtures still pass
- software benchmark verdict counts remain 2 proven, 3 not_proven, 1 failed
- sidecar-result.json remains metadata-only
- context-bundle.json remains artifact-only and not proof source
- raw paper body, raw citation body, report body, command output, diff content, host final answer body, and raw dataset content are not copied into compact artifacts
- all required checks pass

3. Paper Draft Semantics

Add explicit paper_draft presence semantics.

Preferred approach:

- add paper_draft_present obligation to paper-writing-review-v0

The obligation must:

- require paper_draft pointer presence
- use A0 evidence
- be blocking
- only check pointer presence
- never use paper draft text as proof for claims
- never load full paper draft content into compact artifacts

Add or update fixtures proving:

- sufficient-paper-review remains proven
- paper-draft-only remains not_proven
- final-answer-only remains not_proven
- missing paper_draft becomes not_proven with requested evidence paper_draft
- raw paper body is excluded from sidecar-result.json and context-bundle.json

4. Citation Map Contract

Create a clean citation map contract module.

Suggested module:

- src/contracts/citation-map-contracts.ts

The contract must support:

- version
- citations

Each citation must support:

- id
- claimIds

Rules:

- only version 1 is accepted
- unsupported versions are rejected
- unknown fields are rejected
- raw content carrier fields are rejected
- citation ids are metadata only
- citation lists alone cannot prove claim support
- citation text or external citation truth must not be checked

Do not store citation bodies.

Do not store source text.

Do not verify citations against the outside world.

5. Paper Citation Closure Migration

Refactor paper writing citation checks to use the citation map contract module.

Keep closure behavior review-only.

Citation checks may prove only:

- compact citation ids exist
- citation ids are connected to claim ids

Citation checks must not prove:

- claim truth
- citation truth
- source validity
- novelty
- writing quality

6. Paper Claim Closure Separation

Clarify closure behavior for these obligations:

- claim_evidence_map_present
- unsupported_claims_marked_not_proven

Either split them into separate closure ids or keep shared behavior with explicit tests and documentation.

If split:

- claim_evidence_map_present checks claim binding presence and concrete support evidence binding
- unsupported_claims_marked_not_proven checks unsupported claims stay not_proven and preserve claim ids

If not split:

- document why shared behavior is intentional
- test both obligation ids independently
- ensure duplicate proof gaps do not confuse ledger, context bundle, next action, or repair plan

7. Tests Required

Add or update tests proving:

- paper_draft_present obligation compiles if added
- missing paper_draft is not_proven
- paper_draft alone is not proof
- final answer alone is not proof
- citation map version 1 is accepted
- unsupported citation map versions are rejected
- citation map unknown fields are rejected
- citation map raw content carrier fields are rejected
- paper citation closure uses citation map contract validation
- citation list alone is not proof
- claim evidence and unsupported claim closure behavior is explicitly tested
- claim id reaches ledger proof gaps
- claim id reaches ledger claim bindings
- claim id reaches context bundle proof gap cards
- claim id reaches context bundle claim cards
- next action requests concrete missing evidence
- next action requests affected claim ids
- repair plan preserves claim ids and concrete evidence names
- paper writing fixtures still pass
- data analysis fixtures still pass
- software benchmark verdict counts remain stable
- sidecar-result.json remains metadata-only
- context-bundle.json remains artifact-only and not proof source
- raw paper body and raw citation body are excluded from compact artifacts

8. Documentation

Update README briefly.

Update paper-writing-review-v0 README briefly.

Document:

- paper_draft pointer requirement
- paper draft text is not proof
- citation map version 1
- citation ids are metadata only
- citation lists alone are not proof
- closure behavior for claim evidence and unsupported claims
- raw content exclusion
- missing proof means not_proven

Keep documentation concise.

9. Structure Rules

Keep project structure clean.

Allowed areas:

- norm-packs/paper-writing-review-v0
- src/contracts
- src/engine/closures
- test/contracts
- test/engine
- test/fixtures
- test/runtime
- test/benchmark
- README.md
- GOAL.md

Do not scatter paper writing logic across unrelated files.

Do not add new root-level folders.

Do not add files or content containing the user specified banned terms.

10. Scope Limits

Do not add cross-domain benchmark.

Do not add external literature search.

Do not add citation truth verification against the outside world.

Do not add automatic writing.

Do not add automatic repair execution.

Do not add new host integrations.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not build an agent loop.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

11. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

12. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.26.1 paper review contract cleanup.
