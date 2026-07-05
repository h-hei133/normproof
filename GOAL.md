# v0.64.1 Goal: Controlled Scaffold Host Dry Run Packet Cleanup

NormProof v0.64.1 should clean up the v0.64 controlled scaffold host dry run packet.

This is a tiny cleanup patch.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.64 added adapter-owned dry run packet packaging and it was accepted with cleanup notes.

Three cleanup notes remain:

- blocked runtime result with resume_ready must require at least one resume instruction
- explicit tests should cover runtime version mismatch, resume version mismatch, and top-level noRuntimeProofBehavior false
- dry run packet proof-surface exclusion should include the full controlled scaffold id set

v0.64.1 should fix these without adding new dry run packet behavior.

Keep the dry run packet version at 0.64.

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

Do not execute commands inside dry run packet code.

Do not scan directories inside dry run packet code.

Do not read or write project files inside dry run packet code.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let dry run packet metadata become proof evidence.

Do not write dry run packet metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, database, interface layer, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Cleanup

Update GOAL.md to this v0.64.1 goal and include it in the commit.

Keep PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION as 0.64.

Do not bump to 0.64.1.

This is a commit-level cleanup, not a new capability version.

4. Dry Run Packet Gate Cleanup

Update the existing dry run packet builder.

Suggested file:

- src/adapters/project-development-feedback/controlled-scaffold-dry-run-packet/index.ts

Add a compact packet gate for resume instruction availability.

Suggested gate id:

- resume_instruction_available

Rules:

- blocked runtime result with resume_ready must have at least one resumeInstructionId
- blocked runtime result with resume_ready must have at least one instruction
- if either list is empty, result must be blocked
- openPacketIssueIds must contain resume_instruction_available
- blockingReasons must contain resume_instruction_available
- ready runtime plus no_resume_needed remains dry_run_ready with no instructions
- blocked runtime plus blocked resume remains allowed
- existing action kinds and resume mapping must not change
- existing packet result shape must not change
- dryRunSummary behavior may stay as is

5. Required Tests

Update focused dry run packet tests.

Suggested file:

- test/adapters/project-development-feedback-controlled-scaffold-dry-run-packet.test.ts

Add or update tests proving:

- dry run packet version remains 0.64
- blocked runtime plus resume_ready with empty resumeInstructionIds and empty instructions produces blocked
- blocked result opens resume_instruction_available
- ready runtime plus no_resume_needed still produces dry_run_ready
- blocked runtime plus valid resume_ready still produces dry_run_ready
- blocked runtime plus blocked resume still produces dry_run_ready
- top-level noRuntimeProofBehavior false produces blocked
- runtime version mismatch produces blocked
- resume version mismatch produces blocked
- existing mismatched runtime and resume status tests remain covered
- existing resumeInstructionIds mismatch test remains covered
- existing raw content allowed instruction test remains covered
- existing nested noRuntimeProofBehavior false test remains covered
- dry run packet source still has no command, file access, or public proof artifact behavior
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- dry run packet metadata remains excluded from tracked proof surface fixture
- dry run packet does not mutate input

6. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Expand the existing forbidden id set.

Forbidden ids should include:

- controlled scaffold dry run packet version
- controlled scaffold runtime run version
- controlled scaffold resume version
- controlled scaffold intake version
- controlled active integration scaffold version
- packet id
- packet gate ids
- open packet issue ids
- blocking reason ids
- resume instruction ids
- source runtime gate ids
- source intake gate ids
- source scaffold gate ids
- envelope id
- observation batch id
- observation ids
- mapping id
- invocation id
- session id
- run id
- loop id

Verify absence from:

- ledger evidenceRegistry
- ledger evidenceBindings
- context bundle evidenceCards
- context bundle requiredEvidence

7. Architecture Boundaries

Do not weaken existing architecture-boundary tests.

Policy must not import runtime.

Policy must not import adapters.

Runtime-to-intake single-file exception must remain exact.

8. Direction Docs

Do not broadly rewrite docs.

Only update direction docs if needed to clarify that v0.64.1 is cleanup and does not authorize production runtime integration.

9. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

10. Commit

Commit only after all required cleanup work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.64.1 controlled scaffold dry run packet cleanup commit message.
