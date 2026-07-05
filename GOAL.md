# v0.63.1 Goal: Controlled Scaffold Host Resume Projection Cleanup

NormProof v0.63.1 should clean up the v0.63 controlled scaffold host resume projection.

This is a tiny cleanup patch.

This is not production runtime integration.

This is not active loop execution.

This does not add a runtime verifier.

1. Purpose

v0.63 added policy-owned host resume projection and it was accepted with required cleanup notes.

Four cleanup notes remain:

- resume result shape should expose resumeInstructionIds
- resume result shape should expose sourceRuntimeGateIds, sourceIntakeGateIds, and sourceScaffoldGateIds
- resume instructions should include retryAllowed
- policy should not directly import runtime modules

v0.63.1 should fix these without adding new resume behavior.

Keep the resume version at 0.63.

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

3. Required Cleanup

Update GOAL.md to this v0.63.1 goal and include it in the commit.

Keep PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION as 0.63.

Do not bump to 0.63.1.

This is a commit-level cleanup, not a new capability version.

4. Result Shape Cleanup

Update the existing resume projection result shape.

Suggested file:

- src/policy/project-development-feedback/controlled-scaffold-resume.ts

ControlledScaffoldResumeResult must include:

- resumeVersion
- status
- acceptedRuntimeRunVersion
- resumeInstructionIds
- instructions
- resumeGateIds
- openResumeIssueIds
- blockingReasons
- sourceRuntimeGateIds
- sourceIntakeGateIds
- sourceScaffoldGateIds
- noRuntimeProofBehavior

Rules:

- resumeInstructionIds must equal instructions mapped to instructionId
- sourceRuntimeGateIds must contain unique runtime open and blocking gate ids
- sourceIntakeGateIds must contain unique intake open and blocking gate ids
- sourceScaffoldGateIds must contain unique scaffold open and blocking gate ids
- source gate arrays must stay compact and deterministic
- status values remain no_resume_needed, resume_ready, blocked
- no_resume_needed still requires no instructions
- resume_ready still requires blocked runtime result and at least one instruction
- blocked still means invalid resume input or noRuntimeProofBehavior false

5. Instruction Shape Cleanup

Update ControlledScaffoldResumeInstruction.

It must include:

- instructionId
- actionKind
- sourceGateIds
- compactSummary
- retryAllowed
- rawContentAllowed
- noRuntimeProofBehavior

Rules:

- keep aggregated sourceGateIds array
- do not create one instruction per gate
- retryAllowed must be true for all current action kinds
- rawContentAllowed must be false
- noRuntimeProofBehavior must be true
- instruction ids must stay compact and unique

6. Policy Boundary Cleanup

Remove direct policy import of runtime module.

Policy must not import from src/runtime.

Allowed approach:

- move or duplicate only the minimal runtime run version constant and structural source result type into contracts
- make runtime and policy depend on that contract-level shape
- keep runtime result behavior unchanged
- keep policy projection behavior unchanged

Add or update architecture tests proving:

- src/policy must not import src/runtime
- src/policy must not import src/adapters
- controlled scaffold resume policy imports contracts, core, or utils only
- existing runtime-to-intake single-file exception remains unchanged and exact

Do not weaken existing architecture-boundary tests.

7. Required Tests

Update focused tests proving:

- resume version remains 0.63
- runtime_scaffold_ready still produces no_resume_needed with no instructions
- blocked runtime result still produces resume_ready
- resumeInstructionIds equal instruction ids
- sourceRuntimeGateIds are exposed and unique
- sourceIntakeGateIds are exposed and unique
- sourceScaffoldGateIds are exposed and unique
- instructions include retryAllowed true
- instruction rawContentAllowed is always false
- instruction noRuntimeProofBehavior is always true
- unknown source gate still maps to repair_scaffold_input
- bad resumeVersion still rejects
- invalid createdAt still rejects
- top-level noRuntimeProofBehavior false still produces blocked
- policy source does not import runtime
- policy source does not import adapters
- resume projection does not write public proof artifacts
- resume projection does not read or write project files
- tests do not read ignored generated benchmark artifacts
- tests do not import or run benchmark runners as hidden setup
- benchmark totals remain stable
- resume metadata excluded from tracked proof surface fixture
- resume projection does not mutate input

8. Proof Surface Exclusion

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

9. Direction Docs

Do not broadly rewrite docs.

Only update direction docs if needed to clarify that v0.63.1 is cleanup and does not authorize production runtime integration.

10. Verification

Before completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, fix it and rerun the required verification list.

11. Commit

Commit only after all required cleanup work is implemented and all verification commands pass.

The final worktree and index must be clean after commit.

Use a concise v0.63.1 controlled scaffold host resume projection cleanup commit message.
