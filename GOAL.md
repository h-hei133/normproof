# v2.6 Goal: First Real Self-Development Session

Current task: connect the existing v2 terminal supervisor to one real NormProof self-development session without adding repair delivery, repair execution, repair-result intake, or final proof.

GOAL.md is immutable task input.
Do not edit GOAL.md.
Complete the phases in order.
After each phase passes its checks, read GOAL.md again before starting the next phase.
Commit the completed work only after every final check passes.

## Product outcome

The completed work must support this real internal flow:

task manifest
→ task packet
→ attach terminal agent
→ checkpoint
→ allowlisted verification
→ gate
→ optional repair packet storage
→ session exit

The run must use the real NormProof workspace, real git state, real verification commands, and the existing v2 runtime stores.

The session remains a process workflow only.
It must not write verdict.json or ledger.json.
It must not claim final proof.

## Global boundaries

- Preserve all current public v2 packet shapes.
- Do not modify src/contracts/v2.
- Do not modify proof behavior in src/core or src/engine.
- Do not change RunInputs.
- Do not add repair packet delivery.
- Do not send task or repair packets to the child agent.
- Do not add automatic repair execution.
- Do not add repair-result intake.
- Do not add completion-claim runtime handling.
- Do not add final checkpoint or final proof behavior.
- Do not write verdict.json or ledger.json from the supervisor flow.
- Do not add dependencies.
- Do not add package scripts.
- Do not add a server, daemon, database, desktop surface, editor integration, or network service.
- Do not create a second task manifest format.
- Do not duplicate the existing task manifest parser.
- Do not duplicate checkpoint, verification, gate, repair, path, revision, or JSON storage helpers.
- Keep adapters responsible for input, lifecycle, child process control, and presentation.
- Keep runtime responsible for validated process-record construction and storage.
- Keep policy responsible for repair decisions.
- Keep all new task, session, checkpoint, verification, gate, repair, and meta files outside proof truth.
- Keep file names short, stable, lowercase, and kebab-case.
- Honor the reserved wording checks already enforced by the project.
- Do not create temporary planning documents.

## Allowed changes

- GOAL.md only as the unchanged milestone input already written by the user
- src/runtime/agent-task/**
- src/runtime/run-records/**
- src/runtime/checkpoint/**
- src/runtime/agent-repair/**
- src/adapters/cli-supervisor/**
- src/policy/v2-repair/**
- test/runtime/agent-task/**
- test/runtime/run-records/**
- test/runtime/checkpoint/**
- test/runtime/agent-repair/**
- test/adapters/cli-supervisor/**
- test/policy/v2-repair/**
- test/structure.test.ts
- test/docs/v2-planning-docs.test.ts
- README.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/normproof-v2-plan/**
- docs/dogfood/runs/**

## Do not modify

- src/contracts/v2/**
- src/core/**
- src/engine/**
- src/contracts/sidecar/**
- src/runtime/check-run.ts
- src/runtime/sidecar-check-run.ts
- src/manifest/task-manifest.ts
- package.json
- norm-packs/**
- norm-sources/**
- examples/**
- docs/releases/**
- docs/runbooks/**

## Phase 1: Task Packet Runtime

Create a narrow v2 task runtime that converts the existing TaskManifest object into the existing v2 task_packet contract.

Suggested structure:

- src/runtime/agent-task/task-packet-builder.ts
- src/runtime/agent-task/task-store.ts
- src/runtime/agent-task/task-meta.ts
- src/runtime/agent-task/index.ts

Requirements:

- Reuse parseTaskManifest from the existing manifest module.
- Compute the task manifest SHA-256 hash from the exact manifest bytes.
- Use manifest.taskId as runId only when it is a valid compact id.
- Use manifest.goal as the task goal.
- Use manifest.mode as the task domain.
- Use constraints.allowedPaths as allowed mutation paths.
- Use constraints.forbiddenPaths as forbidden mutation paths.
- Derive deterministic compact verification command ids from canonical argv arrays.
- Identical argv arrays must produce the same command id.
- Different argv arrays must not silently share one command id.
- Keep the command-id mapping in validated internal task meta.
- Put required verification command ids in requiredEvidenceIds when verification.required is true.
- Put all derived command ids in allowedVerificationCommands.
- Use one stable completion rule stating that completion cannot be claimed until the gate and final proof pass.
- Validate the task packet with the existing v2 validator.
- Store the packet under task/task-packet.json.
- Store internal data under task/meta.json.
- Internal meta must contain runId, manifestHash, command mapping, createdAt, and false proof flags.
- Do not store the raw manifest body in packet or meta.
- Detect packet-only and meta-only partial states.
- An existing matching task record may be reused.
- An existing task record with a different manifest hash must fail with task_conflict.
- Task packet and task meta remain non-proof process records.

Required tests:

- valid manifest builds a valid task packet.
- deterministic command ids remain stable.
- distinct commands receive distinct ids.
- required evidence ids match required verification commands.
- optional verification produces no required verification evidence ids.
- invalid task id writes nothing.
- invalid manifest hash writes nothing.
- packet and meta mismatch fails closed.
- packet-only and meta-only states fail closed.
- repeated initialization with the same manifest is idempotent.
- repeated initialization with changed manifest bytes returns task_conflict.
- raw manifest text is absent from packet and meta.

Phase checks:

- npm run typecheck
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/run-records/
- npm test -- test/contracts/v2-agent-protocol.test.ts

Stop after these checks pass.
Read GOAL.md again before Phase 2.

## Phase 2: Internal Attach Entry

Add a narrow internal command entry for the existing terminal supervisor.

Suggested files:

- src/adapters/cli-supervisor/cli.ts
- src/adapters/cli-supervisor/task-input.ts
- src/adapters/cli-supervisor/session-start.ts

Required invocation shape:

tsx src/adapters/cli-supervisor/cli.ts --manifest path/to/task.json -- agent-command agent-arg

Requirements:

- Parse argv without a shell string.
- Require exactly one manifest option.
- Require a child agent argv after the separator.
- Read and parse the existing task manifest.
- Resolve a relative manifest workspace from the manifest file directory.
- Require the workspace to exist and be a git workspace.
- Require manifest.taskId to be a valid v2 run id.
- Derive runRoot as workspace/.normproof/runs/runId.
- Initialize or load the task packet record before spawning the child agent.
- Build the verification allowlist from task meta command mappings.
- Use the task packet required evidence ids for gate execution.
- Pass the real manifest hash, workspace, runRoot, allowlist, path policy, and required evidence ids into the existing supervisor.
- Print a compact startup summary containing run id, workspace, runRoot, task packet path, and verification command ids.
- Do not print raw manifest text.
- Do not print secrets.
- Do not forward NormProof control commands to the child process.
- Preserve the existing supervisor control commands and output meaning.
- Return a controlled nonzero process status for invalid input, task conflict, unsafe paths, child launch failure, or unexpected session failure.
- Do not add a package script in this milestone.
- Do not describe this internal entry as an external release.

Required tests:

- valid manifest starts the existing supervisor with derived configuration.
- relative workspace resolution is deterministic.
- missing manifest fails before child spawn.
- invalid manifest fails before child spawn.
- invalid task id fails before child spawn.
- missing child argv fails before child spawn.
- task conflict fails before child spawn.
- startup summary lists derived verification command ids.
- child launch failure is controlled.
- control lines remain hidden from child stdin.
- normal agent input still passes through.
- clean exit preserves the existing behavior.

Phase checks:

- npm run typecheck
- npm test -- test/runtime/agent-task/
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/

Stop after these checks pass.
Read GOAL.md again before Phase 3.

## Phase 3: Session Safety Corrections

Close the two remaining session-level correctness gaps before dogfood use.

### Run directory rules

- Reject runRoot when it equals workspaceRoot.
- Require the supervisor runRoot chain under workspaceRoot to use ordinary directories.
- Reject symbolic-link path segments between workspaceRoot and runRoot even when they point back inside workspaceRoot.
- Keep existing physical and lexical containment checks.
- Compute ignored workspace paths from the accepted ordinary runRoot location.
- Do not allow NormProof process records to make the active workspace appear stale.

### Stale repair behavior

- Detect workspace_revision_stale in the latest gate obligations.
- Do not build a misleading repair packet for that state.
- Return a controlled checkpoint_refresh_required result.
- The human message must instruct the user to create a new checkpoint, rerun required verification, and run the gate again.
- Do not add a new public repair instruction kind.
- Do not modify the repair_packet contract.
- Do not write a repair packet or repair meta for this failure.
- Keep normal missing-evidence and failed-verification repair packet behavior unchanged.

Required tests:

- runRoot equal to workspaceRoot is rejected.
- a symbolic-link segment inside the runRoot chain is rejected.
- an ordinary derived runRoot is accepted.
- process-record writes do not make the workspace stale.
- workspace_revision_stale returns checkpoint_refresh_required.
- stale workspace produces no repair packet or repair meta.
- missing verification still produces the existing repair instruction.
- failed verification still produces the existing repair instruction.

Phase checks:

- npm run typecheck
- npm test -- test/runtime/run-records/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/agent-repair/
- npm test -- test/policy/v2-repair/
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass.
Read GOAL.md again before Phase 4.

## Phase 4: First Real Self-Development Session

Run the new internal attach entry against the actual NormProof workspace.

Session requirements:

- Use the real project workspace.
- Use a real task manifest parsed by the existing parser.
- Use a unique compact run id.
- Use an actual local interactive child process.
- Do not claim that the child process performed the source changes.
- Create a real checkpoint from the current git state.
- Run real allowlisted verification commands through the supervisor.
- Include npm run typecheck.
- Include at least one focused v2 test command.
- Build a real gate from those verification records.
- Store a repair packet only when the real gate requires one.
- Exit through the supervisor command.
- Confirm the run contains task, checkpoint, observation, verification, gate, and optional repair process records as appropriate.
- Confirm the run contains no verdict.json and no ledger.json.
- Confirm raw diff and command output are not embedded in compact packets or meta.
- Do not commit the generated .normproof run directory.

Create:

- docs/dogfood/runs/2026-07-10-v2-first-session.md

The dogfood record must include:

- task summary.
- run id.
- manifest hash.
- child process description.
- commands entered.
- verification command-id mapping.
- checkpoint ids.
- verification record ids.
- gate id and status.
- repair packet id when present.
- controlled failures encountered.
- usability findings.
- architecture findings.
- confirmation that no proof artifacts were written.
- confirmation that agent output and process records were not treated as proof.
- exact checks executed after the session.

Do not fabricate a successful state.
Record the actual observed outcome.

## Documentation alignment

Update active documents to reflect the implemented state:

- README.md must no longer say the v2 supervisor is only planned.
- The product definition must mark task packet initialization and the first internal session as implemented.
- The development plan must mark v2.6 complete only after the dogfood record exists.
- The current implementation map must distinguish the internal attach entry from a future stable external release.
- STRUCTURE.md must record the new agent-task ownership.
- Repair delivery, automatic execution, repair-result intake, completion-claim handling, self-directed execution, and final proof must remain marked unimplemented.

Documentation must not present the dogfood session as final proof or as an external release.

## Final verification

Run all of the following after the real session and documentation updates:

- npm run typecheck
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/run-records/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/
- npm test -- test/policy/v2-repair/
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/structure.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Completion requirements:

- Confirm all four phases were completed in order.
- Confirm GOAL.md was read again before each new phase.
- Confirm GOAL.md was not edited after the task began.
- Confirm the existing task manifest parser was reused.
- Confirm public v2 packet shapes remain unchanged.
- Confirm package.json remains unchanged.
- Confirm no dependency was added.
- Confirm no repair packet was sent to the child agent.
- Confirm no repair was automatically executed.
- Confirm no repair result was admitted.
- Confirm no completion claim was processed.
- Confirm no verdict.json or ledger.json was written by the supervisor flow.
- Confirm the first real v2 self-development session is documented accurately.
- Commit the completed work after every check passes.
