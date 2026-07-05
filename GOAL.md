# v0.61 Goal: Controlled Scaffold Adapter Intake

NormProof v0.61 should add adapter-owned compact intake for the v0.60 controlled active integration scaffold.

This is the first step from contracts-only scaffold toward adapter boundary implementation.

This is not production runtime.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.60 added a minimal controlled active integration scaffold under contracts.

v0.61 should add the smallest adapter-owned intake layer that receives a compact host envelope and normalizes it into the existing v0.60 scaffold input.

This version should answer:

- can adapter-owned intake accept a compact host envelope
- can intake preserve session, run, loop, and invocation identity
- can intake reject raw content and unsafe capability flags
- can intake build a scaffold input without deciding proof truth
- can the built scaffold input pass v0.60 and produce scaffold_ready
- can intake metadata stay outside proof surfaces

This is not another contract-only milestone.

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

Do not execute commands inside intake code.

Do not scan directories inside intake code.

Do not read or write project files inside intake code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let intake metadata become proof evidence.

Do not write intake metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, database, interface layer, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Adapter Intake Module

Add a pure adapter-owned compact intake module.

Suggested path:

- src/adapters/project-development-feedback/controlled-scaffold-intake/index.ts

Add exports only if consistent with existing adapter exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION
- ControlledScaffoldIntakeStatus
- ControlledScaffoldHostEnvelope
- ControlledScaffoldIntakeInput
- ControlledScaffoldIntakeResult
- buildControlledScaffoldInputFromAdapterIntake

Use intake version 0.61.

4. Required Input Shape

ControlledScaffoldIntakeInput should include:

- intakeVersion
- hostEnvelope
- createdAt
- noRuntimeProofBehavior

ControlledScaffoldHostEnvelope should include:

- envelopeId
- readinessResult
- invocationInput
- replayInput
- scaffoldMode
- observationBatch
- scaffoldMapping
- createdAt
- noRuntimeProofBehavior

Rules:

- intakeVersion must be 0.61
- envelopeId must be compact
- readinessResult must be v0.59 ready_for_controlled_scaffold_design
- invocationInput must validate with v0.57 host adapter invocation contract
- replayInput must validate with v0.58 active integration replay harness
- scaffoldMode must be controlled_metadata_only
- observationBatch and scaffoldMapping must match v0.60 scaffold expectations
- createdAt values must be ISO timestamps with timezone markers
- noRuntimeProofBehavior must be true throughout

5. Required Result Shape

ControlledScaffoldIntakeResult should include:

- intakeVersion
- status
- envelopeId
- scaffoldInput
- intakeGateIds
- openIntakeIssueIds
- blockingReasons
- noRuntimeProofBehavior

Allowed status values:

- intake_ready
- blocked

Rules:

- intake_ready requires no openIntakeIssueIds
- blocked requires at least one blocking reason
- scaffoldInput must be a ProjectDevelopmentControlledActiveIntegrationScaffoldInput
- scaffoldInput.scaffoldVersion must remain 0.60
- noRuntimeProofBehavior must be true

6. Required Gate Checks

The intake should check:

- host envelope is compact
- readiness result is ready and has no open, blocking, or deferred issues
- invocation input validates to invocation_ready
- replay input validates to replay_ready
- scaffold mode is controlled_metadata_only
- observation batch identity matches invocation input
- scaffold mapping only points to known observations
- rawContentAllowed is false throughout
- noRuntimeProofBehavior is true throughout

Blocking conditions:

- bad intake version
- invalid timestamp
- noncompact envelope id
- readiness not ready
- invocation validation blocked
- replay validation blocked
- scaffold mode wrong
- observation batch identity mismatch
- duplicate observation ids
- raw content allowed
- mapping unknown observation id
- noRuntimeProofBehavior false

7. Required Tests

Add focused tests proving:

- intake version is 0.61
- valid compact envelope returns intake_ready
- returned scaffoldInput can be passed to v0.60 scaffold and produce scaffold_ready
- bad intake version rejected
- invalid createdAt rejected
- noncompact envelope id produces blocked
- readiness deferred produces blocked
- readiness blocked produces blocked
- invocation input blocked produces blocked
- replay input blocked produces blocked
- scaffold mode wrong produces blocked
- observation batch invocationId mismatch produces blocked
- observation batch sessionId mismatch produces blocked
- observation batch runId mismatch produces blocked
- observation batch loopId mismatch produces blocked
- duplicate observation ids produces blocked
- observation rawContentAllowed true produces blocked
- observation present and status mismatch produces blocked
- mapping unknown observation id produces blocked
- mapping rawContentAllowed true produces blocked
- noRuntimeProofBehavior false produces blocked
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- intake metadata excluded from tracked proof surface fixture
- intake does not mutate input

8. Direction Docs

Update direction docs with v0.61.

The direction docs should identify:

- v0.60 as Minimal Controlled Active Integration Scaffold
- v0.61 as Controlled Scaffold Adapter Intake

Do not broadly rewrite docs.

Make clear v0.61 is adapter-owned compact intake.

Make clear it still does not execute commands, scan directories, read project files, or authorize production runtime integration.

9. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- controlled scaffold intake version
- controlled active integration scaffold version
- runtime safety readiness version
- host adapter invocation version
- active integration replay harness version
- envelope id
- intake gate ids
- open intake issue ids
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

10. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

11. Commit

Commit only after all required adapter intake work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.61 controlled scaffold adapter intake commit message.
