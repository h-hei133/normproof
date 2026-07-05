# v0.67 Goal: Capability Map and Duplicate Work Guard

NormProof v0.67 should record the current completed capability surface and add tests that prevent future work from treating completed contract-level capabilities as missing.

This milestone is a documentation and guard milestone.

This is not a runtime proof change.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

The project already has a large set of project-development feedback capabilities.

This milestone should make the current capability state explicit so later milestones do not rebuild existing pieces or conflict with established boundaries.

The goal is to document what exists, what level it exists at, and what is still not implemented.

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

Do not let feedback metadata become proof evidence.

Do not let controlled scaffold metadata become proof evidence.

Do not write feedback or scaffold metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, database, user interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Capability Map

Add a compact capability map document under docs/architecture.

The document must describe the current project capability state without adding new product behavior.

It must include these sections:

- proof kernel capabilities
- project-development feedback contract capabilities
- project-development feedback profile capabilities
- packet builder capability
- exchange harness capability
- loop harness capability
- adapter boundary capability
- evidence handoff capability
- adapter shell capability
- self-development dogfood capability
- active integration decision capability
- active integration design proposal capability
- host adapter invocation capability
- active integration replay capability
- runtime safety readiness capability
- controlled scaffold capability chain
- controlled scaffold structure lock
- norm source capability
- explicitly not implemented capabilities

For each section, record:

- capability name
- owning files
- current level
- implemented status
- not implemented scope
- proof-surface boundary
- next-safe-use note

Use these current levels only:

- proof-runtime
- contract-level
- test-harness
- metadata-only
- source-pack
- documentation-lock
- not-implemented

4. Required Existing Capability Inventory

The capability map must clearly say the following are already implemented and must not be rebuilt under new names:

- HostStepRequest
- GateFeedbackPacket
- GateFeedbackItem
- RepairInstruction
- LoopStateSnapshot
- HostResumePolicy
- ProjectDevelopmentFeedbackProfile
- ProjectDevelopmentFeedbackPacketBuilder
- ProjectDevelopmentFeedbackExchangeHarness
- ProjectDevelopmentFeedbackLoopHarness
- HostFeedbackSession
- HostFeedbackStepSubmission
- HostFeedbackStepResult
- HostFeedbackRetrySubmission
- EvidenceHandoffBundle
- ProjectDevelopmentFeedbackAdapterShell
- ProjectDevelopmentDogfoodScenario
- ProjectDevelopmentActiveIntegrationDecisionGate
- ProjectDevelopmentActiveIntegrationDesignProposal
- ProjectDevelopmentHostAdapterInvocationContract
- ProjectDevelopmentActiveIntegrationReplayHarness
- ProjectDevelopmentRuntimeSafetyReadinessGate
- ProjectDevelopmentControlledActiveIntegrationScaffold
- ControlledScaffoldIntake
- ControlledScaffoldRuntimeRun
- ControlledScaffoldResume
- ControlledScaffoldDryRunPacket
- ControlledScaffoldReviewSummary

5. Required Not Implemented Inventory

The capability map must clearly say the following are not currently implemented:

- production active runtime loop
- real host resume protocol
- real command execution adapter
- real file scanning adapter
- real file reading adapter
- real diff validation adapter
- real Continuous Integration invocation
- runtime verifier for controlled scaffold
- feedback metadata as proof evidence
- controlled scaffold metadata as proof evidence
- full software-development source pack
- full database-development source pack
- full academic-research source pack
- full reverse-research source pack
- explicit Key-Value Cache friendly context policy

6. Required Tests

Add focused tests proving:

- the capability map exists
- the capability map has every required section
- the capability map marks existing capabilities as implemented
- the capability map marks not implemented capabilities as not implemented
- the capability map does not contain user reserved wording
- the capability map does not contain raw content sentinels
- key existing capability exports still exist from the central contract surface
- v0.66 controlled scaffold structure lock remains complete
- architecture-boundary tests remain strong
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup

7. Existing Boundaries To Preserve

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

8. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

9. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.67 capability map commit message.
