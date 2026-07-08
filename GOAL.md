# v1.0-rc2 Goal: Safe Local Proof Preview Path

NormProof v1.0-rc2 should make the self-development command able to run a controlled local proof preview from explicit local inputs.

This step is product hardening with a small command capability improvement.

Keep the existing four command modes.

Keep the existing proof runtime as the source of verdict preview and ledger preview.

Keep stdout as the command output surface.

Keep verdict.json and ledger.json as proof truth surfaces.

## Product Need

v1.0-rc1 made the release surface, examples, quickstart, and dogfood documentation clear.

The remaining product gap is reevaluate_proof.

The command-line reevaluate_proof path currently returns blocked unless proof runtime helpers are supplied by an embedding caller.

v1.0-rc2 should add a safe local preview path so a command-line user can provide explicit proof inputs and get a controlled preview JSON on stdout.

## Required Behavior

Extend reevaluate_proof payload support with an explicit local preview input.

Use the existing reevaluate_proof mode.

Add no new command mode.

The command should still return blocked when local preview input is missing.

When local preview input is present and valid, the command should:

- create a safe local evidence reader
- use existing proof evaluation
- use existing ledger builder
- call the existing v0.98 controlled proof preview entry
- emit deterministic JSON to stdout
- keep proof artifacts untouched

## Required Local Preview Input

Add a nested payload object named localPreviewInput.

Required fields:

- evidenceBaseDir
- compiledObligations
- task
- readerPolicy

readerPolicy fields:

- allowFileRead
- maxFileBytes
- allowedRelativePaths

Rules:

- evidenceBaseDir must be a safe relative path
- allowedRelativePaths must be explicit
- file reading is allowed only when allowFileRead is true
- reader must reject absolute paths
- reader must reject parent traversal
- reader must reject paths outside evidenceBaseDir
- reader must reject paths not listed in allowedRelativePaths
- reader must reject files above maxFileBytes
- reader returns content only through the existing proof runtime reader interface
- command output must not include raw file content

## Required Code Placement

Prefer small, focused files:

src/adapters/project-development-feedback/self-development-local-proof-preview/index.ts

This module should expose:

- createSelfDevelopmentLocalProofPreviewReader
- buildSelfDevelopmentLocalProofPreviewRuntime
- validateSelfDevelopmentLocalProofPreviewInput

Integrate it into:

src/adapters/project-development-feedback/self-development-workflow-command/index.ts

Only the reevaluate_proof branch should use the new local preview helper.

Keep existing injected proofRuntime behavior.

If injected proofRuntime is supplied, keep using it.

If injected proofRuntime is absent and localPreviewInput is valid, build local helpers from localPreviewInput.

If neither is supplied, keep the current blocked result.

## Contract Updates

Update the existing self-development workflow command contract carefully.

Add optional localPreviewInput to ReevaluateProofPayload.

Keep contract version unchanged unless existing project convention requires a small version note in docs.

Update validators to accept localPreviewInput only under reevaluate_proof.

Keep strict payload validation.

Keep raw content carrier rejection.

Keep proof boundary flags unchanged.

## Tests

Add focused tests:

test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts

Update:

test/adapters/project-development-feedback-self-development-workflow-command.test.ts
test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts
test/docs/v1-release-surface.test.ts

Test that:

- local preview reader accepts listed safe relative files under evidenceBaseDir
- local preview reader rejects absolute paths
- local preview reader rejects parent traversal
- local preview reader rejects unlisted paths
- local preview reader rejects oversized files
- local preview reader does not expose raw content in command output
- reevaluate_proof still blocks when helpers and localPreviewInput are missing
- reevaluate_proof uses injected helpers when supplied
- reevaluate_proof uses local helpers when localPreviewInput is supplied
- baseline RunInputs is not mutated
- existing proof evaluation and ledger builder are used
- command output stays deterministic JSON
- no proof artifacts are written
- no ledger patching occurs
- no agent execution APIs are imported
- no host command execution APIs are imported
- no extra package script is added

## Examples

Update:

examples/self-development-v1/README.md

Add:

examples/self-development-v1/06-reevaluate-proof-local-preview.input.json

The new example should show a successful local preview path with explicit localPreviewInput.

Keep the existing blocked example.

Add a stdout recipe:

npm run --silent project-development:self-dev -- examples/self-development-v1/06-reevaluate-proof-local-preview.input.json > examples/self-development-v1/out-06-proof-preview.json

Use small safe example evidence under examples/self-development-v1/evidence/ if needed.

Keep example files compact and deterministic.

## Documentation Updates

Update:

- README.md
- docs/releases/v1.md
- docs/dogfood/v1-self-development-demo.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/project-development-feedback-module-map.md

Document v1.0-rc2 as Safe Local Proof Preview Path.

State clearly:

- reevaluate_proof still supports blocked behavior when local preview input is missing
- reevaluate_proof can run local controlled preview when explicit safe local preview input is supplied
- local preview reads only listed safe evidence files
- preview output is metadata
- preview output does not replace verdict.json or ledger.json
- admission still does not make evidence proof
- existing proof runtime determines proof effect

## Boundaries

This step may change reevaluate_proof command behavior only for explicit local preview input.

Runtime proof semantics stay unchanged.

Proof artifact semantics stay unchanged.

Command modes stay unchanged.

Package scripts stay unchanged.

Dependencies stay unchanged.

Proof artifact names stay unchanged.

Self-development command still avoids agent execution, host command execution, command output validation, real diff validation, Continuous Integration invocation, proof artifact writing, ledger patching, and obligation closure by command logic.

Avoid user specified reserved words in file names and file contents.

## Verification

Run:

- npm run typecheck
- npm test -- test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts
- npm test -- test/adapters/project-development-feedback-self-development-workflow-command.test.ts test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts
- npm test -- test/docs/v1-release-surface.test.ts
- npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Commit after all checks pass.
