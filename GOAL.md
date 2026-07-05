# v0.65 Goal: Controlled Scaffold Host Review Summary

NormProof v0.65 should add an adapter-owned host review summary for the controlled scaffold chain.

This is the next step after v0.64 adapter-owned dry run packet.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.62 added an in-memory runtime-owned controlled scaffold run.

v0.63 added policy-owned host resume projection.

v0.64 added adapter-owned host dry run packet packaging.

v0.65 should add the smallest adapter-owned review summary that packages runtime, resume, and dry run packet outcomes into compact host-facing review metadata.

This version should answer:

- can the host receive a deterministic review summary
- can ready, resume-needed, resume-blocked, and packet-blocked outcomes be summarized
- can resume instructions and packet blockers be surfaced without raw content
- can review summary metadata stay outside proof surfaces
- can review summary behavior avoid command execution, project file access, and production runtime integration

This is adapter-owned review summary packaging only.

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

Do not execute commands inside review summary code.

Do not scan directories inside review summary code.

Do not read or write project files inside review summary code.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let review summary metadata become proof evidence.

Do not write review summary metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, database, interface layer, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Adapter Summary Module

Add a pure adapter-owned review summary module.

Suggested path:

- src/adapters/project-development-feedback/controlled-scaffold-review-summary/index.ts

Add exports only if consistent with existing adapter exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION
- ControlledScaffoldReviewSummaryStatus
- ControlledScaffoldReviewHostAction
- ControlledScaffoldReviewSummaryInput
- ControlledScaffoldReviewSummaryResult
- buildControlledScaffoldReviewSummary

Use review summary version 0.65.

4. Required Input Shape

ControlledScaffoldReviewSummaryInput should include:

- summaryVersion
- runtimeRunResult
- resumeResult
- dryRunPacketResult
- summaryId
- createdAt
- noRuntimeProofBehavior

Rules:

- summaryVersion must be 0.65
- runtimeRunResult must be a v0.62 controlled scaffold runtime run result
- resumeResult must be a v0.63 controlled scaffold resume result
- dryRunPacketResult must be a v0.64 controlled scaffold dry run packet result
- summaryId must be compact
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

5. Required Result Shape

ControlledScaffoldReviewSummaryResult should include:

- summaryVersion
- status
- summaryId
- acceptedRuntimeRunVersion
- acceptedResumeVersion
- acceptedDryRunPacketVersion
- runtimeStatus
- resumeStatus
- dryRunPacketStatus
- hostAction
- summaryGateIds
- openSummaryIssueIds
- blockingReasons
- packetIssueIds
- resumeInstructionIds
- compactSummary
- rawContentAllowed
- noRuntimeProofBehavior

Allowed status values:

- review_summary_ready
- blocked

Allowed hostAction values:

- no_action_needed
- show_resume_instructions
- show_resume_blockers
- inspect_packet_blockers

Rules:

- review_summary_ready requires valid summary input
- blocked requires at least one blocking reason
- acceptedRuntimeRunVersion must be 0.62
- acceptedResumeVersion must be 0.63
- acceptedDryRunPacketVersion must be 0.64
- packetIssueIds must equal dryRunPacketResult.openPacketIssueIds
- resumeInstructionIds must equal resumeResult.resumeInstructionIds
- compactSummary must be compact
- rawContentAllowed must be false
- noRuntimeProofBehavior must be true

6. Host Action Rules

Derive hostAction from packet, runtime, and resume status.

Rules:

- dry_run_ready plus runtime_scaffold_ready plus no_resume_needed maps to no_action_needed
- dry_run_ready plus blocked runtime plus resume_ready maps to show_resume_instructions
- dry_run_ready plus blocked runtime plus blocked resume maps to show_resume_blockers
- blocked dry run packet maps to inspect_packet_blockers
- any inconsistent status combination maps to blocked

7. Required Gate Checks

The summary builder should check:

- summaryVersion is 0.65
- summaryId is compact
- createdAt is ISO timestamp with timezone marker
- top-level noRuntimeProofBehavior is true
- runtimeRunResult.runtimeRunVersion is 0.62
- resumeResult.resumeVersion is 0.63
- dryRunPacketResult.packetVersion is 0.64
- dryRunPacketResult.runtimeStatus equals runtimeRunResult.status
- dryRunPacketResult.resumeStatus equals resumeResult.status
- dryRunPacketResult.resumeInstructionIds equals resumeResult.resumeInstructionIds
- dryRunPacketResult.status is compatible with hostAction
- blocked dry run packet has at least one packet issue or blocking reason
- resume_ready has at least one resumeInstructionId
- resume instructions do not allow raw content
- noRuntimeProofBehavior is true throughout

Blocking conditions:

- bad summary version
- noncompact summaryId
- invalid createdAt
- top-level noRuntimeProofBehavior false
- runtime version mismatch
- resume version mismatch
- dry run packet version mismatch
- runtime status mismatch
- resume status mismatch
- resume instruction ids mismatch
- blocked packet with no packet issue and no blocking reason
- resume_ready with empty resumeInstructionIds
- resume instruction rawContentAllowed true
- nested noRuntimeProofBehavior false
- unsupported hostAction derivation

8. Required Tests

Add focused tests proving:

- review summary version is 0.65
- dry_run_ready plus ready runtime plus no_resume_needed produces review_summary_ready with no_action_needed
- dry_run_ready plus blocked runtime plus resume_ready produces review_summary_ready with show_resume_instructions
- dry_run_ready plus blocked runtime plus blocked resume produces review_summary_ready with show_resume_blockers
- blocked dry run packet produces review_summary_ready with inspect_packet_blockers
- bad summaryVersion rejected
- noncompact summaryId produces blocked
- invalid createdAt rejected
- top-level noRuntimeProofBehavior false produces blocked
- runtime version mismatch produces blocked
- resume version mismatch produces blocked
- dry run packet version mismatch produces blocked
- runtime status mismatch produces blocked
- resume status mismatch produces blocked
- resume instruction ids mismatch produces blocked
- blocked packet with no packet issue and no blocking reason produces blocked
- resume_ready with empty resumeInstructionIds produces blocked
- resume instruction rawContentAllowed true produces blocked
- nested noRuntimeProofBehavior false produces blocked
- review summary source does not write public proof artifacts
- review summary source does not read or write project files
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- review summary metadata excluded from tracked proof surface fixture
- review summary does not mutate input

9. Direction Docs

Update direction docs with v0.65.

The direction docs should identify:

- v0.64 as Controlled Scaffold Host Dry Run Packet
- v0.65 as Controlled Scaffold Host Review Summary

Do not broadly rewrite docs.

Make clear v0.65 is adapter-owned review summary packaging.

Make clear it does not execute commands, scan directories, read project files, write public proof artifacts, or authorize production runtime integration.

10. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- controlled scaffold review summary version
- controlled scaffold dry run packet version
- controlled scaffold runtime run version
- controlled scaffold resume version
- controlled scaffold intake version
- controlled active integration scaffold version
- summary id
- packet id
- summary gate ids
- open summary issue ids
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

11. Architecture Boundaries

Do not weaken existing architecture-boundary tests.

Adapter module may import contracts and policy modules only as allowed by current structure rules.

Policy must not import runtime.

Policy must not import adapters.

Runtime-to-intake single-file exception must remain exact.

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

Commit only after all required review summary work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.65 controlled scaffold host review summary commit message.
