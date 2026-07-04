# v0.54 Goal: Self-Development Dogfood Scenario

NormProof v0.54 should add a self-development dogfood scenario for project development feedback.

This milestone proves that the adapter shell can model a NormProof project development task using compact metadata only.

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

The next step is to dogfood the flow on a NormProof project development task.

The scenario should model:

- a host claims a project development step is partially done
- changed files metadata is present
- typecheck evidence is missing
- test evidence is missing
- benchmark evidence is missing
- NormProof returns repair_required
- host returns compact typecheck evidence
- NormProof still returns repair_required for test and benchmark evidence
- host returns compact test and benchmark evidence
- NormProof returns continue_allowed
- finalCanFinalize is true

This version should also fix the remaining v0.53.1 note:

- add a test that reads the real direction docs file and verifies v0.54 is Self-Development Dogfood Scenario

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

Do not execute commands inside dogfood scenario code.

Do not scan files inside dogfood scenario code.

Do not read or write project files inside dogfood scenario code.

Do not validate real command output.

Do not validate real git diff.

Do not call real CI.

Do not let dogfood scenario metadata become proof evidence.

Do not write dogfood scenario metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Scenario Module

Add a pure self-development dogfood scenario module.

Suggested path:

- src/contracts/proof/project-development-feedback/self-development-dogfood-scenario.ts

Add central export if consistent with existing contract exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION
- ProjectDevelopmentDogfoodScenarioInput
- ProjectDevelopmentDogfoodScenarioResult
- runProjectDevelopmentDogfoodScenario

Use scenario version 0.54.

4. Required Input Shape

ProjectDevelopmentDogfoodScenarioInput should include:

- scenarioVersion
- profile
- session
- initialSubmission
- typecheckHandoffBundle
- finalHandoffBundle
- packetIdPrefix
- resultIdPrefix
- firstIteration
- maxRetryHint

Rules:

- scenarioVersion must be 0.54
- profile must validate with validateProjectDevelopmentFeedbackProfile
- session must validate with validateHostFeedbackSession
- session status must be open
- initialSubmission must validate with validateHostFeedbackStepSubmission using session
- typecheckHandoffBundle must validate as EvidenceHandoffBundle
- finalHandoffBundle must validate as EvidenceHandoffBundle
- packetIdPrefix and resultIdPrefix must be compact non-empty strings
- firstIteration must be non-negative integer
- maxRetryHint must be non-negative integer

5. Required Result Shape

ProjectDevelopmentDogfoodScenarioResult should include:

- scenarioVersion
- shellResult
- scenarioSummary
- noRuntimeProofBehavior

scenarioSummary should include:

- initialStatus
- afterTypecheckStatus
- finalStatus
- finalCanFinalize
- satisfiedEvidenceIds
- remainingMissingEvidenceIds

Rules:

- initialStatus must be repair_required
- afterTypecheckStatus must be repair_required
- finalStatus must be continue_allowed
- finalCanFinalize must be true
- satisfiedEvidenceIds must include typecheck, test, and benchmark command plus exit code evidence ids
- remainingMissingEvidenceIds must be empty at the end
- noRuntimeProofBehavior must be true

6. Required Scenario Behavior

The scenario should:

1. Validate input.
2. Build a second submission from the initial submission and typecheck handoff bundle.
3. Build a third submission from the second submission and final handoff bundle.
4. Keep all data compact metadata only.
5. Mark handoff evidence as present in the next submission request evidenceSummary.
6. Sync evidencePointers with the request evidenceSummary.
7. Keep open obligations after typecheck as test_evidence_present and benchmark_evidence_present.
8. Clear open obligations after final handoff.
9. Run runProjectDevelopmentFeedbackAdapterShell.
10. Return the shell result and scenario summary.

Do not mutate input objects.

Do not execute commands.

Do not read files.

Do not create proof evidence.

7. Required Compact Scenario Details

Initial submission should model a NormProof project development task:

- changed_files present
- typecheck_command missing
- typecheck_exit_code missing
- test_command missing
- test_exit_code missing
- benchmark_command missing
- benchmark_exit_code missing
- open obligations include typecheck_evidence_present, test_evidence_present, benchmark_evidence_present

Typecheck handoff should provide:

- typecheck_command
- typecheck_exit_code

Final handoff should provide:

- test_command
- test_exit_code
- benchmark_command
- benchmark_exit_code

No fixture or scenario text may include raw command output, raw file bodies, raw diffs, raw dataset rows, raw paper bodies, or final answer bodies.

8. Required Fixtures

Add compact tracked fixtures if useful.

Suggested path:

- test/fixtures/project-development-feedback/self-development-dogfood/initial-submission.json
- test/fixtures/project-development-feedback/self-development-dogfood/typecheck-handoff-bundle.json
- test/fixtures/project-development-feedback/self-development-dogfood/final-handoff-bundle.json

Fixtures may reuse existing v0.51 and v0.52 fixture structure.

Fixtures must remain compact metadata only.

9. Required Rejections

The scenario must reject:

- invalid scenarioVersion
- invalid profile
- invalid session
- session status not open
- invalid initial submission
- typecheck handoff with non-typecheck evidence
- final handoff missing test evidence
- final handoff missing benchmark evidence
- handoff source mismatch
- handoff session mismatch
- handoff run mismatch
- handoff loop mismatch
- final status not continue_allowed
- finalCanFinalize false

10. Required Tests

Add focused tests proving:

- scenario version is 0.54
- central export exists
- compact self-development dogfood scenario returns repair_required, repair_required, continue_allowed
- first packet requires typecheck, test, and benchmark evidence
- after typecheck handoff, typecheck evidence is satisfied
- after typecheck handoff, test and benchmark evidence are still missing
- final handoff satisfies test and benchmark evidence
- final status is continue_allowed
- finalCanFinalize is true
- scenario summary has remainingMissingEvidenceIds empty
- invalid scenarioVersion rejected
- session status not open rejected
- invalid initial submission rejected
- typecheck handoff with non-typecheck evidence rejected
- final handoff missing test evidence rejected
- final handoff missing benchmark evidence rejected
- handoff source mismatch rejected
- handoff session mismatch rejected
- handoff run mismatch rejected
- handoff loop mismatch rejected
- final status invariant enforced
- direction docs file identifies v0.54 as Self-Development Dogfood Scenario
- direction docs file still identifies v0.53 as Adapter Shell Test Harness
- dogfood scenario metadata excluded from tracked proof surface fixture
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable

11. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- dogfood scenario version
- adapter shell version
- adapter boundary version
- evidence handoff version
- profile id
- session id
- submission ids
- request ids
- shell step result ids
- handoff bundle ids
- handoff item evidence ids
- packet ids
- run id
- loop id
- feedback item ids
- repair instruction ids
- source template ids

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

Commit only after all required dogfood scenario work and direction docs test cleanup are implemented and all verification commands pass.

Use a concise v0.54 self-development dogfood scenario commit message.
