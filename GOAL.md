# v0.70 Goal: Project Development Profile Source Alignment

NormProof v0.70 should align the software-development source pack with the existing project-development feedback profile.

This milestone creates an alignment proposal between source-backed software-development atoms and existing project-development feedback obligations.

This is an alignment and test milestone.

This is not a runtime proof change.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.69 and v0.69.1 added the software-development source pack.

The next step is to show how source-backed software-development atoms connect to the existing project-development feedback profile.

This milestone should not change enforcement.

This milestone should not change project-development feedback profile behavior.

This milestone should not change packet builder, exchange harness, loop harness, adapter boundary, evidence handoff, adapter shell, dogfood scenario, context budget policy, or controlled scaffold behavior.

The goal is to create a compact alignment proposal that can support future profile work without changing current behavior.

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

Do not let context budget metadata become proof evidence.

Do not let feedback metadata become proof evidence.

Do not let controlled scaffold metadata become proof evidence.

Do not write source-pack, alignment, context budget, feedback, or scaffold metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, data store service, user interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Alignment Proposal

Add a compact alignment proposal under norm-sources/software-development-v0.

Use a JSON file.

The alignment proposal should connect software-development norm atoms to the existing project-development feedback profile.

The proposal should include:

- alignmentVersion
- sourcePackVersion
- profileId
- profileVersion
- status
- alignmentEntries
- unmappedSourceAtomIds
- unmappedProfileObligationIds
- migrationNotes
- noRuntimeProofBehavior

Use status proposal_only.

Use noRuntimeProofBehavior true.

Do not make this proposal active enforcement.

4. Required Alignment Entry Shape

Each alignment entry should include:

- id
- sourceAtomId
- sourceIds
- profileObligationIds
- evidenceRequirementIds
- feedbackTemplateIds
- coverageStatus
- severityMatch
- migrationRisk
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- notes

Allowed coverageStatus values:

- covered
- partial
- gap

Allowed severityMatch values:

- matches
- narrower_than_profile
- broader_than_profile
- no_current_profile_target

Allowed migrationRisk values:

- low
- medium
- high

Each entry must keep currentBehaviorUnchanged true.

Each entry must keep proofSurfaceBehaviorUnchanged true.

5. Required Coverage

The alignment proposal must cover at least these software-development atom ids:

- task_goal_declared
- scope_non_goals_declared
- changed_files_declared
- contract_impact_checked
- architecture_boundary_checked
- verification_plan_declared
- typecheck_evidence_present
- test_evidence_present
- benchmark_evidence_present
- ci_evidence_present
- security_impact_checked
- proof_surface_impact_checked
- public_artifact_impact_checked
- known_notes_declared
- commit_readiness_checked

The alignment proposal must map existing project-development feedback obligations where possible.

It should include these profile obligation ids when present:

- goal_understood
- scope_bounded
- changed_files_declared
- contract_impact_checked
- test_plan_declared
- typecheck_evidence_present
- test_evidence_present
- benchmark_evidence_present
- public_artifact_impact_checked
- proof_surface_unchanged_or_declared
- diff_reviewed
- known_notes_reported
- commit_readiness_declared

Unmapped source atoms and unmapped profile obligations must be listed explicitly.

6. Required Validation

Add focused tests that validate the alignment proposal against the existing software-development source pack and existing project-development feedback profile.

Prefer tests over new product behavior.

A small contract validator is allowed only if it stays under contracts and does not import runtime, policy, adapters, or core.

Validation must prove:

- alignment proposal exists
- alignmentVersion is 0.70
- status is proposal_only
- noRuntimeProofBehavior is true
- sourcePackVersion matches the software-development source pack version
- profileId and profileVersion match the existing project-development feedback profile
- every sourceAtomId exists in the software-development source pack
- every source id exists in the software-development source pack
- every mapped profile obligation id exists in the project-development feedback profile
- every mapped evidence requirement id exists in the project-development feedback profile
- every mapped feedback template id exists in the project-development feedback profile
- every required source atom id appears in either alignmentEntries or unmappedSourceAtomIds
- unmappedProfileObligationIds only contains existing profile obligation ids
- currentBehaviorUnchanged is true for every alignment entry
- proofSurfaceBehaviorUnchanged is true for every alignment entry
- proposal metadata is not proof evidence

7. Capability Map Update

Update the capability map minimally.

Add project-development profile source alignment as implemented with source-pack level or contract-level depending on the implementation.

Keep software-development source pack implemented.

Keep database-development, academic-research, and reverse-research source packs not implemented.

Keep production active runtime loop, real host resume protocol, real command execution adapter, real file scanning adapter, real file reading adapter, real diff validation adapter, real Continuous Integration invocation, runtime verifier for controlled scaffold, feedback metadata as proof evidence, and controlled scaffold metadata as proof evidence marked as not implemented.

8. Required Tests

Add focused tests proving:

- alignment proposal validates
- required source atom ids are covered or explicitly unmapped
- mapped profile ids exist
- mapped evidence ids exist
- mapped template ids exist
- unmapped ids are explicit
- proposal says current behavior unchanged
- proposal says proof-surface behavior unchanged
- proposal metadata is not proof evidence
- capability map marks project-development profile source alignment as implemented
- software-development source pack remains implemented
- database-development, academic-research, and reverse-research source packs remain not implemented
- existing project-development feedback profile behavior remains unchanged
- context budget version remains 0.68
- v0.66 controlled scaffold structure lock remains complete
- architecture-boundary tests remain strong
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup

9. Existing Boundaries To Preserve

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

10. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the full verification list.

11. Commit

Commit only after all required work is implemented and all verification commands pass.

Use a concise v0.70 profile source alignment commit message.
