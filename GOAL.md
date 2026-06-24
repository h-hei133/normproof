Project Milestone: v0.24 - Data Analysis Review Norm Pack v0

1. Purpose

v0.24 must add the first non-software review norm pack while keeping the core domain-neutral.

This milestone proves NormProof can review data analysis completion claims without becoming a data analysis agent.

This is review-only.

Do not perform data analysis.

Do not generate conclusions.

Do not add an agent loop.

Do not change proof semantics.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- data-analysis-review-v0 norm pack exists
- norm pack files live in a clean, isolated norm-pack directory
- core remains domain-neutral
- RunInputs remains unchanged
- ProofGap evidence identity fields are clarified without breaking existing artifacts
- data analysis review obligations compile from the norm pack
- data analysis review obligations evaluate from evidence pointers and compact files
- missing proof becomes not_proven
- unsupported claims become not_proven
- causal claims without support become warning or not_proven according to declared severity
- final answer or report text alone cannot prove analysis correctness
- sidecar CLI can run data analysis review cases from files
- benchmark remains software-focused and unchanged in verdict counts
- new data analysis fixtures are separate from software benchmark cases
- all required checks pass

3. Norm Pack

Create a clean norm pack:

- norm-packs/data-analysis-review-v0/profile.json
- norm-packs/data-analysis-review-v0/README.md

The norm pack must define these obligations:

- input_data_declared
- data_dictionary_present
- missing_value_policy_declared
- analysis_steps_reproducible
- claims_trace_to_data
- causal_claims_marked_or_rejected

The norm pack must be review-only.

It must not require the system to calculate new results.

It must not require the system to inspect full datasets by default.

It must not use model opinion as proof.

4. Evidence Types

Support evidence pointers for:

- dataset_pointer
- data_dictionary
- missing_value_policy
- analysis_steps
- claim_map
- analysis_report
- calculation_artifact
- chart_artifact
- notebook_status

Evidence content must be loaded lazily.

Large data files must remain pointers.

Raw dataset content must not be placed in context bundle or sidecar-result.json.

5. Claim Map

Add a small claim map contract for review.

It must support:

- claim id
- claim text
- required evidence names
- provided evidence names
- claim type
- causal flag
- support status

Claims without required evidence must create proof gaps.

Causal claims without causal support must be marked by the norm pack rule.

Do not use free-form model judgment to close blocking claim obligations.

6. ProofGap Identity Cleanup

Clarify proof gap evidence identity.

Add explicit fields if needed:

- requiredEvidenceId
- requiredEvidenceIds
- requiredEvidenceKind

Rules:

- evidence id means a concrete required evidence pointer name
- evidence kind means a category of evidence
- existing fields must remain compatible
- ledger proof gaps must preserve concrete evidence identity
- context bundle proof gap cards must preserve concrete evidence identity
- next action requested evidence must preserve concrete evidence identity
- existing tests must keep passing

7. Runtime Boundaries

Keep the architecture clean.

Allowed:

- norm pack loader changes
- obligation compiler changes
- data analysis review closure rules in an isolated module
- fixture and test additions
- README updates

Not allowed:

- domain-specific fields in RunInputs
- data analysis logic inside generic sidecar result contract
- data analysis logic inside generic context bundle contract
- raw dataset content in ledger
- raw dataset content in sidecar-result.json
- raw dataset content in context-bundle.json
- host final answer as proof
- report text alone as proof

8. Fixtures

Add review-only data analysis fixtures outside the software benchmark.

At minimum include:

- sufficient provenance review
- missing dataset declaration
- missing data dictionary
- missing value policy
- unsupported numeric claim
- unsupported causal claim

Each fixture must include:

- sidecar input JSON
- evidence files or missing evidence pointers
- expected result JSON
- expected verdict status
- expected proof gap evidence names
- expected next action kind

9. Tests Required

Add or update tests proving:

- data-analysis-review-v0 profile loads
- obligations compile from the profile
- sufficient review evidence can reach proven when blocking obligations close
- missing dataset declaration becomes not_proven
- missing data dictionary becomes not_proven
- missing value policy becomes not_proven
- unsupported claim becomes not_proven
- unsupported causal claim is handled by declared severity
- final answer alone is not proof
- analysis report alone is not proof
- raw dataset content is excluded from sidecar-result.json
- raw dataset content is excluded from context-bundle.json
- proof gap evidence identity survives to ledger
- proof gap evidence identity survives to context bundle
- next action requests concrete missing evidence
- software benchmark verdict counts remain stable
- sidecar CLI tests still pass

10. Documentation

Update README with a short section for data analysis review.

Document:

- review-only scope
- required evidence pointers
- claim map purpose
- no automatic analysis
- no raw dataset loading by default
- missing proof means not_proven

Keep documentation concise.

11. Scope Limits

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

Do not add files or content containing the user specified banned terms.

12. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

13. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.24 data analysis review norm pack.
