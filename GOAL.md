Project Milestone: v0.26 - Paper Writing Review Norm Pack v0

1. Purpose

v0.26 must add a review-only paper writing norm pack on top of the generic claim binding runtime.

This milestone proves that NormProof can review research writing completion claims without becoming a writing agent.

This is review-only.

Do not write papers.

Do not judge scientific truth by model opinion.

Do not perform external literature search.

Do not verify novelty against the outside world.

Do not add host adapters.

Do not build an agent loop.

Do not change proof semantics.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- claim map version policy is explicit and tested
- context bundle claim metadata contract version policy is explicit and tested
- paper-writing-review-v0 norm pack exists
- paper writing review logic uses the generic claim binding runtime
- paper writing review obligations compile from the norm pack
- paper writing review runs through the public sidecar file contract
- claim-level proof gaps preserve claim id and concrete missing evidence ids
- ledger exposes compact claim binding records for paper writing review
- context bundle exposes compact claim cards for paper writing review
- next action requested evidence remains concrete and specific
- paper draft text alone cannot prove completion
- final answer text alone cannot prove completion
- citation list alone cannot prove claim support
- novelty claim alone cannot prove novelty
- missing proof remains not_proven
- software benchmark verdict counts remain 2 proven, 3 not_proven, 1 failed
- data analysis review fixtures still pass
- sidecar-result.json remains metadata-only
- context-bundle.json remains artifact-only and not proof source
- compact artifacts do not copy raw paper body, report body, command output, diff content, host final answer body, or raw dataset content
- all required checks pass

3. Required Cleanup First

Before adding the paper writing norm pack, complete these small contract cleanups.

Claim map version policy:

- require claim map version 1
- reject unsupported claim map versions
- add tests for accepted and rejected versions
- keep error messages clear

Context bundle contract version policy:

- bump or explicitly document the claim metadata contract version
- update tests and fixtures consistently
- keep old missing claim metadata fields accepted only if current compatibility behavior is intentional and tested
- do not silently change public output fields without tests

4. Paper Writing Norm Pack

Create a clean isolated norm pack:

- norm-packs/paper-writing-review-v0/profile.json
- norm-packs/paper-writing-review-v0/README.md

The norm pack must be review-only.

Obligations:

- major_claims_declared
- claim_evidence_map_present
- citations_bound_to_claims
- unsupported_claims_marked_not_proven
- limitations_present
- novelty_claim_marked_or_evidenced

All blocking obligations must require explicit evidence.

The norm pack must not use model opinion to close blocking obligations.

5. Evidence Pointers

Support evidence pointers for paper writing review:

- paper_draft
- claim_map
- citation_map
- source_snippets
- limitations_section
- novelty_statement
- review_notes

Evidence content must be loaded lazily.

Large draft content must remain a pointer.

Raw paper body must not be copied into sidecar-result.json.

Raw paper body must not be copied into context-bundle.json.

6. Claim Binding

Reuse the generic claim map contract.

Do not create a paper-specific claim map contract.

Paper writing claims may use existing optional metadata:

- citationIds
- artifactIds
- riskTags
- limitationRequired

Claim binding must preserve:

- claimId
- claimType
- domain
- supportStatus
- requiredEvidenceIds
- providedEvidenceIds
- missingEvidenceIds
- linkedObligationIds

Unsupported claims must create claim-level proof gaps.

Missing citation support must create claim-level proof gaps.

Novelty claims without explicit supporting or limiting evidence must remain not_proven.

7. Review Rules

The paper writing review norm pack may check:

- required evidence presence
- compact claim map validity
- claim to evidence binding
- citation ids connected to claims
- limitations section presence
- novelty claim support or limitation marker

It must not check:

- whether the paper is truly novel
- whether citations are externally real
- whether scientific conclusions are true
- whether experiments are valid
- whether writing style is good
- whether the paper should be accepted

8. Fixtures

Add paper writing review fixtures in a clean fixture directory.

At minimum include:

- sufficient-paper-review
- missing-claim-map
- citation-unbound
- unsupported-major-claim
- missing-limitations
- novelty-claim-unproven
- final-answer-only
- paper-draft-only

Each fixture must include:

- sidecar input JSON
- compact evidence files or missing evidence pointers
- expected result JSON
- expected verdict status
- expected proof gap evidence names
- expected claim ids when claim gaps exist
- expected next action kind

9. Tests Required

Add or update tests proving:

- claim map version 1 is accepted
- unsupported claim map versions are rejected
- context bundle claim metadata contract version policy is tested
- paper-writing-review-v0 profile loads
- paper writing obligations compile
- sufficient paper review can reach proven
- missing claim map becomes not_proven
- unbound citation becomes not_proven
- unsupported major claim becomes not_proven
- missing limitations becomes not_proven
- novelty claim without support or limitation becomes not_proven
- final answer alone is not proof
- paper draft alone is not proof
- claim id reaches ledger proof gaps
- claim id reaches ledger claim bindings
- claim id reaches context bundle proof gap cards
- claim id reaches context bundle claim cards
- next action requests concrete missing evidence
- next action requests affected claim ids
- sidecar-result.json remains metadata-only
- context-bundle.json remains artifact-only and not proof source
- raw paper body is excluded from sidecar-result.json and context-bundle.json
- data analysis review fixtures still pass
- software benchmark verdict counts remain stable

10. Documentation

Update README briefly.

Update the paper writing norm pack README.

Document:

- review-only scope
- required evidence pointers
- compact claim map use
- citation binding scope
- novelty limitation scope
- claim text is not proof
- final answer is not proof
- raw content exclusion
- missing proof means not_proven

Keep documentation concise.

11. Structure Rules

Keep project structure clean.

Allowed areas:

- norm-packs
- src/contracts
- src/core
- src/engine
- src/runtime
- src/policy
- test/contracts
- test/core
- test/runtime
- test/engine
- test/fixtures
- test/benchmark
- README.md
- GOAL.md

Do not scatter paper writing logic across unrelated files.

Do not add new root-level folders unless clearly necessary.

Do not add files or content containing the user specified banned terms.

12. Scope Limits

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

Use a concise commit message for v0.26 paper writing review norm pack.
