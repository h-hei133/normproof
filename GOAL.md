# v0.64 Goal: Controlled Scaffold Host Dry Run Packet

NormProof v0.64 should add an adapter-owned host dry run packet for the controlled scaffold chain.

This is the next step after v0.63 policy-owned host resume projection.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.62 added an in-memory runtime-owned controlled scaffold run.

v0.63 added policy-owned host resume projection.

v0.64 should add the smallest adapter-owned dry run packet that packages runtime and resume results into compact host-facing metadata.

This version should answer:

- can the host receive a deterministic dry run packet
- can ready and blocked controlled scaffold outcomes be packaged without proof artifact writes
- can resume instructions be carried without raw content
- can packet metadata stay outside proof surfaces
- can adapter dry run behavior avoid command execution, project file access, and production runtime integration

This is adapter-owned dry run packaging only.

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

3. Required Adapter Packet Module

Add a pure adapter-owned dry run packet module.

Suggested path:

- src/adapters/project-development-feedback/controlled-scaffold-dry-run-packet/index.ts

Add exports only if consistent with existing adapter exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION
- ControlledScaffoldDryRunPacketStatus
- ControlledScaffoldDryRunPacketInput
- ControlledScaffoldDryRunPacketResult
- buildControlledScaffoldDryRunPacket

Use dry run packet version 0.64.

4. Required Input Shape

ControlledScaffoldDryRunPacketInput should include:

- packetVersion
- runtimeRunResult
- resumeResult
- packetId
- createdAt
- noRuntimeProofBehavior

Rules:

- packetVersion must be 0.64
- runtimeRunResult must be a v0.62 controlled scaffold runtime run result
- resumeResult must be a v0.63 controlled scaffold resume result
- packetId must be compact
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

5. Required Result Shape

ControlledScaffoldDryRunPacketResult should include:

- packetVersion
- status
- packetId
- acceptedRuntimeRunVersion
- acceptedResumeVersion
- runtimeStatus
- resumeStatus
- packetGateIds
- openPacketIssueIds
- blockingReasons
- resumeInstructionIds
- dryRunSummary
- noRuntimeProofBehavior

Allowed status values:

- dry_run_ready
- blocked

Rules:

- dry_run_ready requires valid packet input
- blocked requires at least one blocking reason
- acceptedRuntimeRunVersion must be 0.62
- acceptedResumeVersion must be 0.63
- resumeInstructionIds must equal resumeResult.resumeInstructionIds
- dryRunSummary must be compact
- noRuntimeProofBehavior must be true

6. Required Gate Checks

The packet builder should check:

- packetVersion is 0.64
- packetId is compact
- createdAt is ISO timestamp with timezone marker
- top-level noRuntimeProofBehavior is true
- runtimeRunResult.runtimeRunVersion is 0.62
- resumeResult.resumeVersion is 0.63
- runtime and resume statuses are compatible
- resume instructions do not allow raw content
- noRuntimeProofBehavior is true throughout

Compatibility rules:

- runtime_scaffold_ready must pair with no_resume_needed
- blocked runtime result may pair with resume_ready or blocked
- blocked runtime result with resume_ready must have at least one resumeInstructionId
- blocked runtime result with blocked resume is allowed
- runtime_scaffold_ready must not pair with resume_ready
- runtime_scaffold_ready must not pair with blocked resume

Blocking conditions:

- bad packet version
- noncompact packetId
- invalid createdAt
- top-level noRuntimeProofBehavior false
- runtime version mismatch
- resume version mismatch
- incompatible runtime and resume statuses
- resume instruction ids mismatch
- resume instruction rawContentAllowed true
- nested noRuntimeProofBehavior false

7. Required Tests

Add focused tests proving:

- dry run packet version is 0.64
- ready runtime plus no_resume_needed resume produces dry_run_ready
- blocked runtime plus resume_ready produces dry_run_ready with resumeInstructionIds
- blocked runtime plus blocked resume produces dry_run_ready
- bad packetVersion rejected
- noncompact packetId produces blocked
- invalid createdAt rejected
- top-level noRuntimeProofBehavior false produces blocked
- runtime version mismatch produces blocked
- resume version mismatch produces blocked
- runtime_scaffold_ready plus resume_ready produces blocked
- runtime_scaffold_ready plus blocked resume produces blocked
- blocked runtime plus no_resume_needed produces blocked
- resume instruction ids mismatch produces blocked
- resume instruction rawContentAllowed true produces blocked
- nested noRuntimeProofBehavior false produces blocked
- dry run packet source does not write public proof artifacts
- dry run packet source does not read or write project files
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- dry run packet metadata excluded from tracked proof surface fixture
- dry run packet does not mutate input

8. Direction Docs

Update direction docs with v0.64.

The direction docs should identify:

- v0.63 as Controlled Scaffold Host Resume Projection
- v0.64 as Controlled Scaffold Host Dry Run Packet

Do not broadly rewrite docs.

Make clear v0.64 is adapter-owned dry run packaging.

Make clear it does not execute commands, scan directories, read project files, write public proof artifacts, or authorize production runtime integration.

9. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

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

10. Architecture Boundaries

Do not weaken existing architecture-boundary tests.

Adapter module may import runtime, policy, and contracts only as allowed by current structure rules.

Policy must not import runtime.

Policy must not import adapters.

Runtime-to-intake single-file exception must remain exact.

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

Commit only after all required dry run packet work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.64 controlled scaffold host dry run packet commit message.
