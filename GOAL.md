# v1.0-rc1 Goal: Product Hardening for Self-development Workflow

NormProof v1.0-rc1 should turn the current self-development workflow candidate into a clear release candidate.

This step is product hardening.

Focus on release surface, examples, quickstart, and real dogfood documentation.

Keep existing proof behavior unchanged.

Keep existing public command behavior unchanged.

## Product Definition

NormProof v1 is an agent-assisted self-development proof workflow bridge.

It prepares agent work packets, accepts structured agent results, reconciles post-work observation metadata, admits selected evidence pointers for controlled preview input, and uses the existing proof runtime path for controlled proof preview.

Agent work happens outside NormProof.

The proof truth surfaces remain verdict.json and ledger.json.

Self-development command output is not proof evidence.

Controlled preview metadata does not replace proof artifacts.

Admission does not make evidence proof.

Admission means the evidence pointer is allowed to be projected into controlled proof re-evaluation input.

Only the existing proof runtime can determine proof effect.

## Required Release Marker

Add:

docs/releases/v1.md

The document should state:

- NormProof Project-development Self-development Workflow v1
- Release stage: v1.0-rc1
- Public command: project-development:self-dev
- Internal command surface: ProjectDevelopmentSelfDevelopmentWorkflowCommand v0.99
- Supported modes: prepare_agent_work, intake_agent_result, admit_evidence, reevaluate_proof
- Proof truth surfaces: verdict.json and ledger.json
- Self-development command output is metadata
- Controlled preview output is metadata
- Agent work happens outside NormProof
- Command-line reevaluate_proof stays blocked unless explicit proof runtime helpers are supplied by a caller
- Known limits and safe boundaries

## Required Examples

Add:

examples/self-development-v1/README.md

Add compact example files:

examples/self-development-v1/01-prepare-agent-work.input.json
examples/self-development-v1/02-agent-result.example.json
examples/self-development-v1/03-intake-agent-result.input.json
examples/self-development-v1/04-admit-evidence.input.json
examples/self-development-v1/05-reevaluate-proof.input.json

The examples should be small, deterministic, and aligned with the v0.100 dogfood fixture.

The examples should show how to run each command with stdout redirection:

npm run project-development:self-dev -- examples/self-development-v1/01-prepare-agent-work.input.json > examples/self-development-v1/out-01-prepared.json

Use similar commands for intake, admit, and reevaluate.

The example README should explain which fields normally come from the prior step.

Keep examples compact enough to read.

Keep JSON valid.

## Required Dogfood Demo

Add:

docs/dogfood/v1-self-development-demo.md

The demo should describe one realistic NormProof self-development task.

Use a small task such as README wording, documentation lock update, or a small test-only change.

The demo should show:

- prepare_agent_work output purpose
- agent prompt purpose
- structured agent result shape
- post-work observation purpose
- admission purpose
- controlled proof preview purpose
- what is proven
- what remains outside v1

This is a documentation demo, not an automatic agent runner.

## README Update

Update README with a product-facing quickstart.

The quickstart should include:

- one sentence v1 definition
- public command name
- four modes
- command input and output style
- stdout recipe
- examples directory
- release marker link
- dogfood demo link
- proof truth surface statement
- admission boundary statement
- command-line reevaluate_proof blocked behavior

Keep the existing technical chain summary, but make the v1 user path easier to find.

## Documentation Updates

Update:

- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/project-development-feedback-module-map.md

Mark v1.0-rc1 as product hardening for the existing self-development workflow.

Keep v0.94 through v0.100 behavior descriptions intact.

## Tests

Add or update focused tests:

test/docs/v1-release-surface.test.ts

The test should verify:

- docs/releases/v1.md exists
- examples/self-development-v1/README.md exists
- docs/dogfood/v1-self-development-demo.md exists
- all five example JSON files parse
- README mentions project-development:self-dev
- README mentions all four modes
- README explains command-line reevaluate_proof blocked behavior
- README says verdict.json and ledger.json remain proof truth surfaces
- release marker says v1.0-rc1
- release marker says command output is metadata
- release marker says admission does not make evidence proof
- examples README includes stdout recipe
- no extra project-development public script is added

Update existing doc-lock tests only where needed.

## Boundaries

This step should not change runtime behavior.

This step should not change proof behavior.

This step should not change command behavior.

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
- npm test -- test/docs/v1-release-surface.test.ts
- npm test -- test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts
- npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Commit after all checks pass.
