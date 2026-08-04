# GOAL — v2.23 Operator Workflow Productization

## Objective

Complete Operator Workflow Productization.

Turn the existing installed Supervisor, local control, operator handoff, repair control, completion, final observation, admission, preview, publication, restart, and recovery capabilities into one coherent product workflow that an operator can understand and execute without inspecting internal durable files or reconstructing state from low-level fields.

This is a product capability goal, not another terminal, transport, handoff, lifecycle, or proof-foundation project.

Reuse the existing canonical owners and projections. Do not create a second workflow engine, a parallel state machine, duplicate readiness logic, or new proof authority.

The implementation must support a complete installed workflow with a real Linux terminal, real Codex, explicit operator handoff, finalization, publication, controlled exit, and restart.

## Product outcome

An operator must be able to determine:

- the current workflow state
- the primary operator condition
- why progress is blocked or waiting
- whether the next action is a NormProof command, packet transfer, external file, Agent result, waiting, recovery, inspection, or completion
- the recommended command when a deterministic command exists
- whether external input is required
- which canonical owner produced the controlling decision
- whether recovery is required
- whether final observation, admission, preview, or publication is currently available

The operator must not need to inspect files under the run storage directory to discover the normal next action.

The operator must not need to understand or manually assemble internal identifiers during the normal path when the installed command can safely project them.

## Authority invariant

Preserve the existing authority boundary:

- the Agent executes work but cannot prove completion
- the Supervisor observes, records, coordinates, and explains but cannot determine proof truth
- operator handoff preparation is not delivery
- operator handoff confirmation is only an operator claim
- handoff confirmation is not Agent receipt
- Agent output is not proof
- verification output is not proof by itself
- guidance is not authorization
- a recommended command does not execute or approve that command
- only the Proof Kernel determines obligation closure, verdicts, ledger acceptance, final proof, and publication authority

Every affected guidance projection must remain non-authoritative and must not change:

- proofEvidence=false
- proofTruth=false
- finalizationAllowed=false unless an existing canonical owner already supplies a formally permitted value through its own contract

Do not add hidden approval, automatic progression, implicit acknowledgement, proof creation, admission, or publication.

## Required investigation

Before editing, inspect the current repository and all definitions, callers, projections, tests, installed workflows, and documentation relevant to:

- Supervisor status rendering
- local-control request and response contracts
- human and JSON output adapters
- durable session projection
- task packet state
- operator task handoff
- checkpoint and verification state
- Gate state
- repair-control readiness
- repair packet handoff
- repair-result intake
- reconciliation
- completion-claim intake
- final observation
- Supervisor evidence admission
- preview
- publication
- publication recovery
- restart restoration
- mutation blocking
- ownership cleanup
- installed package acceptance
- installed workflow dogfood
- native terminal acceptance

Identify the current canonical owner of every decision before implementing guidance.

Reuse the existing domain projections and command parsers. Do not copy their decision rules into a new module when they can be called or composed through an existing public boundary.

## Unified operator guidance

Add one compact, read-only guidance projection derived from current canonical state.

The public model should express the following semantic fields, using names that fit existing repository conventions:

- workflowPhase
- operatorCondition
- actionKind
- reason
- recommendedCommand
- requiresExternalInput
- blockingClass
- sourceOwner

The implementation may refine field types and enum values when repository conventions require it, but it must preserve these semantics.

The action kind must cover at least:

- run_command
- transfer_packet
- provide_agent_result
- provide_completion_claim
- wait_for_agent
- recover
- inspect
- finished
- blocked

Do not force a command into states that require waiting or external input.

When no deterministic command exists:

- recommendedCommand must be absent or the existing explicit null representation
- actionKind must still identify the required class of action
- requiresExternalInput must accurately describe whether the operator must provide something outside NormProof

When a deterministic command exists:

- provide one primary recommended command
- use the existing installed CLI syntax
- include required current identifiers when safely available
- use placeholders only for genuinely external file paths or values
- do not present optional alternatives as equally primary
- do not imply that showing the command authorizes execution

## Derivation and ownership

Guidance must be recalculated from the current canonical projection on every status request.

It must not:

- store a separate workflow state
- write a guidance record
- maintain a guidance sequence
- mutate the session
- advance repair control
- create handoff records
- ingest Agent results
- create completion claims
- create final observations
- perform admission
- preview or publish
- recover publication
- settle the Agent process

Use deterministic precedence when multiple facts exist.

The precedence must favor safety and recovery:

1. invalid durable state or mutation blocking
2. publication recovery requirement
3. unsafe or conflicting handoff state
4. repair-control recovery or terminal blocking
5. external Agent result requirements
6. required handoff preparation or confirmation
7. checkpoint, verification, Gate, reconciliation, completion, observation, admission, preview, and publication actions
8. completed or already-published state

Document the precedence only where necessary to explain a durable product contract. Do not create a separate planning document.

Every guidance result must identify the canonical source owner responsible for its primary condition.

## Workflow coverage

Guidance must cover the complete normal workflow:

- newly attached session
- task handoff preparation
- task packet transfer
- task handoff confirmation
- waiting for explicit Agent work
- checkpoint creation
- verification
- Gate decision
- repair-control start
- repair packet creation
- repair handoff preparation
- repair packet transfer
- repair handoff confirmation
- waiting for repair result
- repair-result intake
- reconciliation
- completion candidate
- completion-claim intake
- final observation
- evidence admission
- preview
- publication
- already-published state
- controlled exit
- fresh attach
- restored durable state

Guidance must also cover important closed or recovery conditions:

- invalid durable state
- mutations blocked
- endpoint unavailable
- stale handoff
- foreign-session handoff
- conflicting delivery state
- missing canonical packet
- malformed canonical record
- repair-control recovery required
- repair-control stopped
- missing external result
- invalid completion claim
- final observation ineligible
- admission ineligible or rejected
- publication recovery required
- publication already effective
- publication state requiring manual inspection
- cleanup or ownership uncertainty when it is visible through current status

Do not invent a normal continuation command for fail-closed states.

## Human status

Retain the complete existing human status projection.

Add a compact workflow summary in a stable location near the beginning of the status output so the normal operator action is visible without reading all low-level fields.

The summary must include the unified guidance semantics and use deterministic field ordering.

It must not replace, omit, truncate, or reinterpret existing low-level status fields.

The complete status must remain bounded by the existing local-control frame behavior:

- complete responses within the frame succeed
- responses that cannot fit fail closed
- no field, identifier, hash, Unicode sequence, or line may be silently truncated
- human status and JSON status must describe the same guidance result

Keep the summary compact. Do not duplicate the complete durable status inside the guidance section.

## Structured JSON guidance

Extend the strict local-control response contract so JSON callers receive structured guidance without parsing the human message.

Use the existing response envelope and protocol ownership.

The structured guidance must:

- be optional only for operations where guidance is not meaningful
- be present for successful status responses
- use strict validation
- reject unknown fields
- use bounded strings and enums
- contain no raw durable records
- contain no file bodies
- contain no command output
- contain no secrets
- contain no stack traces
- contain no arbitrary exception text
- remain small enough that status growth does not recreate the retired truncation defect

Human and JSON output must be produced from the same derived guidance object or from one shared semantic owner.

Do not add a parallel JSON-only decision implementation.

## Command usability

The recommended command must reduce unnecessary manual identifier handling.

Where the current command contract requires an identifier already known by the active session, determine whether the existing command parser or a narrow convenience form can safely derive it.

Only add a convenience form when:

- the active canonical item is unambiguous
- stale and conflicting records remain fail closed
- the explicit existing form remains supported
- the convenience does not change authority
- the convenience does not select among multiple valid external files
- the convenience reuses the same command execution owner

Do not redesign the CLI command language broadly.

Do not hide identifiers needed for audit or investigation; keep them in full status fields.

## Restart consistency

The same canonical durable state must derive the same workflow phase, operator condition, action kind, blocking class, and source owner before and after controlled restart.

Session-bound identifiers may change only where existing contracts require freshness.

After restart:

- old handoffs must remain stale or foreign when appropriate
- guidance must recommend a current handoff when required
- repair-control state must restore through its existing owner
- publication state must restore through its existing owner
- no guidance record may be needed
- no normal operator action may depend on in-memory history that is absent from durable state

Add tests comparing live and restored guidance for representative workflow states.

## Publication and recovery

Guidance must clearly distinguish:

- publication is not yet available
- preview is available
- publication is available
- publication is already effective
- publication recovery is required
- only the recovery command is allowed
- automatic recovery is unsafe
- manual inspection or isolation is required

Reuse the existing publication decision fields, permitted command, operator action, retry safety, and manual intervention semantics.

Do not weaken publication authority or infer publication success from file presence.

Normal installed acceptance must complete successful preview and publication.

Recovery guidance must be tested through an existing controlled seam or a legally constructed canonical recovery state. Do not require destructive manual editing of durable files during the real Codex workflow.

## Real self-hosting dogfood

Use the currently installed and identity-frozen NormProof package as the supervising product boundary for development of this Operator Guidance capability.

The supervising executable must not import the changing repository source.

The real development task must:

- run against the NormProof repository
- use real Codex
- use a real Linux terminal
- use a second terminal for local control
- use explicit operator handoff
- have bounded allowed mutation paths
- run real repository verification commands
- naturally exercise at least one failed verification and repair
- proceed through completion claim, final observation, admission, preview, and publication
- exit through controlled lifecycle
- restart and verify restored guidance

This development run is self-hosting dogfood, not the final formal self-hosting release acceptance.

Do not use a trivial single-file fixture as the final product acceptance task.

## Installed product acceptance

Build one candidate package after implementation and required checks pass.

Install the exact candidate archive into a fresh isolated consumer with its required native terminal dependencies.

Use only the installed executable for the final acceptance boundary.

The installed real-Codex workflow must prove:

- task handoff guidance is understandable and correct
- repair guidance is understandable and correct
- waiting states do not fabricate commands
- external-input states identify the required input
- completion-claim guidance is correct
- final-observation guidance is correct
- admission guidance is correct
- preview and publication guidance are correct
- successful publication is reached
- restart preserves workflow interpretation
- old session handoffs become stale when appropriate
- controlled exit returns zero
- the invoking shell remains alive
- terminal state is restored
- endpoint, socket, lease, process group, and process session are cleaned up
- no local-control command writes bytes into the Agent terminal
- no operator guidance creates proof authority

The operator must be able to finish the normal path without inspecting internal durable files.

## Automated validation

Add focused tests at the narrowest existing owners.

At minimum cover:

- guidance model validation
- deterministic derivation
- owner precedence
- empty initial state
- task handoff required
- task handoff prepared
- task handoff confirmed
- waiting for Agent
- checkpoint required
- verification required
- Gate required
- repair-control start
- repair packet required
- repair handoff required
- repair-result required
- reconciliation required
- completion claim required
- final observation required
- admission required
- preview available
- publication available
- publication complete
- publication recovery required
- invalid durable state
- mutations blocked
- stale and conflicting handoffs
- stopped repair control
- live versus restored equality
- human versus JSON semantic equality
- strict JSON schema rejection
- response-frame boundary with guidance present
- installed package workflow
- native terminal workflow
- controlled exit and cleanup

Prefer table-driven derivation tests where they improve clarity without hiding owner-specific behavior.

Retain all existing authority, lifecycle, protocol, package, benchmark, documentation, and structure tests.

## Required checks

Run all repository checks required by the existing package scripts, including:

- focused guidance tests
- affected Supervisor tests
- affected contract tests
- affected local-control tests
- affected repair-control tests
- affected handoff tests
- affected completion and final-observation tests
- affected admission tests
- affected publication tests
- restart tests
- terminal lifecycle tests
- type checking
- complete test suite
- build
- package archive verification
- package import verification
- installed package acceptance
- installed workflow dogfood
- native terminal acceptance
- required benchmarks
- documentation guards
- structure guards
- git diff validation

Inspect the final package archive and repository tree.

## Documentation

Update only the existing owning runbook, installed workflow documentation, CLI documentation, or architecture map when actual product behavior requires it.

Do not add dated planning documents, duplicate design documents, execution diaries, copied smoke transcripts, or temporary acceptance reports to the repository.

Documentation maintenance accompanies the implementation and is not a separate product target.

## Repository structure and naming constraint

Keep the project structure clear and place every change in the narrowest existing semantic owner.

Reuse current projections, protocol encoders, validators, command parsers, durable loaders, fixtures, installed harnesses, process inspection, and terminal lifecycle foundations.

Do not introduce duplicate utility layers, parallel domain models, speculative abstractions, unrelated cleanup, broad formatting changes, generated archives, copied consumers, smoke workspaces, audit directories, or credentials.

Except for this formal requirement statement, unchanged historical or compatibility material, and formal GOAL headings, newly written file names, source, tests, documentation, comments, diagnostics, durable records, and public output must not contain route、参考、学习、其他仓库名、mvp, temporary development version numbers, or temporary development phase, stage, milestone, and iteration labels.

GOAL.md is exact operator input and must not be rewritten.

## Completion report

Report:

- canonical owners reused
- files changed
- guidance public model
- derivation precedence
- command usability decisions
- human status behavior
- structured JSON contract
- response-frame effect
- restart consistency results
- publication and recovery behavior
- focused test results
- complete repository check results
- installed candidate archive identity
- real Codex workflow result
- publication result
- controlled exit and cleanup result
- remaining limitations
- commit identifier

The work may be committed after every required check and installed acceptance passes.
