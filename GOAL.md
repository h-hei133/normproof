# v0.55 Goal: Active Integration Decision Gate

NormProof v0.55 should add an active integration decision gate for project development feedback.

This milestone decides whether the project is ready to move toward active integration design.

This is not active integration.

This is not active loop execution.

1. Purpose

The project now has:

- host feedback contracts
- project development feedback profile
- packet fixture
- packet builder
- exchange harness
- loop harness
- adapter boundary contract
- evidence handoff contract
- adapter shell harness
- self-development dogfood scenario

The next step is not to connect runtime.

The next step is to add a decision gate that answers:

- are the contract layers complete enough to design active integration
- are benchmark totals stable
- did the dogfood scenario prove the intended feedback path
- did feedback metadata stay out of proof surfaces
- are docs aligned with the next integration phase
- are runtime boundaries still closed

This version should also fix the remaining v0.54 note:

- dogfood proof-surface exclusion should include all generated request ids, not only the initial request id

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

Do not execute commands inside decision gate code.

Do not scan files inside decision gate code.

Do not read or write project files inside decision gate code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let decision gate metadata become proof evidence.

Do not write decision gate metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, User Interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Decision Gate Module

Add a pure active integration decision gate module.

Suggested path:

- src/contracts/proof/project-development-feedback/active-integration-decision-gate.ts

Add central export if consistent with existing contract exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION
- ActiveIntegrationDecisionStatus
- ProjectDevelopmentActiveIntegrationDecisionInput
- ProjectDevelopmentActiveIntegrationDecisionResult
- runProjectDevelopmentActiveIntegrationDecisionGate

Use decision version 0.55.

4. Required Input Shape

ProjectDevelopmentActiveIntegrationDecisionInput should include:

- decisionVersion
- profile
- session
- dogfoodResult
- softwareBenchmarkTotals
- crossDomainBenchmarkTotals
- proofSurfaceCheck
- documentationCheck
- boundaryCheck
- sourceTemplateIds
- createdAt
- noRuntimeProofBehavior

Rules:

- decisionVersion must be 0.55
- profile must validate with validateProjectDevelopmentFeedbackProfile
- session must validate with validateHostFeedbackSession
- dogfoodResult must be from v0.54 dogfood scenario
- softwareBenchmarkTotals must equal total 6, proven 2, notProven 3, failed 1
- crossDomainBenchmarkTotals must equal total 23, proven 4, notProven 18, failed 1
- proofSurfaceCheck must declare that all expected metadata ids were checked and excluded
- documentationCheck must declare v0.54 and v0.55 docs alignment
- boundaryCheck must declare no active runtime, no active verifier, no ledger proof write, and no hidden benchmark setup
- sourceTemplateIds must be compact and unique
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

5. Required Supporting Shapes

Benchmark totals shape:

- totalCaseCount
- provenCount
- notProvenCount
- failedCount

ProofSurfaceCheck shape:

- checked
- checkedSurfaceNames
- forbiddenIdsChecked
- generatedRequestIdsIncluded
- noRuntimeProofBehavior

Rules:

- checked must be true
- checkedSurfaceNames must include ledger evidenceRegistry, ledger evidenceBindings, context bundle evidenceCards, context bundle requiredEvidence
- forbiddenIdsChecked must be non-empty
- generatedRequestIdsIncluded must be true
- noRuntimeProofBehavior must be true

DocumentationCheck shape:

- checked
- checkedPath
- v054DogfoodPresent
- v055DecisionGatePresent
- noRuntimeProofBehavior

Rules:

- checked must be true
- checkedPath must be docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md
- v054DogfoodPresent must be true
- v055DecisionGatePresent must be true
- noRuntimeProofBehavior must be true

BoundaryCheck shape:

- activeRuntimeAdded
- activeVerifierAdded
- ledgerProofWriteAdded
- hiddenBenchmarkSetupAdded
- networkServiceAdded
- noRuntimeProofBehavior

Rules:

- all added flags must be false
- noRuntimeProofBehavior must be true

6. Required Result Shape

ProjectDevelopmentActiveIntegrationDecisionResult should include:

- decisionVersion
- status
- canProceedToActiveIntegrationDesign
- satisfiedGateIds
- openGateIds
- blockingReasons
- deferredReasons
- requiredBeforeActiveIntegration
- noRuntimeProofBehavior

Allowed status values:

- ready_for_active_integration_design
- deferred
- blocked

Rules:

- canProceedToActiveIntegrationDesign is true only when status is ready_for_active_integration_design
- ready status requires no blockingReasons and no openGateIds
- blocked status requires at least one blockingReason
- deferred status requires at least one deferredReason
- requiredBeforeActiveIntegration must be empty only for ready status
- noRuntimeProofBehavior must be true

7. Required Gate Checks

The decision gate should check:

- contract profile is valid
- session is valid
- dogfood scenario version is 0.54
- dogfood scenario initialStatus is repair_required
- dogfood scenario afterTypecheckStatus is repair_required
- dogfood scenario finalStatus is continue_allowed
- dogfood finalCanFinalize is true
- dogfood remainingMissingEvidenceIds is empty
- dogfood satisfiedEvidenceIds include typecheck_command, typecheck_exit_code, test_command, test_exit_code, benchmark_command, benchmark_exit_code
- software benchmark totals are stable
- cross-domain benchmark totals are stable
- proof surface check is complete
- generated request ids are included in proof surface check
- documentation check is complete
- boundary check confirms no active runtime behavior
- sourceTemplateIds are present and unique

8. v0.54 Cleanup Requirement

Update dogfood proof-surface exclusion test so forbidden ids include every request id generated by the shell result:

- initial request id
- after typecheck request id
- final request id

Suggested implementation in tests:

- use shellResult.stepResults packet request ids
- keep initialSubmission request id if already checked

Do not change dogfood scenario behavior for this cleanup.

9. Required Tests

Add focused tests proving:

- decision version is 0.55
- central export exists
- ready dogfood input produces ready_for_active_integration_design
- canProceedToActiveIntegrationDesign is true for ready result
- satisfiedGateIds includes dogfood, benchmark, proof surface, docs, and boundary gates
- invalid decisionVersion rejected
- invalid session rejected
- dogfood finalStatus not continue_allowed produces blocked
- dogfood finalCanFinalize false produces blocked
- dogfood missing remaining evidence produces blocked
- missing typecheck evidence in satisfiedEvidenceIds produces blocked
- software benchmark total mismatch produces blocked
- cross-domain benchmark total mismatch produces blocked
- proofSurfaceCheck checked false produces blocked
- generatedRequestIdsIncluded false produces blocked
- documentationCheck checked false produces blocked
- documentationCheck missing v0.55 produces blocked
- boundaryCheck activeRuntimeAdded true produces blocked
- boundaryCheck activeVerifierAdded true produces blocked
- sourceTemplateIds empty rejected
- duplicate sourceTemplateIds rejected
- dogfood proof-surface exclusion includes all generated request ids
- direction docs file identifies v0.55 as Active Integration Decision Gate
- direction docs file still identifies v0.54 as Self-Development Dogfood Scenario
- decision gate metadata excluded from tracked proof surface fixture
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable

10. Direction Docs

Update docs only if needed.

The direction docs should identify:

- v0.54 as Self-Development Dogfood Scenario
- v0.55 as Active Integration Decision Gate

Do not broadly rewrite docs.

11. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- active integration decision version
- dogfood scenario version
- adapter shell version
- adapter boundary version
- evidence handoff version
- profile id
- session id
- sourceTemplateIds
- dogfood generated request ids
- shell step result ids
- handoff bundle ids
- handoff item evidence ids
- packet ids
- run id
- loop id
- feedback item ids
- repair instruction ids
- decision status gate ids

Verify absence from:

- ledger evidenceRegistry
- ledger evidenceBindings
- context bundle evidenceCards
- context bundle requiredEvidence

12. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

13. Commit

Commit only after all required decision gate work and v0.54 cleanup work are implemented and all verification commands pass.

Use a concise v0.55 active integration decision gate commit message.
