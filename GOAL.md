# v0.66.1 Goal: Controlled Scaffold Contract Shape Extraction

NormProof v0.66.1 should extract stable controlled scaffold Data Transfer Object shapes and version constants into contract ownership.

This is the second cleanup step in the v0.66 structure cleanup series.

This is not a feature version.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.66.0 documented the controlled scaffold structure cleanup plan.

v0.66.1 should move stable controlled scaffold Data Transfer Object shapes and version constants into contracts.

This version should prepare later import cleanup without changing behavior.

Do not remove the current runtime-to-intake adapter exception in this version.

Do not change builder behavior in this version.

Do not change result shapes in this version.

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

Do not let controlled scaffold metadata become proof evidence.

Do not write controlled scaffold metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add prohibited infrastructure categories or large packages.

Do not introduce user reserved wording in file names or file contents.

3. Required Contract Modules

Add contract-owned modules for stable controlled scaffold shapes.

Suggested files:

- src/contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.ts
- src/contracts/proof/project-development-feedback/controlled-scaffold-resume-contracts/index.ts
- src/contracts/proof/project-development-feedback/controlled-scaffold-dry-run-packet-contracts/index.ts
- src/contracts/proof/project-development-feedback/controlled-scaffold-review-summary-contracts/index.ts

Each module should own only stable version constants and Data Transfer Object shapes.

No builder behavior should move into these modules unless it is already contract-safe metadata shape construction.

Contract modules must not import runtime.

Contract modules must not import policy.

Contract modules must not import adapters.

Contract modules must not import core.

Contract modules may import other contract modules and safe utility types only when needed.

4. Required Intake Contract Extraction

Move stable intake version and shapes into contract ownership:

- PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION
- ControlledScaffoldIntakeStatus
- ControlledScaffoldHostEnvelope
- ControlledScaffoldIntakeInput
- ControlledScaffoldIntakeResult

Update the existing intake adapter to import these from contracts and re-export them if needed for current import compatibility.

Do not change buildControlledScaffoldInputFromAdapterIntake behavior.

Do not change intake gate ids.

Do not change intake result shape.

5. Required Resume Contract Extraction

Move stable resume version and shapes into contract ownership:

- PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION
- ControlledScaffoldResumeStatus
- ControlledScaffoldResumeActionKind
- ControlledScaffoldResumeInstruction
- ControlledScaffoldResumeInput
- ControlledScaffoldResumeResult

Update the existing resume policy module to import these from contracts and re-export them if needed for current import compatibility.

Do not change buildControlledScaffoldHostResume behavior.

Do not change action kinds.

Do not change gate mapping.

Do not change resume result shape.

6. Required Dry Run Packet Contract Extraction

Move stable dry run packet version and shapes into contract ownership:

- PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION
- ControlledScaffoldDryRunPacketStatus
- ControlledScaffoldDryRunPacketInput
- ControlledScaffoldDryRunPacketResult

Update the existing dry run packet adapter to import these from contracts and re-export them if needed for current import compatibility.

Do not change buildControlledScaffoldDryRunPacket behavior.

Do not change packet gate ids.

Do not change dry run packet result shape.

7. Required Review Summary Contract Extraction

Move stable review summary version and shapes into contract ownership:

- PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION
- ControlledScaffoldReviewSummaryStatus
- ControlledScaffoldReviewHostAction
- ControlledScaffoldReviewSummaryInput
- ControlledScaffoldReviewSummaryResult

Update the existing review summary adapter to import these from contracts and re-export them if needed for current import compatibility.

Do not change buildControlledScaffoldReviewSummary behavior.

Do not change hostAction values.

Do not change review summary result shape.

8. Required Barrel Exports

Update src/contracts/index.ts to export the new controlled scaffold contract modules.

Keep existing public exports working.

Do not remove existing implementation module exports unless all current tests and imports remain valid.

9. Required Boundary Guards

Update architecture-boundary tests.

They should prove:

- new controlled scaffold contract modules do not import runtime
- new controlled scaffold contract modules do not import policy
- new controlled scaffold contract modules do not import adapters
- new controlled scaffold contract modules do not import core
- resume policy imports controlled scaffold resume types from contracts
- dry run packet adapter imports controlled scaffold dry run packet types from contracts
- review summary adapter imports controlled scaffold review summary types from contracts
- current runtime-to-intake adapter exception remains exact for this version
- implementation modules keep source behavior unchanged

Do not weaken existing architecture-boundary tests.

10. Required Tests

Update focused tests proving:

- intake version remains 0.61
- resume version remains 0.63
- dry run packet version remains 0.64
- review summary version remains 0.65
- existing intake behavior remains unchanged
- existing resume behavior remains unchanged
- existing dry run packet behavior remains unchanged
- existing review summary behavior remains unchanged
- contract modules export expected version constants and Data Transfer Object shapes
- source behavior checks still pass
- proof-surface exclusion tests still pass
- benchmark totals remain stable
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup

11. Structure Documentation

Update STRUCTURE.md minimally.

Mark v0.66.1 as the active contract shape extraction step.

Keep the v0.66.2 through v0.66.5 plan intact.

Record that v0.66.1 preserves behavior and only moves stable shapes and version constants into contract ownership.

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

Commit only after all required contract shape extraction work is complete and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.66.1 controlled scaffold contract shape extraction commit message.
