# v1.0-internal Goal: Release Closure

NormProof v1.0-internal should close the current self-development workflow for single-maintainer internal use.

This step is release closure.

It should prove that the existing v1.0-rc2 workflow is ready for internal self-development use.

Keep existing runtime behavior unchanged.

Keep existing proof behavior unchanged.

Keep existing command behavior unchanged.

## Release Definition

NormProof v1.0-internal is an agent-assisted self-development proof workflow bridge for single-maintainer internal use.

It prepares agent work packets, accepts structured agent results, reconciles post-work observation metadata, admits selected evidence pointers for controlled preview input, and runs controlled proof preview through existing proof runtime paths.

Agent work happens outside NormProof.

The command does not execute agent work.

The command does not execute host commands.

The command does not write proof artifacts.

The command does not patch ledger.

The proof truth surfaces remain verdict.json and ledger.json.

Self-development command output is metadata.

Controlled preview output is metadata.

Admission does not make evidence proof.

Only the existing proof runtime can determine proof effect.

## Required Internal Release Marker

Add:

docs/releases/v1-internal.md

The document should state:

- Status: v1.0 internal release
- Audience: single-maintainer internal use
- Public command: project-development:self-dev
- Internal command surface: ProjectDevelopmentSelfDevelopmentWorkflowCommand v0.99
- Supported workflow: prepare_agent_work, external agent, intake_agent_result, admit_evidence, reevaluate_proof with localPreviewInput
- Proof truth surfaces: verdict.json and ledger.json
- Self-development command output is metadata
- Controlled preview output is metadata
- Admission does not make evidence proof
- First real dogfood run is required before future feature work
- Not a general product release
- Not an autonomous agent runner
- Not a command executor
- Not a proof artifact writer

## Required Internal Runbook

Add:

docs/runbooks/internal-self-development-v1.md

The runbook should be concise and practical.

It should describe the recurring internal workflow:

- create a run directory under .normproof/self-dev/<run-id>
- copy or create task-specific input JSON files
- run prepare_agent_work and save 01-prepared.json
- give promptProjection text to the external agent
- save structured agent result as 02-agent-result.json
- produce post-work inventory metadata through the existing read-only inventory flow
- produce post-work selected-read metadata through the existing selected evidence reader flow
- run intake_agent_result and save 03-reconciled.json
- run admit_evidence and save 04-admitted.json
- run reevaluate_proof with localPreviewInput and save 06-proof-preview.json
- use preview delta before final sidecar proof review

The runbook should explain that post-work observation remains a manual explicit input step in v1.0-internal.

## Required First Run Record

Add:

docs/dogfood/runs/2026-07-08-v1-internal-first-run.md

The run record should describe a real small NormProof internal task.

Use a small documentation or test-lock task.

Include:

- task
- allowed mutation paths
- evidence returns
- verification claims
- prepare output location
- agent prompt summary
- agent result summary
- post-work observation summary
- admission result
- local proof preview result
- final decision
- remaining manual checks

The record should state that this is the first v1.0-internal dogfood run gate.

## Required Safety Test

Update:

test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts

Add a symlink escape test.

The test should create:

- an evidence base directory
- an outside file
- an allowed relative path inside the base directory that is a symlink to the outside file

The reader should deny the read.

The test should verify outside file content is not returned.

Accepted denial reason can be path_outside_base or file_unreadable.

## README Update

Add a short internal self-development quickstart near the existing v1 quickstart.

It should say:

- create a run directory under .normproof/self-dev
- run prepare_agent_work
- give prompt projection to the external agent
- save structured agent result
- run intake, admit, and local preview
- use preview delta before final proof review

Keep it short.

## Documentation Updates

Update:

- docs/releases/v1.md
- docs/dogfood/v1-self-development-demo.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/project-development-feedback-module-map.md

Document v1.0-internal as release closure for single-maintainer internal use.

Keep v1.0-rc2 behavior descriptions intact.

## Tests

Add:

test/docs/v1-internal-release.test.ts

The test should verify:

- docs/releases/v1-internal.md exists
- docs/runbooks/internal-self-development-v1.md exists
- docs/dogfood/runs/2026-07-08-v1-internal-first-run.md exists
- README includes the internal quickstart
- internal release marker says v1.0 internal release
- internal release marker states single-maintainer internal use
- internal release marker states not a general product release
- runbook includes the full internal loop
- first run record includes admission result and local proof preview result
- no extra project-development public script is added

Update existing doc-lock tests only where needed.

## Boundaries

This step should not add runtime behavior.

This step should not add proof behavior.

This step should not add command behavior.

This step should not add command modes.

This step should not add package scripts.

This step should not add dependencies.

This step should not add proof artifact names.

This step should not write proof artifacts.

This step should not patch ledger.

This step should not close obligations by command logic.

This step should not execute agent.

This step should not execute host commands.

This step should not add large dependency.

Avoid user specified reserved words in file names and file contents.

## Verification

Run:

- npm run typecheck
- npm test -- test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts
- npm test -- test/docs/v1-release-surface.test.ts test/docs/v1-internal-release.test.ts
- npm test -- test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts
- npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- npm run --silent project-development:self-dev -- examples/self-development-v1/06-reevaluate-proof-local-preview.input.json > /tmp/normproof-v1-preview.json
- git diff --check
- git diff --cached --check

Commit after all checks pass.
