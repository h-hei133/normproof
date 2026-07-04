# v0.53 Goal: Adapter Shell Test Harness

NormProof v0.53 should add the project development adapter shell test harness.

This milestone connects the v0.51 adapter boundary, v0.52 evidence handoff, and v0.49 loop harness in one deterministic test-level shell.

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

The next missing piece is a test-level shell that proves these pieces can work together.

The shell should model:

- host submits step
- NormProof returns feedback packet
- host returns compact evidence handoff
- host submits next step
- NormProof continues
- final packet becomes continue_allowed

This version should also clean up two v0.52 notes:

- direction docs check should read the actual direction docs file, not only GOAL.md
- handoff validation in the shell should check handoff items against the next submission request and evidence pointers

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

Do not execute commands inside adapter shell code.

Do not scan files inside adapter shell code.

Do not read or write project files inside adapter shell code.

Do not validate real command output.

Do not validate real git diff.

Do not let adapter shell metadata become proof evidence.

Do not write adapter shell metadata into ledger evidenceRegistry or evidenceBindings.

Do not let shell ids, shell result ids, handoff ids, handoff item ids, session ids, submission ids, feedback packet ids, item ids, repair ids, profile ids, template ids, adapter boundary versions, evidence handoff versions, or shell versions close current obligations.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Harness

Add a pure adapter shell test harness.

Suggested path:

- src/contracts/proof/project-development-feedback/adapter-shell-harness.ts

Add central export if consistent with existing contract exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION
- ProjectDevelopmentFeedbackAdapterShellInput
- ProjectDevelopmentFeedbackAdapterShellResult
- runProjectDevelopmentFeedbackAdapterShell

Use shell version 0.53.

4. Required Input Shape

ProjectDevelopmentFeedbackAdapterShellInput should include:

- shellVersion
- profile
- session
- submissions
- handoffBundles
- packetIdPrefix
- resultIdPrefix
- firstIteration
- maxRetryHint

Rules:

- shellVersion must be 0.53
- session must validate with validateHostFeedbackSession
- profile must validate with validateProjectDevelopmentFeedbackProfile
- submissions must contain at least two items
- every submission must validate with validateHostFeedbackStepSubmission using the session
- handoffBundles length must equal submissions length minus one
- firstIteration must be non-negative integer
- maxRetryHint must be non-negative integer
- packetIdPrefix and resultIdPrefix must be compact non-empty strings
- session status must be open

5. Required Result Shape

ProjectDevelopmentFeedbackAdapterShellResult should include:

- shellVersion
- stepResults
- handoffResults
- terminalStatus
- finalCanFinalize
- noRuntimeProofBehavior

Rules:

- stepResults must contain one HostFeedbackStepResult per submission
- handoffResults must contain one EvidenceHandoffValidationResult per handoff bundle
- terminalStatus must equal the final step result packet status
- finalCanFinalize must equal the final step result packet loopState.canFinalize
- noRuntimeProofBehavior must be true

6. Required Shell Behavior

The shell should:

1. Validate session and profile.
2. Validate all submissions through the v0.51 adapter boundary.
3. Run the v0.49 project development feedback loop using submissions mapped to HostStepRequest.
4. Wrap each loop packet into a HostFeedbackStepResult.
5. Validate each step result through the v0.51 adapter boundary.
6. Validate each handoff bundle against the previous step result through the v0.52 evidence handoff contract.
7. Check that every provided handoff evidence id appears in the next submission request evidenceSummary as present with status present.
8. Check that every provided handoff evidence id appears in the next submission evidencePointers as present with status present.
9. Check that next submission evidence metadata matches handoff item kind and authority.
10. Return terminalStatus and finalCanFinalize from the final step result.

Do not mutate input objects.

Do not execute commands.

Do not read files.

Do not create proof evidence.

7. Required Shell Scenario

Tests should prove a three-step project development flow:

Step 1:

- typecheck evidence missing
- test evidence missing
- benchmark evidence missing
- shell returns repair_required

Handoff 1:

- only typecheck command and exit code evidence are present

Step 2:

- typecheck evidence present
- test evidence missing
- benchmark evidence missing
- shell returns repair_required

Handoff 2:

- test command and exit code evidence are present
- benchmark command and exit code evidence are present

Step 3:

- typecheck evidence present
- test evidence present
- benchmark evidence present
- open obligations empty
- shell returns continue_allowed
- finalCanFinalize true

Use existing profile, v0.46 fixture, v0.51 adapter boundary fixtures, and v0.52 handoff fixture patterns where useful.

Add new compact tracked fixtures only if they make the shell test clearer.

8. Required Rejections

The shell must reject:

- invalid shellVersion
- invalid session
- invalid profile
- fewer than two submissions
- handoffBundles length mismatch
- session status not open
- submission sessionId mismatch
- submission runId mismatch
- submission loopId mismatch
- non-increasing submissionIndex
- non-increasing request stepIndex
- request createdAt order moving backward
- handoff sourceResultId mismatch
- handoff sourcePacketId mismatch
- handoff runId mismatch
- handoff loopId mismatch
- handoff sessionId mismatch
- handoff evidence not present in next submission request
- handoff evidence not present in next submission evidencePointers
- handoff evidence authority mismatch with next submission
- handoff evidence kind mismatch with next submission
- request after continue_allowed
- final step still repair_required

9. v0.52 Cleanup Requirements

9.1 Direction docs check

Update the v0.52 or v0.53 tests so the direction docs check reads:

- docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md

It should verify:

- v0.52 is Evidence Handoff Contract
- v0.53 is Adapter Shell Test Harness

Do not rely only on GOAL.md for this check.

9.2 Handoff to submission consistency

The v0.53 shell must check that handoff items are reflected in the next submission request and evidence pointers.

This resolves the remaining v0.52 note that evidence handoff did not yet connect kind and authority back to the next submission.

10. Required Tests

Add focused tests proving:

- shell version is 0.53
- central export exists
- deterministic three-step shell returns repair_required, repair_required, continue_allowed
- first step result requires typecheck, test, and benchmark evidence
- first handoff result satisfies only typecheck evidence
- second step result no longer requires typecheck evidence
- second step result still requires test and benchmark evidence
- second handoff result satisfies test and benchmark evidence
- final step result is continue_allowed
- finalCanFinalize is true
- invalid shellVersion rejected
- fewer than two submissions rejected
- handoffBundles length mismatch rejected
- session status not open rejected
- submission sessionId mismatch rejected
- submission runId mismatch rejected
- submission loopId mismatch rejected
- non-increasing submissionIndex rejected
- non-increasing request stepIndex rejected
- createdAt moving backward rejected
- handoff sourceResultId mismatch rejected
- handoff sourcePacketId mismatch rejected
- handoff runId mismatch rejected
- handoff loopId mismatch rejected
- handoff sessionId mismatch rejected
- handoff evidence missing from next request rejected
- handoff evidence missing from next evidence pointer rejected
- handoff evidence authority mismatch rejected
- handoff evidence kind mismatch rejected
- request after continue_allowed rejected
- final repair_required rejected
- direction docs identify v0.52 and v0.53 correctly
- adapter shell metadata excluded from tracked proof surface fixture
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable

11. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- adapter shell version
- adapter boundary version
- evidence handoff version
- session id
- submission ids
- shell step result ids
- handoff bundle ids
- handoff item evidence ids
- packet ids
- request ids
- run id
- loop id
- feedback item ids
- repair instruction ids
- profile id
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

Commit only after all required adapter shell harness work and v0.52 cleanup work are implemented and all verification commands pass.

Use a concise v0.53 adapter shell test harness commit message.
