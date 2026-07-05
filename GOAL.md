# v0.58 Goal: Active Integration Replay Harness

NormProof v0.58 should add an active integration replay harness for project development feedback.

This milestone proves that the v0.56 design proposal and v0.57 host adapter invocation contract can be replayed through the existing compact feedback path.

This is not active integration.

This is not active loop execution.

1. Purpose

The project now has:

- host feedback contracts
- project development feedback profile
- packet builder
- exchange harness
- loop harness
- adapter boundary contract
- evidence handoff contract
- adapter shell harness
- self-development dogfood scenario
- active integration decision gate
- active integration design proposal
- host adapter invocation contract

The next step is not to connect runtime.

The next step is to add a pure replay harness that checks a compact event sequence.

The replay harness should answer:

- can a design_ready proposal be accepted
- can an invocation_ready adapter contract be accepted
- can compact replay events preserve session, run, and loop identity
- can replay steps connect invocation metadata to existing dogfood feedback shell behavior
- can replay prove repair_required, repair_required, continue_allowed without real execution
- can replay metadata stay outside proof surfaces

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

Do not execute commands inside replay harness code.

Do not scan files inside replay harness code.

Do not read or write project files inside replay harness code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let replay metadata become proof evidence.

Do not write replay metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, User Interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Replay Harness Module

Add a pure active integration replay harness module.

Suggested path:

- src/contracts/proof/project-development-feedback/active-integration-replay-harness/index.ts

Add central export if consistent with existing contract exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION
- ActiveIntegrationReplayStatus
- ActiveIntegrationReplayEventKind
- ActiveIntegrationReplayEvent
- ProjectDevelopmentActiveIntegrationReplayInput
- ProjectDevelopmentActiveIntegrationReplayResult
- runProjectDevelopmentActiveIntegrationReplayHarness

Use replay harness version 0.58.

4. Required Input Shape

ProjectDevelopmentActiveIntegrationReplayInput should include:

- replayVersion
- designProposalResult
- invocationInput
- dogfoodScenarioInput
- replayEvents
- expectedStatuses
- createdAt
- noRuntimeProofBehavior

Rules:

- replayVersion must be 0.58
- designProposalResult must be from v0.56 and status design_ready
- invocationInput must validate with v0.57 host adapter invocation contract and produce invocation_ready
- dogfoodScenarioInput must validate through existing self-development dogfood scenario behavior
- replayEvents must be compact, ordered, and non-empty
- expectedStatuses must be repair_required, repair_required, continue_allowed
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

5. Required Event Shape

ActiveIntegrationReplayEvent should include:

- eventId
- order
- kind
- sessionId
- runId
- loopId
- relatedId
- compactSummary
- rawContentAllowed
- createdAt
- noRuntimeProofBehavior

Allowed event kinds:

- design_proposal_ready
- adapter_invocation_ready
- observation_batch_ready
- submission_mapping_ready
- dogfood_initial_repair
- dogfood_after_typecheck_repair
- dogfood_final_continue
- decision_ready

Rules:

- eventId must be compact
- order must be positive integer
- event order must strictly increase
- kind must be one of the allowed event kinds
- sessionId, runId, and loopId must match the invocation input and dogfood scenario session
- relatedId must be compact
- compactSummary must be compact
- rawContentAllowed must be false
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true
- every required event kind must appear exactly once

6. Required Result Shape

ProjectDevelopmentActiveIntegrationReplayResult should include:

- replayVersion
- status
- acceptedDesignProposalVersion
- acceptedInvocationVersion
- eventIds
- replayGateIds
- openReplayIssueIds
- dogfoodStatuses
- finalCanFinalize
- requiredBeforeControlledScaffold
- noRuntimeProofBehavior

Allowed status values:

- replay_ready
- blocked

Rules:

- replay_ready requires no openReplayIssueIds
- blocked requires at least one openReplayIssueId
- acceptedDesignProposalVersion must be 0.56
- acceptedInvocationVersion must be 0.57
- dogfoodStatuses must be repair_required, repair_required, continue_allowed
- finalCanFinalize must be true for replay_ready
- requiredBeforeControlledScaffold must be non-empty for replay_ready
- noRuntimeProofBehavior must be true

7. Required Replay Checks

The harness should check:

- design proposal is design_ready
- invocation validation returns invocation_ready
- replay events are compact and ordered
- replay events include all required event kinds exactly once
- replay event sessionId, runId, and loopId match invocation input and dogfood session
- dogfood scenario returns repair_required, repair_required, continue_allowed
- dogfood finalCanFinalize is true
- replay does not execute commands
- replay does not scan files
- replay does not read real diff
- replay does not write ledger proof surface
- replay metadata remains excluded from proof surfaces
- noRuntimeProofBehavior is true throughout

8. Direction Docs

Update direction docs if needed.

The direction docs should identify:

- v0.57 as Host Adapter Invocation Contract
- v0.58 as Active Integration Replay Harness

Do not broadly rewrite docs.

Do not authorize runtime integration.

9. Required Tests

Add focused tests proving:

- replay harness version is 0.58
- central export exists
- design_ready proposal plus invocation_ready input plus valid dogfood scenario produces replay_ready
- blocked design proposal produces blocked
- invocation input that validates to blocked produces blocked
- bad replay version rejected
- unordered replay events rejected
- duplicate replay event kind rejected
- missing design_proposal_ready event produces blocked
- missing adapter_invocation_ready event produces blocked
- missing observation_batch_ready event produces blocked
- missing submission_mapping_ready event produces blocked
- missing dogfood_initial_repair event produces blocked
- missing dogfood_after_typecheck_repair event produces blocked
- missing dogfood_final_continue event produces blocked
- missing decision_ready event produces blocked
- replay event session mismatch produces blocked
- replay event run mismatch produces blocked
- replay event loop mismatch produces blocked
- replay event rawContentAllowed true rejected
- dogfood final status not continue_allowed produces blocked
- dogfood finalCanFinalize false produces blocked
- replay result requiredBeforeControlledScaffold is non-empty for replay_ready
- direction docs file identifies v0.58 as Active Integration Replay Harness
- direction docs file still identifies v0.57 as Host Adapter Invocation Contract
- replay metadata excluded from tracked proof surface fixture
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- replay harness does not mutate input

10. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- active integration replay harness version
- active integration design proposal version
- host adapter invocation version
- replay event ids
- replay event related ids
- replay gate ids
- open replay issue ids
- invocation id
- observation batch id
- submission mapping id
- session id
- run id
- loop id

Verify absence from:

- ledger evidenceRegistry
- ledger evidenceBindings
- context bundle evidenceCards
- context bundle requiredEvidence

11. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

12. Commit

Commit only after all required replay harness work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.58 active integration replay harness commit message.
