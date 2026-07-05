# v0.69.1 Goal: Software Source Pack Required Atom Completion

NormProof v0.69.1 should complete the v0.69 software-development source pack by adding the two required norm atoms that were missed.

This is a focused cleanup milestone.

This is a source-pack and test milestone.

This is not a runtime proof change.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.69 added the software-development source pack and gap analysis.

Review found that two required atom topics from the v0.69 goal were missing:

- proof surface impact checked
- known notes declared

v0.69.1 should add these missing atoms, update mappings, update gap analysis, and strengthen tests so this cannot regress.

This milestone must stay narrow.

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

3. Required Source Pack Fix

Update norm-sources/software-development-v0/source-pack.json.

Add these missing norm atoms:

- proof_surface_impact_checked
- known_notes_declared

Each atom must include all fields required by the existing NormSourcePack contract:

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

Both atoms must keep currentPackGap true.

Both atoms must be source-backed by existing source cards if possible.

If an existing source card is enough, do not add a new source card.

If a new source card is necessary, keep it compact and contract-valid.

4. Required Mapping Fix

Update sourceToGateMap so every added atom is reachable from at least one source mapping.

Every added atom source id must exist in sourceCards.

Every sourceToGateMap source id must exist in sourceCards.

Every sourceToGateMap norm atom id must exist in normAtoms.

5. Required Gap Analysis Fix

Update norm-sources/software-development-v0/gap-analysis.md.

It must mention proof surface impact and known notes.

It must still say:

- enforcement unchanged
- project-development feedback profile behavior unchanged
- source-pack metadata is not proof evidence
- future alignment only

It must not imply enforcement is active.

It must not imply source-pack metadata can satisfy proof obligations.

6. Required Tests

Update focused tests proving:

- proof_surface_impact_checked exists
- known_notes_declared exists
- both added atoms have currentPackGap true
- both added atoms have source ids that exist in sourceCards
- both added atoms are reachable from sourceToGateMap
- required atom id list includes both added atoms
- source pack still validates with the existing NormSourcePack contract
- source pack still has at least 8 source cards
- source pack still has at least 12 norm atoms
- gap analysis mentions proof surface impact and known notes
- gap analysis still says enforcement unchanged
- gap analysis still says project-development feedback profile behavior unchanged
- gap analysis still says source-pack metadata is not proof evidence
- capability map still marks software-development source pack as implemented
- capability map still keeps database-development, academic-research, and reverse-research source packs as not implemented
- existing project-development feedback profile behavior remains unchanged
- context budget version remains 0.68
- v0.66 controlled scaffold structure lock remains complete
- architecture-boundary tests remain strong
- software benchmark totals remain stable
- cross-domain benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not run benchmark runners as hidden setup

7. Capability Map

Do not broadly rewrite the capability map.

Keep software-development source pack implemented.

Keep database-development, academic-research, and reverse-research source packs not implemented.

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

Use a concise v0.69.1 required atoms commit message.
