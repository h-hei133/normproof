# v0.63 Goal: Controlled Scaffold Host Resume Projection

NormProof v0.63 should add a policy-owned host resume projection for the controlled scaffold runtime run.

This is the next step after v0.62 runtime-owned in-memory run.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.62 added an in-memory runtime-owned controlled scaffold run.

v0.63 should add the smallest policy-owned projection that turns a blocked runtime scaffold run into host-facing repair instructions.

This version should answer:

- can a blocked runtime scaffold run produce compact host resume instructions
- can runtime, intake, and scaffold gate failures map to stable repair action kinds
- can a ready runtime scaffold run produce no resume work
- can resume metadata stay outside proof surfaces
- can policy projection avoid filesystem, command, runtime execution, and proof artifact writes

This is policy-owned projection only.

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

Do not execute commands inside resume projection code.

Do not scan directories inside resume projection code.

Do not read or write project files inside resume projection code.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not write any public proof artifact.

Do not validate real command output.

Do not validate real git diff.

Do not call real Continuous Integration.

Do not let resume metadata become proof evidence.

Do not write resume metadata into ledger evidenceRegistry or evidenceBindings.

Do not read ignored generated benchmark artifacts from tests.

Do not run benchmark runners as hidden setup in tests.

Do not add a server, daemon, database, interface layer, network service, or heavy dependency.

Do not introduce user reserved wording in file names or file contents.

3. Required Policy Projection Module

Add a pure policy-owned resume projection module.

Suggested path:

- src/policy/project-development-feedback/controlled-scaffold-resume.ts

Add exports only if consistent with existing policy exports.

Expose:

- PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION
- ControlledScaffoldResumeStatus
- ControlledScaffoldResumeActionKind
- ControlledScaffoldResumeInstruction
- ControlledScaffoldResumeInput
- ControlledScaffoldResumeResult
- buildControlledScaffoldHostResume

Use resume version 0.63.

4. Required Input Shape

ControlledScaffoldResumeInput should include:

- resumeVersion
- runtimeRunResult
- createdAt
- noRuntimeProofBehavior

Rules:

- resumeVersion must be 0.63
- runtimeRunResult must be a v0.62 controlled scaffold runtime run result
- createdAt must be ISO timestamp with timezone marker
- noRuntimeProofBehavior must be true

5. Required Result Shape

ControlledScaffoldResumeResult should include:

- resumeVersion
- status
- acceptedRuntimeRunVersion
- resumeInstructionIds
- instructions
- openResumeIssueIds
- blockingReasons
- sourceRuntimeGateIds
- sourceIntakeGateIds
- sourceScaffoldGateIds
- noRuntimeProofBehavior

Allowed status values:

- no_resume_needed
- resume_ready
- blocked

Rules:

- no_resume_needed requires runtimeRunResult.status runtime_scaffold_ready
- resume_ready requires runtimeRunResult.status blocked and at least one instruction
- blocked requires invalid resume input or noRuntimeProofBehavior false
- acceptedRuntimeRunVersion must be 0.62
- noRuntimeProofBehavior must be true

6. Required Instruction Shape

ControlledScaffoldResumeInstruction should include:

- instructionId
- actionKind
- sourceGateId
- compactSummary
- retryAllowed
- rawContentAllowed
- noRuntimeProofBehavior

Rules:

- instructionId must be compact
- sourceGateId must be compact
- compactSummary must be compact
- retryAllowed must be true unless the issue is non-repairable
- rawContentAllowed must be false
- noRuntimeProofBehavior must be true

Allowed action kinds:

- repair_runtime_envelope
- repair_host_envelope
- repair_readiness_result
- repair_invocation_input
- repair_replay_input
- repair_observation_batch
- repair_scaffold_mapping
- repair_no_runtime_proof_behavior
- repair_scaffold_input

7. Required Gate Mapping

Map source gate ids to action kinds:

- runtime_run_version maps to repair_runtime_envelope
- runtime_created_at maps to repair_runtime_envelope
- runtime_no_runtime_proof_behavior maps to repair_no_runtime_proof_behavior
- intake_ready maps to repair_host_envelope
- intake_scaffold_input_present maps to repair_scaffold_input
- intake_no_runtime_proof_behavior maps to repair_no_runtime_proof_behavior
- scaffold_ready maps to repair_scaffold_input
- scaffold_no_runtime_proof_behavior maps to repair_no_runtime_proof_behavior
- host_envelope_compact maps to repair_host_envelope
- readiness_ready maps to repair_readiness_result
- invocation_ready maps to repair_invocation_input
- replay_ready maps to repair_replay_input
- scaffold_mode_controlled_metadata_only maps to repair_scaffold_input
- observation_batch_compact maps to repair_observation_batch
- scaffold_mapping_compact maps to repair_scaffold_mapping
- no_runtime_proof_behavior maps to repair_no_runtime_proof_behavior

Unknown source gate ids should map to repair_scaffold_input and stay compact.

8. Required Tests

Add focused tests proving:

- resume version is 0.63
- runtime_scaffold_ready produces no_resume_needed with no instructions
- blocked runtime_run_version produces resume_ready with repair_runtime_envelope
- blocked runtime_created_at produces resume_ready with repair_runtime_envelope
- blocked runtime_no_runtime_proof_behavior produces resume_ready with repair_no_runtime_proof_behavior
- blocked intake_ready produces resume_ready with repair_host_envelope
- blocked scaffold_ready produces resume_ready with repair_scaffold_input
- blocked observation_batch_compact produces resume_ready with repair_observation_batch
- blocked scaffold_mapping_compact produces resume_ready with repair_scaffold_mapping
- unknown source gate maps to repair_scaffold_input
- instruction ids are compact and unique
- instruction rawContentAllowed is always false
- bad resumeVersion rejected
- invalid createdAt rejected
- top-level noRuntimeProofBehavior false produces blocked
- resume projection does not write public proof artifacts
- resume projection does not read or write project files
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- resume metadata excluded from tracked proof surface fixture
- resume projection does not mutate input

9. Direction Docs

Update direction docs with v0.63.

The direction docs should identify:

- v0.62 as Controlled Scaffold Runtime Run
- v0.63 as Controlled Scaffold Host Resume Projection

Do not broadly rewrite docs.

Make clear v0.63 is policy-owned host resume projection.

Make clear it does not execute commands, scan directories, read project files, write public proof artifacts, or authorize production runtime integration.

10. Proof Surface Exclusion

Use the tracked proof surface fixture added in v0.50.

Do not read test/benchmark/generated.

Forbidden ids should include:

- controlled scaffold resume version
- controlled scaffold runtime run version
- controlled scaffold intake version
- controlled active integration scaffold version
- resume instruction ids
- open resume issue ids
- blocking reason ids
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

Commit only after all required resume projection work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.63 controlled scaffold host resume projection commit message.
