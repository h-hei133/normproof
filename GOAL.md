# v0.56 Goal: Active Integration Design Proposal

NormProof v0.56 should add an active integration design proposal for project development feedback.

This milestone turns the v0.55 decision gate result into a verifiable design proposal.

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
- active integration decision gate

The next step is not to connect runtime.

The next step is to define the design boundary for future controlled active integration.

The design proposal should answer:

- what active integration is allowed to design
- what active integration is not allowed to do
- what compact adapter inputs are allowed
- what compact adapter outputs are allowed
- what must stay outside proof surfaces
- what must require explicit human approval
- what must be completed before implementation scaffold work begins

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

Do not execute commands inside design proposal code.

Do not scan files inside design proposal code.

Do not read or write project files inside design proposal code.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let design proposal metadata become proof evidence.

Do not write design proposal metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from contract tests.

Do not run benchmark runners as hidden setup in contract tests.

Do not add a server, daemon, database, User Interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Design Proposal Module

Add a pure active integration design proposal module.

Suggested path:

- src/contracts/proof/project-development-feedback/active-integration-design-proposal.ts

Add central export if consistent with existing contract exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION
- ActiveIntegrationDesignProposalStatus
- ProjectDevelopmentActiveIntegrationDesignProposalInput
- ProjectDevelopmentActiveIntegrationDesignProposalResult
- buildProjectDevelopmentActiveIntegrationDesignProposal

Use proposal version 0.56.

4. Required Input Shape

ProjectDevelopmentActiveIntegrationDesignProposalInput should include:

- proposalVersion
- decisionResult
- scope
- allowedAdapterInputs
- allowedAdapterOutputs
- forbiddenRuntimeActions
- proofSurfaceExclusionPolicy
- humanApprovalPolicy
- implementationStages
- createdAt
- noRuntimeProofBehavior

Rules:

- proposalVersion must be 0.56
- decisionResult must be from v0.55 active integration decision gate
- decisionResult status must be ready_for_active_integration_design
- decisionResult canProceedToActiveIntegrationDesign must be true
- scope must be metadata-only
- allowedAdapterInputs must be compact and non-empty
- allowedAdapterOutputs must be compact and non-empty
- forbiddenRuntimeActions must include command execution, file scan, file write, real diff validation, ledger proof write, hidden benchmark setup, network service
- proofSurfaceExclusionPolicy must declare that proposal metadata is excluded from ledger and context bundle proof surfaces
- humanApprovalPolicy must declare which future actions require explicit human approval
- implementationStages must be compact, ordered, and non-empty
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

5. Required Supporting Shapes

Scope shape:

- mode
- domain
- allowedPurpose
- disallowedPurpose
- noRuntimeProofBehavior

Rules:

- mode must be design_only
- domain must be project-development
- allowedPurpose must be compact and non-empty
- disallowedPurpose must be compact and non-empty
- noRuntimeProofBehavior must be true

Allowed adapter input shape:

- inputId
- kind
- authority
- compactSummary
- rawContentAllowed
- noRuntimeProofBehavior

Rules:

- inputId must be compact
- kind must be compact
- authority must be A0, A1, A2, A3, or A4
- compactSummary must be compact
- rawContentAllowed must be false
- noRuntimeProofBehavior must be true

Allowed adapter output shape:

- outputId
- kind
- mapsTo
- compactSummary
- rawContentAllowed
- noRuntimeProofBehavior

Rules:

- outputId must be compact
- kind must be compact
- mapsTo must be HostFeedbackStepSubmission, EvidenceHandoffBundle, or DecisionGateInput
- compactSummary must be compact
- rawContentAllowed must be false
- noRuntimeProofBehavior must be true

ProofSurfaceExclusionPolicy shape:

- excludesLedgerEvidenceRegistry
- excludesLedgerEvidenceBindings
- excludesContextEvidenceCards
- excludesContextRequiredEvidence
- forbiddenMetadataIds
- noRuntimeProofBehavior

Rules:

- all exclusion booleans must be true
- forbiddenMetadataIds must be compact and non-empty
- noRuntimeProofBehavior must be true

HumanApprovalPolicy shape:

- requiredForRuntimeExecution
- requiredForLedgerWrite
- requiredForNetworkService
- requiredForBenchmarkExpectationChange
- requiredForRunInputsChange
- noRuntimeProofBehavior

Rules:

- all required flags must be true
- noRuntimeProofBehavior must be true

Implementation stage shape:

- stageId
- order
- title
- allowedWork
- forbiddenWork
- exitGate
- noRuntimeProofBehavior

Rules:

- stageId must be compact
- order must be positive integer
- stages must have strictly increasing order
- title must be compact
- allowedWork must be compact and non-empty
- forbiddenWork must be compact and non-empty
- exitGate must be compact
- noRuntimeProofBehavior must be true

6. Required Result Shape

ProjectDevelopmentActiveIntegrationDesignProposalResult should include:

- proposalVersion
- status
- proposalId
- acceptedDecisionVersion
- designGateIds
- openDesignIssueIds
- requiredBeforeImplementation
- noRuntimeProofBehavior

Allowed status values:

- design_ready
- blocked

Rules:

- design_ready requires no openDesignIssueIds
- design_ready requires requiredBeforeImplementation non-empty
- blocked requires at least one openDesignIssueId
- acceptedDecisionVersion must be 0.55
- noRuntimeProofBehavior must be true

7. Required Proposal Checks

The builder should check:

- decisionResult is ready_for_active_integration_design
- decisionResult canProceedToActiveIntegrationDesign is true
- scope is design_only
- allowed adapter inputs are compact and rawContentAllowed false
- allowed adapter outputs are compact and rawContentAllowed false
- forbiddenRuntimeActions covers all required forbidden actions
- proofSurfaceExclusionPolicy covers all four proof surfaces
- proofSurfaceExclusionPolicy forbiddenMetadataIds includes proposal version and proposal id
- humanApprovalPolicy requires approval for runtime execution, ledger write, network service, benchmark expectation change, and RunInputs change
- implementationStages are ordered
- implementationStages include at least design, replay, readiness, and controlled scaffold stages
- noRuntimeProofBehavior is true throughout

8. Direction Docs

Update direction docs if needed.

The direction docs should identify:

- v0.55 as Active Integration Decision Gate
- v0.56 as Active Integration Design Proposal

Do not broadly rewrite docs.

Remove or adjust stale next-step text if it still says an older completed version is the current next step.

9. Required Tests

Add focused tests proving:

- proposal version is 0.56
- central export exists
- ready decision input produces design_ready
- blocked decision input produces blocked
- decisionResult canProceedToActiveIntegrationDesign false produces blocked
- scope mode not design_only produces blocked
- rawContentAllowed true in allowed input rejected
- rawContentAllowed true in allowed output rejected
- missing command execution in forbiddenRuntimeActions produces blocked
- missing ledger proof write in forbiddenRuntimeActions produces blocked
- missing hidden benchmark setup in forbiddenRuntimeActions produces blocked
- missing network service in forbiddenRuntimeActions produces blocked
- incomplete proofSurfaceExclusionPolicy produces blocked
- forbiddenMetadataIds missing proposal version produces blocked
- forbiddenMetadataIds missing proposal id produces blocked
- incomplete humanApprovalPolicy produces blocked
- unordered implementation stages rejected
- missing replay stage produces blocked
- missing readiness stage produces blocked
- missing controlled scaffold stage produces blocked
- direction docs file identifies v0.56 as Active Integration Design Proposal
- direction docs file still identifies v0.55 as Active Integration Decision Gate
- design proposal metadata excluded from tracked proof surface fixture
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable

10. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- active integration design proposal version
- active integration decision version
- proposal id
- design gate ids
- open design issue ids
- adapter input ids
- adapter output ids
- implementation stage ids
- proof surface forbidden metadata ids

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

Commit only after all required design proposal work is implemented and all verification commands pass.

Use a concise v0.56 active integration design proposal commit message.
