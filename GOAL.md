# v0.68 Goal: Context Budget and Delta Feedback Policy

NormProof v0.68 should add a compact context budget policy for project-development feedback.

This milestone turns the existing compact metadata discipline into an explicit contract-level policy.

This is a contract and test milestone.

This is not a runtime proof change.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

NormProof already uses compact metadata in HostStepRequest, GateFeedbackPacket, adapter boundary submissions, evidence handoff bundles, adapter observations, and controlled scaffold metadata.

v0.68 should make this context discipline explicit.

The goal is to support Key-Value Cache friendly host feedback by separating stable context from per-step delta metadata.

The contract should help future host integrations avoid resending large stable context on every step.

The contract must not replace HostStepRequest.

The contract must not replace GateFeedbackPacket.

The contract must not replace EvidenceHandoffBundle.

The contract must not become proof evidence.

2. Small Cleanup From v0.67

Fix the ProjectDevelopmentFeedbackProfile owning file path in the v0.67 capability map.

The path should point to the existing project-development feedback profile file.

Add or update a focused test so this path must exist.

Do not otherwise rewrite the capability map.

3. Hard Boundaries

Do not change RunInputs.

Do not change sidecar input shape.

Do not change sidecar result shape.

Do not change verdict semantics.

Do not change ledger semantics.

Do not change proof gap semantics.

Do not change repair request semantics.

Do not change benchmark expected totals.

Do not change data-analysis-review-v0 proof behavior.

Do not change project-development feedback result semantics.

Do not change controlled scaffold result shapes.

Do not add production runtime integration.

Do not add active host loop execution.

Do not add active runtime verifier behavior.

Do not add active project-development enforcement.

Do not execute commands inside product code.

Do not scan directories inside product code.

Do not read or write project files inside product code.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let context budget metadata become proof evidence.

Do not let feedback metadata become proof evidence.

Do not let controlled scaffold metadata become proof evidence.

Do not write context budget, feedback, or scaffold metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, data store service, user interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

4. Required Contract

Add a project-development feedback context budget contract under contracts.

The contract should define stable context and per-step delta shapes.

Use a version constant for v0.68.

Required shape concepts:

- ContextBudgetPolicy
- StableContextReference
- FeedbackDeltaSummary
- OmittedContextNote
- ProjectDevelopmentFeedbackContextPacket

The context packet should reference existing feedback objects instead of replacing them.

It should be able to reference:

- profile id
- profile version
- host feedback contract version
- previous packet id
- current packet id
- request id
- run id
- loop id
- step index
- open obligation ids
- changed evidence ids
- repair instruction ids
- omitted context notes
- max compact bytes
- rawContentAllowed false
- noRuntimeProofBehavior true

The contract must validate:

- known version only
- compact identifiers
- ISO timestamp with timezone marker
- allowed current levels or modes only
- no unknown fields
- no duplicate ids
- rawContentAllowed must be false
- noRuntimeProofBehavior must be true
- stable context id is present
- current packet id is present
- previous packet id is required when delta kind is retry_delta
- changed evidence ids are compact
- omitted context notes are compact
- JSON size stays compact
- raw content sentinel text is rejected

5. Required Builder Or Projection

Add a small pure builder or projection if useful.

It may take an existing GateFeedbackPacket plus compact context inputs and return ProjectDevelopmentFeedbackContextPacket.

It must not read files.

It must not execute commands.

It must not call runtime.

It must not write artifacts.

It must not decide proof truth.

It must not mutate input packets.

6. Required Tests

Add focused tests proving:

- the context budget version is exported
- valid context packet validates
- retry_delta requires previous packet id
- initial_delta does not require previous packet id
- unknown fields are rejected
- duplicate changed evidence ids are rejected
- duplicate repair instruction ids are rejected
- rawContentAllowed true is rejected
- noRuntimeProofBehavior false is rejected
- raw content sentinel text is rejected
- oversized packet is rejected
- builder or projection reuses existing GateFeedbackPacket identity fields
- builder or projection does not mutate input
- central contract surface exports the new version, validator, and types
- v0.67 capability map profile path is corrected and exists
- v0.67 capability map still marks explicit Key-Value Cache friendly context policy as not implemented only if this milestone intentionally leaves it incomplete
- if this milestone completes the explicit policy, update that not implemented row to implemented with the correct owning files and level
- v0.66 controlled scaffold structure lock remains complete
- architecture-boundary tests remain strong
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup

7. Capability Map Update

Update the v0.67 capability map minimally.

Fix the incorrect project-development feedback profile path.

Add a Context Budget Policy capability row.

If the new context budget contract is completed, move explicit Key-Value Cache friendly context policy out of the not implemented table or change that row so it no longer says not implemented.

The updated map must keep all previous implemented capability rows.

The updated map must keep production active runtime loop, real host resume protocol, real command execution adapter, real file scanning adapter, real file reading adapter, real diff validation adapter, real Continuous Integration invocation, runtime verifier for controlled scaffold, feedback metadata as proof evidence, controlled scaffold metadata as proof evidence, full software-development source pack, full database-development source pack, full academic-research source pack, and full reverse-research source pack marked as not implemented.

8. Existing Boundaries To Preserve

Keep the v0.66 final structure lock intact.

runtime source files must not import adapters.

contracts must not import runtime.

contracts must not import policy.

contracts must not import adapters.

contracts must not import core.

policy must not import runtime.

policy must not import adapters.

controlled scaffold fixtures must import contracts only.

controlled scaffold fixtures must not call product builders.

controlled scaffold fixtures must not contain file access, command execution, generated benchmark reads, benchmark runner imports, or public proof artifact writes.

9. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

10. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.68 context budget commit message.
