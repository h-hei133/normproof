# v0.47 Goal: Project Development Feedback Packet Builder

NormProof v0.47 should add a pure project development feedback packet builder.

This milestone moves from hand-written feedback packet fixtures toward deterministic packet construction.

This is not active loop execution.

1. Purpose

Build a GateFeedbackPacket from:

- a validated HostStepRequest
- the v0.45 project development feedback profile
- selected feedback template ids

The goal is to show how NormProof can turn an in-progress host state into structured repair feedback before final completion.

This version must stay pure and test-only in effect. It must not connect to runtime execution.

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

Do not add file scanning in the builder.

Do not execute commands in the builder.

Do not read or write files in the builder.

Do not let builder metadata become proof evidence.

Do not write builder metadata into ledger evidenceRegistry or evidenceBindings.

Do not let builder-produced packet ids, item ids, repair ids, profile ids, or template ids close current obligations.

Do not add a server, daemon, database, UI, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Builder

Add a pure builder.

Suggested path:

- src/contracts/proof/project-development-feedback-packet-builder.ts

Add central export if consistent with existing proof contract exports.

The builder should expose:

- PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION
- ProjectDevelopmentFeedbackPacketBuildInput
- buildProjectDevelopmentFeedbackPacket

Use builder version 0.47.

Input shape:

- builderVersion
- request
- profile
- packetId
- sourceTemplateIds
- iteration
- maxRetryHint

The builder must return a GateFeedbackPacket.

The builder must call or rely on existing validators:

- validateHostStepRequest
- validateProjectDevelopmentFeedbackProfile
- validateGateFeedbackPacket

4. Required Builder Rules

The builder must reject:

- builderVersion other than 0.47
- empty sourceTemplateIds
- duplicate sourceTemplateIds
- unknown sourceTemplateIds
- source templates whose obligationId is not open in request.openObligationIds
- source templates whose missingEvidenceIds are not present as missing evidence in request.evidenceSummary
- invalid request
- invalid profile
- invalid packet output

The builder must construct:

- packetId from input
- requestId from request
- runId from request
- loopId from request
- status repair_required
- noRuntimeProofBehavior true
- one open feedback item per selected source template
- one repair instruction per open feedback item
- loopState.openObligationIds from selected template obligation ids
- loopState.canFinalize false
- resumePolicy.resumeAllowed true
- resumePolicy.nextExpectedAction provide_verification_evidence
- resumePolicy.requiredEvidenceBeforeRetry as the union of selected template missingEvidenceIds
- resumePolicy.maxRetryHint from input
- resumePolicy.humanApprovalRequired true if any selected template requiresHumanApproval is true

5. Item and Repair Construction

Each feedback item must derive from its source template:

- obligationId
- severity
- reasonCode
- message
- missingEvidenceIds

Each feedback item must use:

- status open
- blockingUntilResolved true when severity is blocking
- source gate
- at least one suggestedRepairInstructionId

Each repair instruction must derive from its source template:

- obligationId
- instruction from repairInstruction
- expectedEvidenceIds from missingEvidenceIds
- resumeHint
- requiresHumanApproval

Each repair instruction must use compact allowedActions and forbiddenActions.

For the three verification templates, use deterministic allowed actions:

- missing_typecheck_evidence uses run_typecheck and attach_evidence_pointers
- missing_test_evidence uses run_tests and attach_evidence_pointers
- missing_benchmark_evidence uses run_benchmark and attach_evidence_pointers

Use attach_raw_output as a forbidden action for these verification templates.

6. Required Fixture Alignment

Use the existing v0.46 fixture as the expected output target.

The builder test should read:

- norm-packs/project-development-v0/feedback-profile.json
- test/fixtures/project-development-feedback/missing-verification-evidence-packet.json

Then build a packet from:

- fixture.hostStepRequest
- profile
- fixture.sourceTemplateIds
- fixture.gateFeedbackPacket.packetId
- fixture.gateFeedbackPacket.loopState.iteration
- fixture.gateFeedbackPacket.resumePolicy.maxRetryHint

The built packet must equal fixture.gateFeedbackPacket.

Do not rewrite the fixture unless required by a legitimate validator rule.

7. Required Tests

Add tests proving:

- project development feedback profile validates
- v0.46 fixture still validates
- builder version is 0.47
- builder output equals the v0.46 fixture gateFeedbackPacket
- builder output validates with validateGateFeedbackPacket
- builder rejects empty sourceTemplateIds
- builder rejects duplicate sourceTemplateIds
- builder rejects unknown sourceTemplateIds
- builder rejects source templates whose obligationId is not open in request.openObligationIds
- builder rejects source templates whose missingEvidenceIds are not missing in request.evidenceSummary
- builder preserves requestId, runId, and loopId
- builder produces repair_required
- builder produces canFinalize false
- builder produces one repair instruction per selected template
- builder resumePolicy.requiredEvidenceBeforeRetry contains all selected missing evidence ids
- builder and fixture ids do not enter ledger evidenceRegistry or evidenceBindings
- builder and fixture ids do not enter context bundle evidenceCards or requiredEvidence fields
- no contract test imports or runs benchmark runners as hidden setup
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable

8. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:cross-domain
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

9. Commit

Commit only after all required builder work is implemented and all verification commands pass.

Use a concise v0.47 project development feedback packet builder commit message.
