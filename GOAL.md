# Product Goal and Architecture Redefinition

## Objective

Update the active product and architecture documentation so NormProof clearly distinguishes the implemented line-oriented pipe supervisor from the planned native terminal capability.

This task changes documentation and documentation contract tests only. It must not change runtime behavior.

The current stable attach, installed package boundary, installed workflow acceptance, proof preview, sealed publication, publication recovery, and pipe-compatible child workflow remain implemented capabilities.

## Product Decision

NormProof Terminal Agent Supervisor will support two transport families:

* Pipe transport for line-oriented, machine-friendly child processes.
* PTY transport for native full-screen terminal applications on supported local systems.

Pipe transport is implemented.

PTY transport is a committed product direction but is not implemented by this task.

The product documentation must clearly state that:

* native terminal interaction and Supervisor control have separate input ownership;
* native terminal bytes belong to the attached application;
* Supervisor commands for a native terminal session require an independent local control channel;
* automatic packet delivery and operator handoff are different capabilities;
* operator confirmation is not agent acknowledgement;
* terminal output is not proof evidence or proof truth;
* proof evaluation and publication authority remain independent of transport.

## Adapter Capability Model

Update the active adapter architecture to include:

* PipeAgentAdapter
* PtyAgentAdapter
* CodexAppServerAdapter
* AcpAgentAdapter

Supervisor behavior must depend on declared capabilities rather than an agent command name or brand.

The capability model should cover at least:

* line input
* raw terminal input
* terminal resize
* structured task delivery
* structured repair delivery
* automatic delivery settlement
* operator handoff
* structured result
* resume
* interrupt
* machine output
* foreground process-group settlement

Document narrow planned boundaries for:

* AgentSessionTransport
* AgentSessionSettlement

These boundaries must preserve existing pipe behavior and allow publication and shutdown logic to depend on session settlement rather than direct-child-only hooks.

Do not implement these contracts in runtime code during this task.

## Ownership Boundaries

Keep the dependency direction explicit:

* core and engine do not know about PTY, terminal state, local sockets, or terminal escape sequences;
* runtime does not own PTY backends, raw terminal mode, local endpoint servers, or host terminal integration;
* the command-line Supervisor adapter owns child processes, PTY integration, terminal state, local control endpoints, and host-specific settlement;
* proof truth and publication authority remain owned by the existing proof runtime.

Document planned source ownership inside the existing command-line Supervisor structure. Do not create a second Supervisor implementation or a parallel architecture tree.

## Native Terminal Interaction

Document the planned native terminal contract:

* terminal mode is selected explicitly;
* it is not selected by inspecting the child command name;
* the outer input and output must satisfy terminal requirements;
* machine JSON framing and native terminal mode are incompatible;
* the current pipe behavior remains the default;
* child arguments remain unchanged;
* terminal creation, raw mode, resize, signal handling, foreground process-group settlement, restoration, and cleanup are owned by the terminal adapter;
* failure to confirm terminal or process-group settlement must retain ownership and fail closed.

Do not claim arbitrary containment of descendants that detach from the controlled terminal session.

## Independent Supervisor Control

Document the planned separation between:

* the native terminal data plane used by the attached application;
* the local Supervisor control plane used from another terminal.

The control plane should use an owner-local operating-system channel such as a Unix domain socket.

Document these boundaries:

* no network listener;
* no remote control;
* restricted runtime-directory and descriptor permissions;
* bounded requests;
* strict field validation;
* one command per request;
* reuse of the existing command parser and control actions;
* the attach owner remains the mutation authority;
* the control client does not write durable records directly;
* endpoint descriptors are live coordination records, not proof records or authority objects;
* endpoint publication occurs only after the terminal session identity and ownership are fully established.

Do not implement the endpoint in this task.

## Operator Handoff

Document operator handoff as a planned capability distinct from automatic delivery.

The documentation must state that operator handoff:

* presents one exact task or repair instruction bound to a canonical packet;
* requires explicit operator confirmation before the related control state advances;
* does not prove that the agent received, understood, accepted, or executed the instruction;
* does not create proof evidence or proof truth;
* remains bound to the current run, session, packet identity, checkpoint, and repair round;
* must fail closed for stale, conflicting, or mismatched confirmation.

Automatic task and repair delivery remains available only to adapters that support structured child-input writes.

Native terminal interaction must not use keyboard simulation as a substitute for structured delivery.

## Capability Sequence

Present the future work as an ordered capability sequence using descriptive names rather than numbered milestones:

* PTY interactive foundation
* local Supervisor control
* operator handoff and native Codex workflow
* installed native workflow acceptance
* structured Codex adapter

The documentation must make the dependency order clear:

* stable terminal lifecycle comes before local control;
* stable local control comes before operator handoff;
* native workflow acceptance must not introduce new transport or handoff semantics;
* the structured Codex adapter is an optional later capability and is not a prerequisite for PTY interaction.

The native interaction path and structured automation path must remain parallel product paths.

## Support Boundary

Synchronize the active support statements into three clear groups.

Implemented:

* stable pipe-compatible attach;
* explicit pipe task and repair delivery;
* installed command and private local package;
* installed workflow acceptance;
* proof preview;
* sealed publication and recovery;
* current tested Node and Linux environment.

Planned:

* native PTY interaction;
* terminal resize and foreground-session settlement;
* independent local Supervisor control;
* explicit operator task and repair handoff;
* installed native Codex workflow acceptance;
* structured Codex protocol integration.

Not supported:

* automatic structured injection into a native terminal interface;
* parsing terminal screen output to advance Supervisor state;
* a single-terminal Supervisor command overlay;
* remote Supervisor control;
* unsupported operating-system PTY behavior;
* guaranteed containment of every detached descendant;
* registry distribution;
* a public package SDK.

Do not describe planned capabilities as implemented.

## Documentation Scope

Update the existing active documentation that owns:

* the product definition;
* the current capability summary;
* the terminal Supervisor architecture;
* the development sequence;
* adapter protocols and capability negotiation;
* adoption order;
* source ownership;
* current implementation boundaries;
* operator-facing support statements;
* documentation synchronization rules.

Prefer updating existing documents over adding new documents.

Add a new document only when no current active document can own the subject cleanly. Any new location must follow the existing ownership hierarchy and be reflected in the structure documentation and documentation tests.

Do not rewrite historical run records, archived plans, release records, or dated observations to make them sound current.

The operator runbook may describe only implemented commands and behavior. Planned terminal behavior must be clearly labelled as unavailable.

## Documentation Contract Tests

Update the documentation contract tests so they enforce the important boundaries:

* pipe remains implemented;
* PTY remains planned;
* native terminal input and Supervisor control are separated;
* adapter behavior is capability-driven;
* automatic delivery and operator handoff are distinct;
* proof truth is transport-independent;
* planned capability names and dependency order are consistent;
* unsupported claims remain absent.

Prefer focused semantic assertions over copying long documentation paragraphs into tests.

Do not weaken existing proof-boundary or implemented-capability assertions.

## Scope Exclusions

Do not change:

* runtime or product source code;
* package contents or dependencies;
* command parsing or command output;
* process, lease, shutdown, publication, repair-control, or proof semantics;
* continuous integration behavior;
* dogfood implementation;
* archive and release records;
* public package visibility.

Do not implement a PTY backend, local endpoint, operator handoff record, or structured agent adapter.

## Validation

Run:

* npm run typecheck
* npm test
* git diff --check

Review the final diff for:

* accidental runtime changes;
* planned behavior presented as implemented;
* duplicated architecture documents;
* conflicting support statements;
* transport concerns entering core, engine, or runtime ownership;
* direct-child assumptions incorrectly described as terminal-session support;
* broad wording-only test rewrites that weaken documentation contracts.

## Git Discipline

The previous documentation synchronization must already exist as a separate local commit before this task begins.

Do not amend, squash, reorder, or rewrite that commit.

GOAL.md is operator-supplied task input. Do not edit it.

Include the existing GOAL.md unchanged in the new task commit.

After validation succeeds:

* create one new commit containing this task only;
* verify the working tree is clean;
* push the current branch.
