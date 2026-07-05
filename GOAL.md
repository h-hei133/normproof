# v0.59 Goal: Runtime Safety and Implementation Readiness Gate

NormProof v0.59 should add a runtime safety and implementation readiness gate for project development feedback.

This milestone decides whether the project is ready to begin a controlled scaffold design step after v0.58 replay.

This is not active integration.

This is not active loop execution.

This does not add a runtime verifier.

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
- active integration replay harness

The next step is not to connect runtime.

The next step is to decide, at contract level, whether controlled scaffold work is allowed to start later.

The readiness gate should answer:

- did the v0.58 replay pass
- are runtime safety constraints still closed
- are proof surfaces protected
- are benchmark totals stable
- is explicit human approval still required
- are remaining issues blocking or deferred
- what must be completed before controlled scaffold work starts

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

Do not execute commands inside readiness gate code.

Do not scan files inside readiness gate code.

Do not read or write project files inside readiness gate code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let readiness metadata become proof evidence.

Do not write readiness metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, User Interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Readiness Gate Module

Add a pure runtime safety and implementation readiness gate module.

Suggested path:

- src/contracts/proof/project-development-feedback/runtime-safety-readiness-gate/index.ts

Add central export if consistent with existing contract exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION
- RuntimeSafetyReadinessStatus
- RuntimeSafetyBoundaryCheck
- RuntimeSafetyHumanApprovalCheck
- RuntimeSafetyScaffoldPlanCheck
- ProjectDevelopmentRuntimeSafetyReadinessInput
- ProjectDevelopmentRuntimeSafetyReadinessResult
- runProjectDevelopmentRuntimeSafetyReadinessGate

Use readiness version 0.59.

4. Required Input Shape

ProjectDevelopmentRuntimeSafetyReadinessInput should include:

- readinessVersion
- replayResult
- runtimeSafetyBoundaryCheck
- humanApprovalCheck
- scaffoldPlanCheck
- softwareBenchmarkTotals
- crossDomainBenchmarkTotals
- proofSurfaceCheck
- documentationCheck
- createdAt
- noRuntimeProofBehavior

Rules:

- readinessVersion must be 0.59
- replayResult must be from v0.58 and status replay_ready
- runtimeSafetyBoundaryCheck must prove no active runtime behavior has been added
- humanApprovalCheck must keep explicit approval required before controlled scaffold work
- scaffoldPlanCheck must describe a controlled scaffold plan without implementing it
- benchmark totals must remain software 6/2/3/1 and cross-domain 23/4/18/1
- proofSurfaceCheck must prove readiness metadata is excluded
- documentationCheck must prove direction docs identify v0.58 and v0.59
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

5. Required Supporting Shapes

RuntimeSafetyBoundaryCheck shape:

- activeRuntimeAdded
- activeVerifierAdded
- commandExecutionAdded
- fileScanAdded
- fileWriteAdded
- realDiffValidationAdded
- ledgerProofWriteAdded
- generatedBenchmarkReadAdded
- hiddenBenchmarkSetupAdded
- networkServiceAdded
- noRuntimeProofBehavior

Rules:

- all added flags must be false
- noRuntimeProofBehavior must be true

RuntimeSafetyHumanApprovalCheck shape:

- explicitApprovalRequiredBeforeScaffold
- approvalRecordedForThisStep
- approvalCanBeDeferred
- noRuntimeProofBehavior

Rules:

- explicitApprovalRequiredBeforeScaffold must be true
- approvalRecordedForThisStep may be false
- approvalCanBeDeferred must be true
- noRuntimeProofBehavior must be true

RuntimeSafetyScaffoldPlanCheck shape:

- planId
- planMode
- allowedWork
- forbiddenWork
- exitGate
- controlledScaffoldOnly
- noRuntimeImplementation
- noRuntimeProofBehavior

Rules:

- planId must be compact
- planMode must be plan_only
- allowedWork must be compact and non-empty
- forbiddenWork must be compact and non-empty
- exitGate must be compact
- controlledScaffoldOnly must be true
- noRuntimeImplementation must be true
- noRuntimeProofBehavior must be true

BenchmarkTotals shape:

- totalCaseCount
- provenCount
- notProvenCount
- failedCount

ProofSurfaceCheck shape:

- checked
- checkedSurfaceNames
- forbiddenIdsChecked
- noRuntimeProofBehavior

Rules:

- checked must be true
- checkedSurfaceNames must include ledger evidenceRegistry, ledger evidenceBindings, context bundle evidenceCards, and context bundle requiredEvidence
- forbiddenIdsChecked must include readiness version and all readiness gate ids
- noRuntimeProofBehavior must be true

DocumentationCheck shape:

- checked
- checkedPath
- v058ReplayHarnessPresent
- v059ReadinessGatePresent
- noRuntimeProofBehavior

Rules:

- checked must be true
- checkedPath must be docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md
- v058ReplayHarnessPresent must be true
- v059ReadinessGatePresent must be true
- noRuntimeProofBehavior must be true

6. Required Result Shape

ProjectDevelopmentRuntimeSafetyReadinessResult should include:

- readinessVersion
- status
- acceptedReplayVersion
- readinessGateIds
- openReadinessIssueIds
- blockingReasons
- deferredReasons
- requiredBeforeControlledScaffold
- noRuntimeProofBehavior

Allowed status values:

- ready_for_controlled_scaffold_design
- deferred
- blocked

Rules:

- ready_for_controlled_scaffold_design requires no openReadinessIssueIds
- blocked requires at least one blocking reason
- deferred requires no blocking reasons and at least one deferred reason
- acceptedReplayVersion must be 0.58
- noRuntimeProofBehavior must be true

7. Required Gate Checks

The gate should check:

- replayResult status is replay_ready
- replayResult finalCanFinalize is true
- runtime safety boundary check has no active behavior added
- human approval is still required before controlled scaffold work
- scaffold plan is plan_only and noRuntimeImplementation true
- benchmark totals are stable
- proof surface check covers all required surfaces and forbidden ids
- documentation check covers v0.58 and v0.59
- noRuntimeProofBehavior is true throughout

Blocking conditions:

- replayResult not replay_ready
- runtime safety boundary violation
- benchmark total mismatch
- proof surface check incomplete
- documentation check incomplete
- noRuntimeProofBehavior false

Deferred conditions:

- explicit approval not recorded for this step
- scaffold plan exists but is still plan_only
- requiredBeforeControlledScaffold remains non-empty from replayResult

8. Direction Docs

Update direction docs if needed.

The direction docs should identify:

- v0.58 as Active Integration Replay Harness
- v0.59 as Runtime Safety and Implementation Readiness Gate

Do not broadly rewrite docs.

Do not authorize runtime integration.

9. Required Tests

Add focused tests proving:

- readiness version is 0.59
- central export exists
- replay_ready plus complete checks produces deferred if approval is not recorded yet
- replay_ready plus approval recorded and complete checks produces ready_for_controlled_scaffold_design
- blocked replayResult produces blocked
- runtime activeRuntimeAdded true produces blocked
- runtime activeVerifierAdded true produces blocked
- commandExecutionAdded true produces blocked
- fileScanAdded true produces blocked
- fileWriteAdded true produces blocked
- realDiffValidationAdded true produces blocked
- ledgerProofWriteAdded true produces blocked
- generatedBenchmarkReadAdded true produces blocked
- hiddenBenchmarkSetupAdded true produces blocked
- networkServiceAdded true produces blocked
- software benchmark mismatch produces blocked
- cross-domain benchmark mismatch produces blocked
- proofSurfaceCheck checked false produces blocked
- proofSurfaceCheck missing required surface produces blocked
- proofSurfaceCheck missing readiness version produces blocked
- documentationCheck checked false produces blocked
- documentation missing v0.59 produces blocked
- scaffold plan not plan_only produces blocked
- scaffold plan noRuntimeImplementation false produces blocked
- human approval not required produces blocked
- approval not recorded produces deferred when all blocking gates pass
- replay requiredBeforeControlledScaffold non-empty produces deferred when approval is not recorded
- direction docs file identifies v0.59 as Runtime Safety and Implementation Readiness Gate
- direction docs file still identifies v0.58 as Active Integration Replay Harness
- readiness metadata excluded from tracked proof surface fixture
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- readiness gate does not mutate input

10. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- runtime safety readiness version
- active integration replay harness version
- readiness gate ids
- open readiness issue ids
- blocking reason ids
- deferred reason ids
- scaffold plan id
- replay event ids
- replay gate ids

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

Commit only after all required readiness gate work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.59 runtime safety readiness gate commit message.
