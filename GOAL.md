# v0.99 Goal: Narrow Public Self-development Workflow Command

NormProof v0.99 should add a narrow public self-development workflow command.

This is a v1-line main development step.

It must package the existing v0.94 through v0.98 project-development chain behind a stable command surface.

It must not add new proof logic.

It must not execute an agent.

It must not execute host commands.

It must not patch ledger.

It must not write proof artifacts.

It must not close obligations by command logic.

## Purpose

v0.98 added controlled proof re-evaluation preview.

v0.99 should make the v1 project-development workflow usable from a public command.

The command should read compact JSON input and emit deterministic JSON output.

The command should support explicit step modes only.

The command must not become a long-running background process.

The command must not become a fully automatic self-developer.

## Required Contract

Add:

src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/index.ts

Required version:

0.99

Required contract name:

ProjectDevelopmentSelfDevelopmentWorkflowCommand

Required top-level objects:

- SelfDevelopmentWorkflowCommandPolicy
- SelfDevelopmentWorkflowCommandInput
- SelfDevelopmentWorkflowCommandResult
- SelfDevelopmentWorkflowCommandAudit

Required modes:

- prepare_agent_work
- intake_agent_result
- admit_evidence
- reevaluate_proof

Required result status values:

- prepared
- reconciled
- admitted
- reevaluated
- blocked
- failed

Required input fields:

- contract
- version
- commandId
- mode
- payload
- policy
- createdAt

Required result fields:

- contract
- version
- commandId
- mode
- status
- resultPayload
- blockedReasonIds
- createdAt
- proofBoundary
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noArtifactWrite

Required audit fields:

- auditVersion
- status
- commandId
- mode
- policyId
- blockedReasonIds
- invalidBoundaryFlagIds
- notes
- proofBoundary
- currentBehaviorUnchanged
- proofSurfaceBehaviorUnchanged
- noArtifactWrite

Required proof boundary flags:

- publicCommandOnly true
- stepModeOnly true
- proofEvidence false
- canExecuteAgent false
- canExecuteCommand false
- canPatchLedger false
- canWriteLedger false
- canWriteVerdict false
- canWriteProofArtifacts false
- canCloseObligationsByCommand false
- canMutateBaselineRunInputs false
- canValidateCommandOutput false
- canValidateDiff false
- canInvokeContinuousIntegration false
- rawContentIncluded false
- rawContentAllowed false

Required functions:

- validateSelfDevelopmentWorkflowCommandPolicy
- validateSelfDevelopmentWorkflowCommandInput
- validateSelfDevelopmentWorkflowCommandResult
- validateSelfDevelopmentWorkflowCommandAudit
- parseSelfDevelopmentWorkflowCommandPolicyText
- parseSelfDevelopmentWorkflowCommandInputText
- parseSelfDevelopmentWorkflowCommandResultText
- buildSelfDevelopmentWorkflowCommandResult
- auditSelfDevelopmentWorkflowCommand

Export the new contract from:

- src/contracts/proof/project-development-feedback/index.ts
- src/contracts/index.ts

## Required Command Adapter

Add:

src/adapters/project-development-feedback/self-development-workflow-command/index.ts

Required functions:

- runProjectDevelopmentSelfDevelopmentWorkflowCommand(input)
- runProjectDevelopmentSelfDevelopmentWorkflowCommandText(inputText)
- main(args)

The command should read one JSON input file path from args.

The command should write deterministic JSON to stdout.

The command should not write files.

The command should not run shell commands.

The command should not execute an agent.

The command should not patch ledger.

Add package script:

project-development:self-dev

## Mode Behavior

Mode prepare_agent_work should consume:

- v0.93 guarded command output
- v0.94 runtime admission policy
- v0.95 agent work packet policy
- task summary
- allowed mutation paths
- required evidence return ids
- required verification claims
- ids and timestamps

It should call existing v0.94 and v0.95 builders or adapters.

It should output runtime admission envelope, agent work packet, prompt projection, and audits if available.

Mode intake_agent_result should consume:

- v0.95 agent work packet
- v0.95 prompt projection
- v0.96 structured agent result
- post-work inventory metadata
- post-work selected-read metadata
- ids and timestamps

It should call existing v0.96 adapter.

It should output agent result intake, post-work reconciliation result, and audit.

Mode admit_evidence should consume:

- v0.96 reconciliation result
- v0.96 intake
- post-work selected-read metadata
- v0.85 candidate result
- v0.88 approval gate result
- v0.90 shadow ledger preview result
- ids and timestamps

It should call existing v0.97 adapter.

It should output proof-owned evidence admission set and audit.

Mode reevaluate_proof should consume:

- v0.97 admission set
- baseline RunInputs
- compiled obligations
- task manifest
- explicit proof runtime preview input packet or injected runtime helpers in tests

It should call existing v0.98 runtime preview entry only when required proof runtime inputs are supplied.

If required proof runtime inputs are missing, it should return blocked, not failed.

## JSON Payload Rules

Use discriminated payload shapes by mode.

Validate payload strictly.

Reject unknown mode.

Reject missing payload.

Reject raw content carriers.

Reject unsafe proof boundary flags.

Each mode should return only the output for that mode.

Do not mix modes in one call.

Do not run earlier steps implicitly unless explicitly required for prepare_agent_work.

## Tests

Add focused tests:

test/contracts/project-development-feedback-self-development-workflow-command-contracts.test.ts

test/adapters/project-development-feedback-self-development-workflow-command.test.ts

Test that:

- validators accept valid policy, input, result, and audit
- parsers parse deterministic JSON
- prepare_agent_work calls existing v0.94 and v0.95 surfaces
- intake_agent_result calls existing v0.96 surface
- admit_evidence calls existing v0.97 surface
- reevaluate_proof blocks when explicit proof runtime inputs are missing
- reevaluate_proof can call v0.98 preview entry with injected test helpers
- unknown mode is blocked or failed deterministically
- raw content carriers are rejected
- all proof boundary flags stay locked
- command text output is deterministic JSON
- main reads one JSON file path and writes to stdout
- command adapter does not import agent execution APIs, command execution APIs, file artifact writers, proof artifact writers, ledger patch writers, or Continuous Integration APIs
- public exports are available from the domain barrel and src/contracts/index.ts
- package script exists and points to the new command adapter

Update existing doc-lock tests only if required.

## Documentation Updates

Update minimally:

- STRUCTURE.md
- README.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/project-development-feedback-module-map.md

Document v0.99 as Narrow Public Self-development Workflow Command.

State clearly:

- v0.99 exposes a public command for explicit step modes
- v0.99 packages v0.94 through v0.98 surfaces
- v0.99 does not add new proof logic
- v0.99 does not execute agent
- v0.99 does not execute commands
- v0.99 does not write proof artifacts
- v0.99 does not patch ledger
- v0.99 does not close obligations by command logic
- next direction is v1 hardening and dogfood release

## Cleanup

Keep GOAL.md clean and current for v0.99.

Do not change unrelated architecture diagnosis files.

## Boundaries

Do not change v0.98 behavior.

Do not change v0.97 behavior.

Do not change v0.96 behavior.

Do not change v0.95 behavior.

Do not change v0.94 behavior.

Do not change proof truth semantics.

Do not change verdict.json or ledger.json artifact semantics.

Do not add dependencies.

Do not add more than the one required package script.

Do not execute agent.

Do not execute host commands.

Do not validate command output.

Do not validate real diffs.

Do not invoke Continuous Integration.

Do not patch ledger.

Do not write proof artifacts.

Do not close obligations by command logic.

Do not mutate baseline RunInputs.

Do not start production active runtime loop.

Do not add large dependency.

Do not use user specified reserved words in file names or file contents.

## Verification

Run:

- npm run typecheck
- npm test -- test/contracts/project-development-feedback-controlled-proof-reevaluation-contracts.test.ts
- npm test -- test/contracts/project-development-feedback-self-development-workflow-command-contracts.test.ts test/adapters/project-development-feedback-self-development-workflow-command.test.ts
- npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Commit after all checks pass.
