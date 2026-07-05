# v0.71 Goal: Source-backed Dogfood Scenario v2

NormProof v0.71 should add a source-backed project-development dogfood scenario that combines the existing feedback loop, software-development source alignment, and context budget policy.

This milestone creates a test-level scenario and a pure alignment link audit.

This is a contract, source-alignment, and test-harness milestone.

This is not a runtime proof change.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.67 locked the capability map.

v0.68 added the context budget and compact delta contract.

v0.69 and v0.69.1 added the software-development source pack.

v0.70 added a proposal-only alignment between software-development source atoms and the existing project-development feedback profile.

v0.71 should connect these pieces in a source-backed dogfood scenario v2.

This milestone should also strengthen the v0.70 alignment by adding a pure link audit that validates cross-file ids when parsed objects are provided by tests.

The link audit must not read files.

The link audit must not call runtime.

The link audit must not call policy.

The link audit must not call adapters.

The link audit must not write artifacts.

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

Do not change project-development feedback profile behavior.

Do not change controlled scaffold result shapes.

Do not change context budget result semantics.

Do not change profile source alignment result semantics except adding pure audit output.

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

Do not let source-pack metadata become proof evidence.

Do not let alignment metadata become proof evidence.

Do not let dogfood v2 metadata become proof evidence.

Do not let context budget metadata become proof evidence.

Do not let feedback metadata become proof evidence.

Do not let controlled scaffold metadata become proof evidence.

Do not write source-pack, alignment, dogfood v2, context budget, feedback, or scaffold metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, data store service, user interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Alignment Link Audit

Add a pure alignment link audit for v0.70 profile source alignment.

It may live beside the v0.70 alignment contract.

It should accept already parsed objects:

- ProjectDevelopmentProfileSourceAlignmentProposal
- NormSourcePack
- ProjectDevelopmentFeedbackProfile

It should return a compact result object.

Required result fields:

- auditVersion
- status
- checkedAlignmentEntryIds
- checkedSourceAtomIds
- checkedSourceIds
- checkedProfileObligationIds
- checkedEvidenceRequirementIds
- checkedFeedbackTemplateIds
- missingSourceAtomIds
- missingSourceIds
- missingProfileObligationIds
- missingEvidenceRequirementIds
- missingFeedbackTemplateIds
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use auditVersion 0.71.

Allowed status values:

- passed
- failed

The audit must not throw for normal missing ids.

The audit should return failed with missing id arrays.

The audit should throw only for invalid shape inputs that fail existing validators.

The audit must stay pure and metadata-only.

4. Required Dogfood Scenario v2

Add a project-development dogfood scenario v2 under contracts or test-harness ownership.

It should reuse existing contracts and helpers where possible.

It must not replace the v0.54 dogfood scenario.

It must not replace adapter shell harness.

It must not replace context budget contract.

It must not replace source alignment proposal.

It should connect:

- existing project-development feedback profile
- software-development source pack
- profile source alignment proposal
- alignment link audit
- existing GateFeedbackPacket flow
- existing evidence handoff ideas
- context budget packet projection

The scenario should prove a compact three-step process:

Step 1:

- host has a partial development claim
- typecheck evidence is missing
- test evidence is missing
- benchmark evidence is missing
- proof-surface or known-notes metadata is not yet declared where required
- output remains repair_required
- context packet uses initial-delta

Step 2:

- typecheck evidence is present
- some metadata is declared
- test and benchmark evidence remain missing
- output remains repair_required
- context packet uses retry-delta

Step 3:

- typecheck, test, and benchmark evidence are present
- required compact metadata is declared
- output becomes continue_allowed
- context packet uses retry-delta
- final canFinalize is true

5. Required Dogfood v2 Result

Add a compact result shape with:

- scenarioVersion
- status
- sourcePackVersion
- alignmentVersion
- alignmentAuditVersion
- contextBudgetVersion
- stepStatuses
- contextDeltaKinds
- finalCanFinalize
- satisfiedEvidenceIds
- remainingMissingEvidenceIds
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noRuntimeProofBehavior

Use scenarioVersion 0.71.

Allowed status values:

- passed
- failed

The happy path should return passed.

Any missing alignment audit should return failed.

Any final repair_required should return failed.

Any context packet validation failure should return failed or throw only for invalid fixture shape.

6. Required Tests

Add focused tests proving:

- alignment link audit passes for current v0.70 alignment, software-development source pack, and project-development feedback profile
- alignment link audit returns failed for a missing source atom id
- alignment link audit returns failed for a missing source id
- alignment link audit returns failed for a missing profile obligation id
- alignment link audit returns failed for a missing evidence requirement id
- alignment link audit returns failed for a missing feedback template id
- audit output keeps currentBehaviorUnchanged true
- audit output keeps proofSurfaceBehaviorUnchanged true
- audit output keeps noRuntimeProofBehavior true
- dogfood scenario v2 returns passed on happy path
- dogfood scenario v2 statuses are repair_required, repair_required, continue_allowed
- dogfood scenario v2 context delta kinds are initial-delta, retry-delta, retry-delta
- dogfood scenario v2 finalCanFinalize is true
- dogfood scenario v2 has no remaining missing evidence on happy path
- dogfood scenario v2 uses source alignment and context budget versions
- dogfood scenario v2 metadata is not proof evidence
- existing v0.54 dogfood scenario remains unchanged
- existing project-development feedback profile behavior remains unchanged
- context budget version remains 0.68
- profile source alignment version remains 0.70
- v0.66 controlled scaffold structure lock remains complete
- architecture-boundary tests remain strong
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup

7. Capability Map Update

Update the capability map minimally.

Add source-backed dogfood scenario v2 as implemented with test-harness level.

Add profile source alignment link audit as implemented with contract-level or metadata-only level.

Keep software-development source pack implemented.

Keep project-development profile source alignment implemented.

Keep database-development, academic-research, and reverse-research source packs not implemented.

Keep production active runtime loop, real host resume protocol, real command execution adapter, real file scanning adapter, real file reading adapter, real diff validation adapter, real Continuous Integration invocation, runtime verifier for controlled scaffold, feedback metadata as proof evidence, and controlled scaffold metadata as proof evidence marked as not implemented.

8. Existing Boundaries To Preserve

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

9. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

10. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.71 source-backed dogfood commit message.
