# v0.69 Goal: Software Development Norm Source Pack v0

NormProof v0.69 should add a source-backed software development norm source pack.

This milestone creates a source-pack foundation for project-development feedback.

This is a source-pack and test milestone.

This is not a runtime proof change.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

Project-development feedback already has contracts, packet building, exchange and loop harnesses, adapter boundary contracts, evidence handoff, adapter shell, dogfood scenario, context budget policy, and controlled scaffold metadata-only capabilities.

The missing part is a software-development source pack that explains the source basis for project-development norms.

v0.69 should add a compact source-backed software development pack and gap analysis.

The source pack must support future alignment with the existing project-development feedback profile.

The source pack must not change current project-development feedback behavior.

The source pack must not become proof evidence.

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

Do not let context budget metadata become proof evidence.

Do not let feedback metadata become proof evidence.

Do not let controlled scaffold metadata become proof evidence.

Do not write source-pack, context budget, feedback, or scaffold metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, data store service, user interface, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Source Pack

Add a software-development source pack under norm-sources.

Use the existing NormSourcePack contract unless a tiny contract-compatible extension is required.

Prefer no contract extension.

The source pack should include:

- version
- sourceCards
- normAtoms
- sourceToGateMap

Use source authority and source quality fields consistently with existing norm source contracts.

The pack should include at least 8 source cards.

The pack should include at least 12 norm atoms.

The pack should cover these areas:

- requirements and acceptance criteria
- change impact analysis
- code review
- verification planning
- typecheck or static check evidence
- test evidence
- build or benchmark evidence
- Continuous Integration evidence
- security impact review
- architecture boundary preservation
- public artifact impact
- release or commit readiness

4. Required Norm Atoms

Include source-backed norm atoms that can later align with existing project-development feedback obligations.

Required atom topics:

- task goal declared
- scope and non-goals declared
- changed files declared
- contract impact checked
- architecture boundary checked
- verification plan declared
- typecheck evidence present
- test evidence present
- benchmark evidence present
- security impact checked
- proof surface impact checked
- public artifact impact checked
- known notes declared
- commit readiness declared

Each norm atom must include:

- id
- domain
- sourceIds
- stage
- statement
- appliesTo
- doesNotApplyTo
- evidenceRequirementCandidates
- verifiability
- humanReviewRequired
- gateCandidateIds
- benchmarkCaseIdeaIds
- currentPackGap

5. Required Gap Analysis

Add a compact gap analysis file in the same software-development source pack directory.

The gap analysis should explain:

- which existing project-development feedback obligations are already covered by source-backed atoms
- which existing obligations are partially covered
- which planned topics are still gaps
- why this milestone does not change enforcement
- why this source pack does not become proof evidence
- how future profile alignment can use the pack without changing current behavior

The gap analysis should mention existing project-development feedback obligations by id where useful.

6. Capability Map Update

Update the capability map minimally.

Add software-development source pack as implemented with source-pack level.

Remove full software-development source pack from the not implemented table.

Keep full database-development source pack, full academic-research source pack, and full reverse-research source pack marked as not implemented.

Keep production active runtime loop, real host resume protocol, real command execution adapter, real file scanning adapter, real file reading adapter, real diff validation adapter, real Continuous Integration invocation, runtime verifier for controlled scaffold, feedback metadata as proof evidence, and controlled scaffold metadata as proof evidence marked as not implemented.

7. Required Tests

Add focused tests proving:

- the software-development source pack exists
- the source pack validates with the existing NormSourcePack contract
- the source pack has at least 8 source cards
- the source pack has at least 12 norm atoms
- every norm atom source id exists in sourceCards
- every sourceToGateMap source id exists in sourceCards
- required atom topics are present
- source authority and source quality fields are present
- gap analysis exists
- gap analysis names covered, partial, and gap states
- gap analysis says enforcement is unchanged
- source-pack metadata is not proof evidence
- capability map marks software-development source pack as implemented
- capability map no longer marks full software-development source pack as not implemented
- capability map keeps database-development, academic-research, and reverse-research source packs as not implemented
- existing project-development feedback profile behavior remains unchanged
- context budget version remains 0.68
- v0.66 controlled scaffold structure lock remains complete
- architecture-boundary tests remain strong
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup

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

Use a concise v0.69 software source pack commit message.
