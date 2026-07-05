# v0.60 Goal: Minimal Controlled Active Integration Scaffold

NormProof v0.60 should add a minimal controlled active integration scaffold for project development feedback.

This milestone is the first implementation-shaped scaffold after v0.59 readiness.

It is still not production runtime.

It is still not active loop execution.

It does not add a runtime verifier.

1. Purpose

v0.59 proved that the project can decide, at contract level, whether controlled scaffold work may begin.

v0.60 should add the smallest controlled scaffold that wires existing compact contracts together.

The scaffold should answer:

- can a readiness result allow controlled scaffold use
- can a host adapter invocation input be accepted
- can compact observations be accepted without executing anything
- can compact observations be mapped into existing replay and readiness checks
- can the scaffold return a deterministic result without real runtime behavior
- can scaffold metadata stay outside proof surfaces

This is the first implementation-shaped step, not another design-only contract.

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

Do not add production runtime integration.

Do not add active host loop execution.

Do not add active runtime verifier behavior.

Do not add active project-development enforcement.

Do not execute commands inside scaffold code.

Do not scan files inside scaffold code.

Do not read or write project files inside scaffold code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let scaffold metadata become proof evidence.

Do not write scaffold metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, User Interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Scaffold Module

Add a pure minimal controlled active integration scaffold module.

Suggested path:

- src/contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.ts

Add central export if consistent with existing contract exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION
- ControlledActiveIntegrationScaffoldStatus
- ControlledScaffoldMode
- ControlledScaffoldObservation
- ControlledScaffoldObservationBatch
- ControlledScaffoldMapping
- ProjectDevelopmentControlledActiveIntegrationScaffoldInput
- ProjectDevelopmentControlledActiveIntegrationScaffoldResult
- runProjectDevelopmentControlledActiveIntegrationScaffold

Use scaffold version 0.60.

4. Required Input Shape

ProjectDevelopmentControlledActiveIntegrationScaffoldInput should include:

- scaffoldVersion
- readinessResult
- invocationInput
- replayInput
- scaffoldMode
- observationBatch
- scaffoldMapping
- createdAt
- noRuntimeProofBehavior

Rules:

- scaffoldVersion must be 0.60
- readinessResult must be from v0.59 and status ready_for_controlled_scaffold_design
- invocationInput must validate with v0.57 host adapter invocation contract and produce invocation_ready
- replayInput must validate with v0.58 active integration replay harness and produce replay_ready
- scaffoldMode must be controlled_metadata_only
- observationBatch must be compact, non-empty, and rawContentAllowed false
- scaffoldMapping must map only known compact observation ids
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

5. Required Supporting Shapes

ControlledScaffoldMode values:

- controlled_metadata_only

ControlledScaffoldObservation shape:

- observationId
- kind
- authority
- present
- status
- compactSummary
- pointer
- rawContentAllowed
- createdAt
- noRuntimeProofBehavior

Rules:

- observationId must be compact
- kind must match v0.57 host adapter observation kinds
- authority must be A0, A1, A2, A3, or A4
- present and status must agree
- compactSummary must be compact
- pointer must be compact
- rawContentAllowed must be false
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

ControlledScaffoldObservationBatch shape:

- batchId
- invocationId
- sessionId
- runId
- loopId
- observations
- rawContentAllowed
- createdAt
- noRuntimeProofBehavior

Rules:

- batchId must be compact
- invocationId, sessionId, runId, and loopId must match invocationInput
- observations must be non-empty
- observation ids must be unique
- rawContentAllowed must be false
- noRuntimeProofBehavior must be true

ControlledScaffoldMapping shape:

- mappingId
- batchId
- target
- observationIds
- outputSummary
- rawContentAllowed
- noRuntimeProofBehavior

Allowed target values:

- HostFeedbackStepSubmission
- EvidenceHandoffBundle
- ReplayInput

Rules:

- mappingId must be compact
- batchId must match observationBatch
- target must be allowed
- observationIds must be non-empty
- every observationId must exist in observationBatch
- outputSummary must be compact
- rawContentAllowed must be false
- noRuntimeProofBehavior must be true

6. Required Result Shape

ProjectDevelopmentControlledActiveIntegrationScaffoldResult should include:

- scaffoldVersion
- status
- acceptedReadinessVersion
- acceptedInvocationVersion
- acceptedReplayVersion
- scaffoldGateIds
- openScaffoldIssueIds
- blockingReasons
- observationIds
- mappingId
- noRuntimeProofBehavior

Allowed status values:

- scaffold_ready
- blocked

Rules:

- scaffold_ready requires no openScaffoldIssueIds
- blocked requires at least one blocking reason
- acceptedReadinessVersion must be 0.59
- acceptedInvocationVersion must be 0.57
- acceptedReplayVersion must be 0.58
- noRuntimeProofBehavior must be true

7. Required Gate Checks

The scaffold should check:

- readinessResult is ready_for_controlled_scaffold_design
- readinessResult has no blockingReasons, deferredReasons, or openReadinessIssueIds
- invocationInput validates to invocation_ready
- replayInput validates to replay_ready
- scaffoldMode is controlled_metadata_only
- observationBatch is compact and matches invocation identity
- scaffoldMapping maps only known observation ids
- rawContentAllowed is false throughout
- noRuntimeProofBehavior is true throughout

Blocking conditions:

- readinessResult not ready
- readinessResult has open, blocking, or deferred issues
- invocationInput not invocation_ready
- replayInput not replay_ready
- scaffoldMode not controlled_metadata_only
- observationBatch identity mismatch
- duplicate observation ids
- observation rawContentAllowed true
- mapping unknown observation id
- mapping rawContentAllowed true
- noRuntimeProofBehavior false

8. Direction Docs

Update direction docs with v0.60.

The direction docs should identify:

- v0.59 as Runtime Safety and Implementation Readiness Gate
- v0.60 as Minimal Controlled Active Integration Scaffold

Do not broadly rewrite docs.

Do not authorize production runtime integration.

Make clear v0.60 is implementation-shaped but metadata-only.

9. Required Tests

Add focused tests proving:

- scaffold version is 0.60
- central export exists
- ready readiness plus invocation_ready plus replay_ready plus compact observations produces scaffold_ready
- readinessResult deferred produces blocked
- readinessResult blocked produces blocked
- readinessResult with openReadinessIssueIds produces blocked
- invocationInput that validates to blocked produces blocked
- replayInput that validates to blocked produces blocked
- scaffoldMode not controlled_metadata_only produces blocked
- observationBatch invocationId mismatch produces blocked
- observationBatch sessionId mismatch produces blocked
- observationBatch runId mismatch produces blocked
- observationBatch loopId mismatch produces blocked
- duplicate observation ids rejected
- observation rawContentAllowed true rejected
- observation present and status mismatch rejected
- mapping unknown observation id produces blocked
- mapping rawContentAllowed true rejected
- noRuntimeProofBehavior false produces blocked
- direction docs file identifies v0.60 as Minimal Controlled Active Integration Scaffold
- direction docs file still identifies v0.59 as Runtime Safety and Implementation Readiness Gate
- scaffold metadata excluded from tracked proof surface fixture
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- scaffold does not mutate input

10. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- controlled active integration scaffold version
- runtime safety readiness version
- active integration replay harness version
- host adapter invocation version
- scaffold gate ids
- open scaffold issue ids
- blocking reason ids
- observation batch id
- observation ids
- mapping id
- invocation id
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

Commit only after all required scaffold work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.60 minimal controlled active integration scaffold commit message.
