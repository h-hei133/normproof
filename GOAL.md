# NormProof v2.22 — Operator Handoff and Native Agent Workflow

## Objective

Implement explicit operator-mediated task and repair handoff for native terminal Agent sessions.

The current system already provides:

- stable pipe attachment;
- native Linux terminal attachment;
- outer-terminal raw byte ownership;
- independent owner-local Supervisor control;
- shared Supervisor command execution;
- serialized run mutation;
- task and repair packet construction;
- direct pipe packet delivery;
- delivery records and ownership binding;
- repair-result intake and reconciliation;
- bounded repair control;
- explicit operation and durable-mutation outcomes;
- installed package and workflow acceptance;
- fail-closed endpoint, process, terminal, and lease cleanup;
- Proof Kernel authority isolation.

Reuse those foundations.

The missing capability is a truthful and durable way for an operator to transfer an existing task or repair packet to an Agent running inside a native terminal without NormProof injecting bytes into that terminal.

Implement:

- explicit handoff preparation;
- explicit operator confirmation;
- exact packet and session binding;
- deterministic replay and stale detection;
- structured public handoff output;
- integration with task and repair workflow state;
- integration with repair-result binding and repair control;
- deterministic installed acceptance;
- a bounded native Codex operational smoke path when local prerequisites are available.

Do not implement keyboard automation, terminal text injection, screen parsing, Agent-brand logic, remote control, or a structured Agent protocol.

GOAL.md is immutable operator input.

Do not edit, regenerate, normalize, shorten, or rewrite GOAL.md during development.

The final git commit must contain this exact GOAL.md together with all implementation, tests, fixtures, documentation, and acceptance changes.

Before committing, verify that:

- the working-tree GOAL.md bytes match the operator-provided file;
- the staged GOAL.md bytes match the working-tree file;
- the committed GOAL.md bytes match the staged file.

## Baseline

Build on the completed owner-local control implementation.

The expected direct ancestor is:

5b4dc19fda6fba0c286f06c60f671291c8372630

Inspect the actual repository state before editing.

Do not rewrite completed local-control, native terminal, packet delivery, repair-control, proof, publication, or lease foundations.

Do not rewrite git history.

## Authority invariant

Preserve the project authority boundary:

- the Agent executes work but cannot prove completion;
- the Supervisor observes, records, coordinates, and requests lifecycle actions but cannot decide proof truth;
- only the Proof Kernel determines obligation closure, verdicts, ledger truth, and final proof;
- a prepared handoff is not delivery;
- an operator confirmation is only an operator claim;
- an operator confirmation does not prove that the Agent read, accepted, understood, or executed a packet;
- a handoff confirmation is not a CompletionClaim;
- a handoff confirmation is not repair success;
- a handoff confirmation is not evidence admission;
- a handoff confirmation is not proof evidence;
- a handoff confirmation is not proof truth;
- a handoff confirmation cannot close an obligation;
- a handoff confirmation cannot authorize publication or finalization;
- a missing Agent response does not convert an operator claim into completion;
- a local-control response does not establish proof truth;
- no workflow projection may imply more authority than the durable record actually carries.

Every handoff preparation, confirmation, projection, diagnostic, and public response must explicitly preserve:

- proofEvidence false;
- proofTruth false;
- finalizationAllowed false where that field belongs to the owning contract.

Do not add an alternate proof, verdict, ledger, admission, gate, or publication path.

## Required investigation

Before changing code, inspect all relevant definitions, callers, stores, projections, and tests, including:

- Supervisor operation parsing;
- operation access classification;
- shared command execution;
- command action execution;
- command result handling;
- local-control request and response projection;
- stable human and JSON output;
- Supervisor session projection;
- durable refresh;
- task packet records;
- repair packet records;
- packet hashes and canonical identities;
- delivery records;
- delivery ownership;
- packet send execution;
- repair-result structured input;
- repair-result durable records;
- repair reconciliation;
- repair-control canonical snapshot;
- repair-control readiness;
- controlled repair execution;
- bounded repair-control driver;
- internal attach startup;
- pipe transport;
- terminal transport;
- installed package acceptance;
- installed workflow dogfood;
- current capability documentation;
- current system map;
- Supervisor runbook;
- repository structure rules.

Use Serena MCP to navigate symbols, references, ownership, and test coverage before editing.

Use the Superpowers Plugin for investigation, design validation, implementation, debugging, test construction, and final review.

## Command model

Add the following Supervisor command forms:

- /np handoff task
- /np handoff repair
- /np confirm handoff HANDOFF_ID

Use one typed preparation operation with a task or repair kind rather than duplicating the complete implementation.

Use one typed confirmation operation.

Recommended internal operation identities are:

- prepare_handoff;
- confirm_handoff.

The exact internal names may differ only when the current command model has a stronger established naming convention.

Both operations are run-mutating Supervisor operations because they may write durable non-proof process records.

Requirements:

- command recognition remains exact;
- extra arguments are rejected;
- missing handoff identifiers are rejected;
- malformed identifiers are rejected before mutation;
- command parsing remains separate from execution;
- command action execution remains separate from result rendering;
- local control and pipe control use the same operation parser and command executor;
- no second handoff command parser is allowed;
- no shell command string is reconstructed for execution;
- no command text is sent to the Agent.

Do not add aliases.

## Existing send behavior

Preserve direct pipe delivery.

For pipe sessions:

- /np send task continues to use the existing task delivery path;
- /np send repair continues to use the existing repair delivery path;
- existing delivery records remain authoritative for Supervisor-owned child writes;
- existing delivery uncertainty semantics remain unchanged.

For native terminal sessions:

- /np send task remains handoff_required;
- /np send repair remains handoff_required;
- mutation remains not_started;
- no PTY bytes are written;
- no delivery record is created;
- no handoff record is created implicitly;
- the response may identify the explicit handoff command as the next operator action.

Handoff preparation must remain an explicit command.

Do not make send automatically prepare or confirm a handoff.

## Production ownership and structure

Add one focused runtime owner for durable operator-handoff records.

The expected location is:

src/runtime/operator-handoff

It should own:

- stable handoff contracts;
- preparation identity;
- confirmation identity;
- validators;
- bounded record loading;
- no-replace storage;
- exact packet binding;
- freshness inspection;
- deterministic current projection.

Add one focused Supervisor adapter location only if needed:

src/adapters/cli-supervisor/operator-handoff

It may own:

- operation execution;
- active-session packet selection;
- safe public result construction;
- interaction with existing delivery state;
- repair-control integration helpers that belong at the Supervisor boundary.

Do not place filesystem storage inside the command parser.

Do not place terminal behavior inside the runtime store.

Do not create:

- another local-control endpoint;
- another socket protocol;
- another mutation queue;
- another lease;
- another session state machine;
- another task packet format;
- another repair packet format;
- another delivery record format disguised as handoff;
- a generic workflow framework;
- a generic event store;
- a public SDK.

Update STRUCTURE.md only for real production ownership additions.

## Durable preparation record

A preparation record must bind one existing canonical packet to one active Supervisor session.

It must contain at least:

- stable schema identity;
- handoffId;
- handoffKind, task or repair;
- runId;
- sessionId;
- task manifest hash;
- active norm-context identity when available;
- packetId;
- packetHash;
- contained packet path relative to the run root;
- all existing canonical packet identity fields required to reject cross-packet or cross-generation reuse;
- repair round or generation identity for repair handoff;
- local host identity;
- local user identity;
- createdAt;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false.

Do not copy packet contents into the handoff record.

Do not create a new task or repair packet while preparing a handoff.

Use the canonical stored task packet or canonical current repair packet.

The packet hash must be computed or loaded through existing canonical packet utilities.

The packet path must be:

- contained by the run root;
- physically validated;
- free of symbolic-link escape;
- bound to the exact bytes whose hash is recorded.

Do not trust a path supplied by the operator.

## Preparation identity

Use a deterministic handoff identity derived from stable canonical fields.

At minimum bind:

- runId;
- sessionId;
- handoff kind;
- packetId;
- packetHash;
- task manifest hash;
- repair round or generation identity when applicable.

Reuse existing canonical serialization and fingerprint utilities.

Do not derive identity from:

- rendered messages;
- absolute workspace location alone;
- creation time alone;
- random process state;
- terminal output;
- operator-entered packet metadata.

An exact repeated preparation for the same active session and packet must reuse the existing valid record and report no new durable mutation.

A conflicting existing record at the same identity must fail closed.

## Durable confirmation record

A confirmation record represents only the operator claim that the identified packet was transferred to the Agent.

It must contain at least:

- stable schema identity;
- confirmationId;
- handoffId;
- handoff kind;
- runId;
- sessionId;
- packetId;
- packetHash;
- preparation record identity;
- operator claim kind with one stable delivered-claim value;
- local host identity;
- local user identity;
- confirmedAt;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false.

Use one no-replace confirmation record per handoff identity.

An exact repeated confirmation must reuse the existing confirmation and report no new durable mutation.

A conflicting confirmation must fail closed.

Do not allow the operator to supply:

- run identity;
- session identity;
- packet identity;
- packet hash;
- repair generation;
- host identity;
- user identity;
- proof fields.

Those values must be loaded from the validated preparation and current process context.

## Durable layout

Use a stable, contained, bounded layout under the current run root.

A reasonable layout is:

- operator-handoff/preparations;
- operator-handoff/confirmations.

Use existing run-record path, no-replace, file-mode, size-bound, canonical JSON, and durability utilities wherever they already satisfy the requirement.

Do not add a mutable current pointer unless repository inspection proves one is necessary.

Prefer deterministic current selection from immutable validated records.

Requirements:

- owner-safe files;
- bounded file size;
- bounded file count;
- strict closed validators;
- unknown fields rejected;
- invalid UTF-8 rejected by existing file-reading boundaries;
- no symbolic-link traversal;
- no arbitrary recursive scan;
- deterministic ordering;
- exact duplicate reuse;
- conflicting duplicate rejection;
- directory durability consistent with existing process-record stores;
- no partial record accepted as current.

Do not make handoff records proof artifacts.

## Bounded history

Handoff record loading must remain bounded.

Use an existing project limit when one already governs similar run records.

Otherwise add a small stable product constant beside the store.

When the bound is exceeded:

- fail closed;
- report handoff state invalid or unavailable;
- do not silently discard records;
- do not silently select a subset;
- do not continue mutation;
- do not allocate unbounded memory;
- do not create a database or compaction service.

The expected normal count is one task handoff and a bounded number of repair handoffs associated with bounded repair work.

## Preparation selection

For task handoff:

- load the canonical stored task record;
- validate its run, manifest, norm context, packet identity, and packet bytes;
- reject if the task record is absent, invalid, conflicting, or stale;
- reject if the active session does not match the preparation binding.

For repair handoff:

- load the canonical current repair packet selected by existing repair workflow state;
- validate the repair packet against the current run, gate, repair round, and generation;
- reject an old repair packet;
- reject multiple conflicting current repair packets;
- reject when no repair handoff is currently required;
- reject when repair-control state is terminal, quarantined, or recovery-blocked;
- reject if the current repair packet changes during preparation.

Do not add another repair packet selector.

Reuse the selector already used by send repair and repair control.

## Freshness and current projection

A preparation is current only while all of the following remain true:

- run identity matches;
- active session identity matches;
- task manifest hash matches;
- active norm-context identity matches when present;
- packet identity matches;
- packet hash matches current packet bytes;
- packet path remains the exact contained packet path;
- repair generation and round remain current for repair handoff;
- no conflicting supervised delivery state makes the handoff stale;
- no conflicting durable handoff record exists.

A confirmation is current only while:

- its preparation is current;
- confirmation identity and bytes validate;
- it belongs to the active session;
- it remains bound to the exact current packet;
- no existing Supervisor-owned delivery conflicts with it.

A session restart makes prior-session preparations and confirmations stale.

A new repair generation makes older repair handoffs stale.

A newly created direct delivery for an unconfirmed preparation makes that preparation stale.

A stale preparation or confirmation remains immutable history but cannot satisfy current workflow state.

Do not delete old records merely because they became stale.

## Existing delivery interaction

Do not represent operator handoff as an AgentDeliveryRecord.

Do not set existing deliveryStatus to sent based on an operator claim.

Create a narrow read-only dispatch projection that can distinguish:

- no dispatch fact;
- current unconfirmed handoff preparation;
- current operator-confirmed handoff;
- existing Supervisor delivery sent;
- existing Supervisor delivery unknown;
- existing Supervisor delivery failed or absent;
- stale handoff;
- conflicting or invalid dispatch state.

This projection remains non-proof operational state.

Requirements:

- a current sent Supervisor delivery blocks new handoff preparation for the same packet;
- a current unknown Supervisor delivery blocks new handoff preparation to prevent duplicate transfer;
- a current operator-confirmed handoff blocks a later direct Supervisor send for the same packet;
- an unconfirmed preparation does not itself prove dispatch;
- direct Supervisor send may supersede an unconfirmed preparation;
- after direct send, confirmation of the superseded preparation is rejected;
- exact reused sent delivery behavior remains unchanged;
- no packet may simultaneously be treated as both operator-confirmed and Supervisor-sent current dispatch;
- conflicting current facts fail closed.

Do not mutate existing delivery history to resolve conflicts.

## Confirmation validation

The confirm command must:

- load the preparation by exact handoffId;
- validate the preparation record;
- confirm active run ownership;
- confirm active session identity;
- revalidate current packet identity and bytes;
- revalidate repair generation when applicable;
- inspect existing Supervisor delivery facts;
- reject stale preparation;
- reject foreign-session preparation;
- reject superseded preparation;
- reject malformed or conflicting durable state;
- store one exact confirmation using no-replace semantics;
- reload and validate the stored confirmation;
- project the current handoff state after storage.

Do not confirm based only on the existence of a preparation file.

Do not accept a confirmation for a handoff from another session.

Do not automatically confirm during preparation.

## Public handoff result

Expose a bounded structured handoff result originating from the handoff execution layer.

Do not parse rendered human text to build JSON output.

The safe public detail should include at least:

- handoffId;
- confirmationId when confirmed;
- kind;
- state;
- packetId;
- packetHash;
- safe packet path;
- repair round or generation identity when applicable;
- whether a durable record was newly stored or reused;
- next operator action;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false.

Use a small closed state set, such as:

- prepared;
- confirmed;
- reused;
- blocked;
- stale;
- invalid.

The exact set may be adjusted to match existing result conventions, but it must distinguish preparation from confirmation and success from blocked or stale state.

Extend the shared command result with one optional safe operation detail if necessary.

Extend the local-control response with one optional closed handoff detail if necessary.

Requirements:

- all non-handoff responses remain compatible;
- unknown response fields remain rejected;
- request authentication remains unchanged;
- response byte bounds remain enforced;
- UTF-8-safe truncation remains enforced;
- no secret is exposed;
- no lease token is exposed;
- no control secret is exposed;
- no raw internal object is serialized;
- no absolute path outside the run root is exposed.

A relative packet path is preferred when it is sufficient for the operator workflow.

## Human output

Human output for preparation must clearly show:

- handoff identity;
- handoff kind;
- packet identity;
- packet hash;
- packet path;
- the exact next operator action;
- that preparation is not delivery;
- that the record is not proof truth.

Human output for confirmation must clearly show:

- handoff identity;
- confirmation identity;
- packet identity;
- operator-claimed transfer state;
- that Agent receipt is not established;
- that Agent execution is not established;
- that proof completion is not established.

Keep output stable, bounded, and suitable for use from a second terminal.

Do not print packet contents automatically.

## Status projection

Extend the existing Supervisor status projection with a bounded current handoff summary.

At minimum show:

- current task handoff state;
- current repair handoff state;
- handoffId when current;
- confirmationId when current and confirmed;
- packetId;
- packetHash;
- stale or invalid reason when relevant;
- next operator action;
- proofEvidence false;
- proofTruth false.

Status remains read-only.

Status must not:

- create records;
- confirm records;
- delete stale records;
- advance repair control;
- claim Agent receipt;
- claim task completion;
- claim repair success.

Use existing durable refresh or status observation ownership rather than adding a second session refresh.

## Repair-control integration

Integrate current operator-confirmed repair handoff into the existing repair-control canonical snapshot and readiness decision.

Use a narrow discriminated dispatch binding with two possible sources:

- existing Supervisor delivery;
- current operator-handoff confirmation.

The dispatch binding must carry the exact packet identity required by repair control.

A valid operator confirmation may satisfy the process-level requirement that the current repair packet has been handed out for external work.

It does not establish that the Agent received or executed the repair.

Required behavior:

- no repair dispatch fact keeps the existing send or handoff action pending;
- native terminal state without a confirmation exposes handoff preparation or confirmation as the next operator action;
- a valid current confirmation allows repair control to wait for an external repair result;
- a prepared but unconfirmed handoff does not satisfy dispatch;
- a stale confirmation does not satisfy dispatch;
- a confirmation for an older repair generation does not satisfy dispatch;
- a conflicting dispatch state blocks repair control;
- a current Supervisor delivery continues to work unchanged;
- repair-control replay remains deterministic;
- repair-control step ceiling remains unchanged;
- no handoff operation is performed implicitly by the repair-control driver.

Do not make the driver write handoff records automatically.

## Controlled repair execution

When the selected repair-control action is repair delivery:

For pipe transport:

- continue existing direct send behavior unless a current operator confirmation already owns dispatch for that packet;
- block duplicate direct send when a current operator confirmation exists.

For native terminal transport:

- do not write PTY bytes;
- do not create a delivery record;
- return a blocked or handoff-required result with the exact next handoff command when no current confirmation exists;
- treat a valid current confirmation as already satisfied process coordination;
- do not report executionPerformed merely because an operator confirmation exists;
- do not report a new canonical delivery mutation when reusing a confirmation.

Preserve all existing unknown-delivery and settlement semantics.

## Repair-result input binding

Extend repair-result intake with the smallest explicit dispatch binding needed for operator handoff.

Preserve the existing Supervisor-delivery input path.

The structured repair result must bind to exactly one dispatch source:

- an existing valid Supervisor delivery record; or
- a current valid operator-handoff confirmation.

Use a closed discriminated field in the structured input and stored result contract.

A reasonable shape is a dispatch binding containing:

- kind;
- delivery record identity for Supervisor delivery; or
- handoffId and confirmationId for operator handoff.

The exact field names should follow current contract conventions.

Requirements:

- both dispatch sources cannot be supplied together;
- a repair result cannot omit the required dispatch binding;
- the handoff binding must match the active run;
- the handoff binding must match the active session;
- the handoff binding must match the exact repair packet;
- the handoff binding must match packet hash;
- the handoff binding must match repair round and generation;
- stale confirmation is rejected;
- prepared but unconfirmed handoff is rejected;
- foreign-session handoff is rejected;
- old-generation handoff is rejected;
- malformed or conflicting handoff state is rejected;
- intake remains one bounded explicit operation;
- stored repair result preserves which dispatch source was used;
- no operator claim is converted into proof evidence.

Do not infer handoff binding from:

- file name;
- packet path;
- most recent timestamp alone;
- terminal output;
- message text;
- the only file found without identity validation.

## Repair reconciliation

Extend reconciliation only as required to validate the new dispatch binding.

Reconciliation must continue to bind:

- repair result;
- repair packet;
- repair round;
- checkpoint;
- verification;
- gate;
- canonical run state.

For operator handoff:

- validate the exact preparation and confirmation;
- validate the exact repair packet bytes and identity;
- preserve the operator-claim meaning;
- do not treat confirmation as evidence that repair work occurred;
- use actual repair-result and canonical verification records for reconciliation;
- preserve existing one-time reconciliation and replay behavior.

Do not weaken supervised-delivery reconciliation.

Do not create a separate operator reconciliation path.

## Task handoff workflow

Task handoff preparation must:

- select the canonical task packet;
- bind the active session;
- expose packet identity, hash, and safe path;
- allow exact preparation reuse;
- allow exact confirmation reuse;
- remain visible in status;
- become stale on session change or task identity change.

Task confirmation does not:

- create a task delivery record;
- assert Agent receipt;
- assert Agent start;
- assert Agent completion;
- authorize CompletionClaim;
- close proof obligations.

Do not add an artificial task-result protocol in this objective.

## Session and restart behavior

Handoff records are durable run history, but current validity is session-bound.

Requirements:

- session exit does not delete handoff history;
- a new session does not reuse a prior-session confirmation as current dispatch;
- a new preparation is required for the new session;
- status may report prior records as stale;
- startup does not mutate old handoff records;
- invalid handoff records do not grant session ownership;
- handoff storage failure follows existing run-mutation settlement and lease rules;
- uncertain handoff mutation retains ownership through existing mutation finalization;
- handoff state never replaces the session lease.

Do not create an independent handoff lease.

## Concurrency and replay

All handoff mutations must pass through the existing shared run-mutation serialization boundary.

Requirements:

- pipe and local requests remain ordered through the same queue;
- preparation and confirmation cannot race with direct delivery;
- preparation and confirmation cannot race with repair generation advancement;
- a packet change during mutation causes fail-closed rejection or uncertainty;
- no operation is run twice;
- no automatic retry is performed;
- exact replay reuses canonical records;
- conflicting replay is rejected;
- client disconnect does not cancel an accepted mutation;
- response delivery failure does not imply rollback;
- operation outcome and durable mutation outcome remain separate.

Do not add another mutex, lock file, queue, or transaction coordinator.

## Storage failure and mutation outcome

Map handoff operation outcomes truthfully.

Examples:

- preparation stored and validated: completed, mutation completed;
- existing exact preparation reused: completed, mutation not_started;
- confirmation stored and validated: completed, mutation completed;
- existing exact confirmation reused: completed, mutation not_started;
- no eligible packet: blocked, mutation not_started;
- stale preparation: blocked, mutation not_started;
- conflicting direct delivery: blocked, mutation not_started;
- validation failure before write: execution_failed or blocked according to the existing semantic owner, mutation not_started;
- write definitely failed before durable installation: execution_failed, mutation not_started;
- durable write outcome unknown: execution_uncertain, mutation may_have_occurred or uncertain;
- post-write canonical reload invalid: execution_failed or execution_uncertain according to existing mutation-finalization rules, with accurate durable mutation outcome.

Do not infer mutation from operation name.

Use existing mutation finalization.

## Terminal isolation

Native terminal isolation is absolute.

Handoff implementation must never:

- call terminal AgentSession input;
- call AttachedSupervisor.writeUserLine for handoff delivery;
- write packet contents into the PTY;
- write command text into the PTY;
- simulate typing;
- simulate paste;
- generate keyboard events;
- inject escape sequences;
- inspect terminal screen state;
- parse terminal output;
- wait for terminal text;
- detect Agent readiness from screen content;
- create an overlay;
- take ownership of outer-terminal input;
- alter raw-mode forwarding;
- add hidden key bindings.

The operator remains the only entity that transfers packet information into the native Agent interface.

Automated tests must prove that preparation, confirmation, status, and repair-control operations do not change child PTY bytes.

## Local-control preservation

Preserve the completed owner-local control capability:

- owner-local Unix socket;
- validated descriptor;
- process-start identity;
- independent control secret;
- bounded request protocol;
- known-operation preservation;
- client and server deadline composition;
- connection-local error ownership;
- endpoint cleanup ownership;
- stale endpoint cleanup;
- request identity capacity;
- UTF-8-safe responses;
- lease retention on cleanup uncertainty.

Handoff operations must use this existing endpoint from a second terminal.

Do not add another endpoint for handoff.

Do not weaken authentication or path validation.

## Pipe preservation

Preserve all existing pipe behavior:

- ordinary Agent input forwarding;
- slash-command interception;
- direct task delivery;
- direct repair delivery;
- delivery records;
- child-input quarantine;
- exact child argv;
- stdout and stderr behavior;
- checkpoint;
- verification;
- gate;
- repair result intake;
- reconciliation;
- completion claim;
- admission;
- proof preview;
- publication;
- publication recovery;
- exit propagation.

Add regression tests proving direct pipe delivery remains unchanged after handoff support.

## Public stable command behavior

The installed stable command must support handoff operations through:

- np control --manifest PATH -- /np handoff task
- np control --manifest PATH -- /np handoff repair
- np control --manifest PATH -- /np confirm handoff HANDOFF_ID

The default manifest form must also work.

Human and JSON output must remain isolated.

Exit status must follow existing stable control status mapping.

Add handoff examples to the control help or runbook without crowding root help.

Do not add a separate executable.

## Deterministic installed acceptance

Extend the existing package and installed workflow harness.

Do not create a second installation framework.

Automated installed acceptance must prove:

- archive integrity;
- new runtime and adapter files are included;
- package exports remain closed;
- isolated offline installation;
- installed pipe attach remains compatible;
- installed native terminal attach remains compatible;
- second-terminal status works;
- installed task handoff preparation works;
- installed task handoff confirmation works;
- exact confirmation replay is reused;
- stale or wrong handoff confirmation is rejected;
- repair handoff preparation works;
- repair handoff confirmation works;
- operator-confirmed repair dispatch is recognized by repair control;
- structured repair result can bind to the operator confirmation;
- reconciliation validates the binding;
- direct pipe delivery remains supported;
- no PTY bytes are written by handoff operations;
- endpoint cleanup succeeds;
- process cleanup succeeds;
- terminal restoration succeeds;
- lease cleanup follows existing truth;
- repository state remains clean.

Use deterministic local fixtures and a local PTY child.

Do not require internet access or external credentials for automated acceptance.

## Native Codex operational smoke

Provide one bounded operator-run smoke path for an installed native Codex TUI.

This is an operational check, not proof truth and not an automated completion oracle.

The smoke path must:

- use the installed np command;
- start Codex through native terminal attachment;
- use a second terminal for np control;
- prepare a task handoff;
- show the exact packet path, identity, and hash;
- require the human operator to transfer the task to Codex;
- record explicit operator confirmation;
- query status;
- optionally prepare and confirm a repair handoff when the scenario reaches repair work;
- exit through the existing controlled lifecycle;
- verify endpoint, terminal, process, and lease cleanup where locally observable.

Requirements:

- no credentials stored in the repository;
- no authentication automation;
- no keyboard injection;
- no screen parsing;
- no output scraping;
- no assumption that Codex is installed;
- no failure of the normal automated suite when Codex or authentication is unavailable;
- clear prerequisite reporting;
- bounded execution;
- no claim that the smoke proves task completion.

Prefer extending the existing dogfood ownership rather than adding a new general harness.

Comprehensive installed product acceptance remains outside this objective.

## Documentation

Update active documentation to describe the implemented workflow.

At minimum update:

- README;
- STRUCTURE.md when production ownership changes;
- current implementation system map;
- internal Supervisor runbook;
- current capability document;
- relevant command documentation;
- installed workflow documentation.

Document:

- preparation versus confirmation;
- operator confirmation semantics;
- task handoff steps;
- repair handoff steps;
- second-terminal command usage;
- public JSON handoff result;
- status projection;
- direct pipe delivery compatibility;
- native terminal isolation;
- repair-result dispatch binding;
- repair-control behavior;
- stale and replay rejection;
- session restart behavior;
- operational smoke prerequisites;
- proof authority boundary.

Move explicit operator task and repair handoff from planned to implemented only after implementation and tests are complete.

Keep structured Agent integration identified as later and optional.

Do not claim:

- automatic terminal delivery;
- Agent receipt detection;
- Agent acceptance detection;
- Agent completion detection;
- remote control;
- release readiness;
- full product acceptance;
- proof truth from operator confirmation.

## Required focused tests

Add or update focused tests covering all requirements below.

### Command parsing

- handoff task parses exactly;
- handoff repair parses exactly;
- confirm handoff parses one valid identifier;
- missing identifier is rejected;
- extra arguments are rejected;
- malformed identifier is rejected;
- operation access is run_mutating;
- existing commands remain unchanged.

### Preparation storage

- task preparation stores one exact record;
- repair preparation stores one exact record;
- exact replay reuses the record;
- conflicting record fails closed;
- packet bytes and hash are bound;
- packet path containment is enforced;
- symbolic-link escape is rejected;
- wrong run is rejected;
- wrong session is rejected;
- stale repair generation is rejected;
- missing packet is blocked;
- bounded record count is enforced.

### Confirmation storage

- current preparation can be confirmed;
- exact confirmation replay is reused;
- prepared but foreign-session handoff is rejected;
- stale handoff is rejected;
- superseded handoff is rejected;
- changed packet bytes are rejected;
- changed packet identity is rejected;
- direct-delivery conflict is rejected;
- conflicting stored confirmation fails closed;
- confirmation contains no proof authority.

### Public results

- preparation reports correct operation and mutation;
- preparation reuse reports not_started;
- confirmation reports correct operation and mutation;
- confirmation reuse reports not_started;
- blocked and stale states are not reported as completed;
- human output contains stable safe fields;
- JSON output contains closed handoff detail;
- response bounds remain enforced;
- secrets never appear.

### Status

- no handoff state is reported accurately;
- prepared task state is reported;
- confirmed task state is reported;
- prepared repair state is reported;
- confirmed repair state is reported;
- stale prior-session state is reported;
- conflicting state is reported fail closed;
- status performs no mutation.

### Delivery interaction

- sent Supervisor delivery blocks preparation;
- unknown Supervisor delivery blocks preparation;
- confirmed handoff blocks later direct send;
- unconfirmed preparation may be superseded by direct send;
- confirmation after superseding direct send is rejected;
- no operator confirmation creates an AgentDeliveryRecord;
- existing pipe delivery replay remains unchanged.

### Repair control

- terminal repair delivery without handoff remains handoff_required;
- preparation alone does not satisfy dispatch;
- current confirmation satisfies dispatch coordination;
- old-generation confirmation does not satisfy dispatch;
- prior-session confirmation does not satisfy dispatch;
- conflicting dispatch state blocks advancement;
- valid confirmation allows waiting for external repair result;
- driver does not create handoff records;
- repair-control ceiling remains unchanged.

### Repair result and reconciliation

- existing delivery binding still works;
- operator-handoff binding works;
- both bindings together are rejected;
- missing required binding is rejected;
- wrong handoff is rejected;
- unconfirmed handoff is rejected;
- stale handoff is rejected;
- wrong packet hash is rejected;
- wrong repair round is rejected;
- wrong generation is rejected;
- stored result preserves dispatch source;
- reconciliation validates the operator-handoff binding;
- confirmation alone never produces repair success.

### Terminal isolation

- task preparation writes no PTY bytes;
- task confirmation writes no PTY bytes;
- repair preparation writes no PTY bytes;
- repair confirmation writes no PTY bytes;
- status writes no PTY bytes;
- repair-control reuse of confirmation writes no PTY bytes;
- raw outer-terminal forwarding remains unchanged;
- no delivery record is written by terminal handoff.

### Concurrency and uncertainty

- concurrent exact preparations produce one canonical record;
- concurrent conflicting actions fail closed;
- preparation cannot race with direct delivery;
- confirmation cannot race with repair generation change;
- client disconnect does not cancel accepted mutation;
- response timeout does not retry;
- unknown durable write reports uncertainty accurately;
- lease retention follows existing settlement rules.

### Installed behavior

- installed task preparation and confirmation;
- installed repair preparation and confirmation;
- installed JSON output;
- installed status projection;
- installed stale rejection;
- installed replay;
- installed repair-result binding;
- installed reconciliation;
- installed direct pipe compatibility;
- installed terminal byte isolation;
- installed cleanup.

## Security and privacy

Handoff public output and records must not expose:

- control secret;
- lease token;
- environment secrets;
- credentials;
- arbitrary environment variables;
- process handles;
- stack traces;
- raw internal objects;
- packet contents unless the operator explicitly opens the validated packet path;
- files outside the run root.

Use current local user and host identity only for local binding.

Do not trust identities supplied through local-control request content beyond the existing authenticated descriptor contract.

Do not make handoff accessible remotely.

## Naming and content restriction

Except for this requirement statement, unchanged historical or compatibility material, and formal GOAL headings, newly created filenames and newly written or substantially rewritten source, test, fixture, documentation, comments, diagnostics, durable records, and public output must not contain the words route、参考、学习、其他仓库名、mvp, temporary version numbers, or temporary phase, stage, milestone, and iteration labels.

Do not place the formal planning version in implementation filenames, directory names, symbols, test names, comments, diagnostics, durable records, package output, or public command output.

Use stable product-domain names that describe actual responsibility.

## Explicit exclusions

Do not implement:

- automatic typing;
- clipboard automation;
- paste automation;
- terminal command injection;
- PTY packet injection;
- terminal screen parsing;
- terminal output scraping;
- hidden keyboard shortcuts;
- terminal overlays;
- Agent receipt detection;
- Agent acceptance detection;
- Agent completion detection;
- Agent-brand-specific production behavior;
- Codex App Server integration;
- ACP integration;
- another structured Agent protocol;
- TCP control;
- remote control;
- multi-host control;
- a permanent daemon;
- a public control SDK;
- a public handoff SDK;
- macOS terminal support;
- Windows terminal support;
- cgroup containment;
- subreaper ownership;
- detached descendant containment;
- a new database;
- registry publication;
- release automation;
- new proof semantics;
- new evidence-admission semantics;
- new verdict semantics;
- new ledger semantics;
- new publication authority;
- new enforcement authority.

## Validation

Run focused checks while implementing and the complete applicable local validation after final changes.

At minimum run repository commands for:

- type checking;
- full automated test suite;
- required benchmarks;
- production build;
- package archive verification;
- package import verification;
- isolated installed-package acceptance;
- installed workflow dogfood;
- handoff-focused acceptance;
- repository structure guards;
- documentation guards;
- naming and content guards;
- git diff whitespace validation.

All required local commands must pass without test failures or implementation errors.

A transient test failure must be investigated and reported.

Do not hide a flaky failure by:

- adding arbitrary delays;
- increasing broad deadlines without evidence;
- disabling concurrency globally;
- skipping the test;
- retrying silently;
- weakening assertions.

If a failure cannot be reproduced after focused investigation, report the exact original failure and the evidence from subsequent runs.

Do not make remote CI a local completion condition.

Do not repeatedly poll GitHub.

Remote connectivity or push failure must be reported separately from implementation status.

## Final review

Inspect the complete diff for:

- false Agent-delivery claims;
- operator confirmation treated as proof;
- confirmation treated as CompletionClaim;
- duplicate packet transfer;
- stale-session reuse;
- old repair generation reuse;
- packet hash mismatch;
- path escape;
- symbolic-link escape;
- unbounded record loading;
- message-text parsing;
- PTY writes;
- screen parsing;
- duplicate command execution;
- duplicate mutation queue;
- direct pipe regression;
- repair-control replay regression;
- repair-result compatibility regression;
- reconciliation weakening;
- local-control regression;
- lease-release regression;
- endpoint cleanup regression;
- secret exposure;
- package drift;
- stale documentation;
- generated residue;
- unrelated refactoring.

## Completion and commit

Completion requires the complete operator-handoff workflow.

Do not declare completion after implementing only preparation, only confirmation, only public output, or only repair-control integration.

Before committing:

- run all required validation;
- review the complete diff;
- verify GOAL.md was not edited;
- verify working-tree, staged, and committed GOAL.md bytes;
- stage GOAL.md with every implementation, test, fixture, documentation, and acceptance change;
- ensure no generated artifact or local credential is staged.

Create one clear git commit containing the complete work and exact GOAL.md.

A suitable commit message is:

feat: add operator handoff workflow

The Agent is allowed to commit after all required checks pass.

A push may be attempted, but push success and remote CI are not local completion requirements.

The final report must include:

- actual commit identifier;
- confirmation that exact GOAL.md is committed;
- final command forms;
- durable preparation and confirmation design;
- record locations;
- packet identity and freshness rules;
- public human and JSON result shape;
- status projection;
- direct-delivery interaction;
- repair-control integration;
- repair-result binding;
- reconciliation behavior;
- terminal isolation evidence;
- installed acceptance;
- native Codex smoke result or explicit prerequisite reason;
- all validation commands and results;
- any transient failures and investigation;
- push result separately;
- remaining concrete limitations.

After this GOAL is complete, the project may proceed to comprehensive installed native workflow product acceptance.
