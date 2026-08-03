# NormProof v2.21.2 — Local Control Semantic Closure

## Objective

Complete the final semantic and lifecycle corrections required before closing the independent owner-local Supervisor control objective.

The existing implementation already provides:

- an owner-local Linux Unix domain socket;
- a validated endpoint descriptor;
- an independent control secret;
- Supervisor process-start identity validation;
- a stable local control client;
- a bounded one-request protocol;
- shared pipe and local command execution;
- explicit operation and durable-mutation outcomes;
- corrected client and server deadline budgets;
- transactional descriptor creation;
- secure runtime-directory validation;
- server and socket error ownership;
- bounded request identity capacity;
- UTF-8-safe response truncation;
- terminal byte isolation;
- package and installed workflow acceptance.

Preserve that architecture.

This repair must close the remaining semantic gaps in:

- proof-preview result projection;
- bounded repair-control result projection;
- known-operation response projection;
- connection-level error ownership;
- endpoint cleanup ownership;
- stale endpoint cleanup ordering;
- stale cleanup uncertainty propagation;
- lease retention during uncertain startup cleanup;
- current capability documentation.

Do not rebuild the local-control subsystem.

Do not add another endpoint, protocol, command executor, queue, lease mechanism, state machine, or durable store.

GOAL.md is immutable operator input during development. Do not edit, regenerate, normalize, shorten, or rewrite it.

The final git commit must include this exact GOAL.md together with all implementation, test, and documentation changes. Do not omit GOAL.md because it remained unchanged during implementation.

Before committing, verify that:

- the working-tree GOAL.md bytes match the operator-provided input;
- the staged GOAL.md bytes match the working-tree file;
- the committed GOAL.md bytes match the staged file.

## Authority invariant

Preserve the project authority boundary:

- the Agent executes work but cannot prove completion;
- the Supervisor observes, records, coordinates, and requests lifecycle actions but cannot decide proof truth;
- only the Proof Kernel determines obligation closure, verdicts, ledger truth, and final proof;
- command status and durable mutation are separate operational facts;
- a successful local-control response is not proof truth;
- a failed or missing response does not imply rollback;
- operator actions, endpoint state, stale cleanup, socket errors, process identity, handoff requirements, and mutation observations are non-proof operational state;
- connection delivery failure must not become proof or ownership authority;
- cleanup uncertainty must remain attributable and fail closed;
- no change in this work may add proof, admission, publication, ledger, verdict, or enforcement authority.

Do not add a second proof path or publication path.

## Required investigation

Before changing code, inspect the current implementations and all relevant callers, including:

- command-handler result projection;
- proof-preview execution and output;
- control-execution projection;
- repair-control driver status and stop reasons;
- mutation finalization;
- local-control server request lifecycle;
- local-control endpoint lifecycle;
- accepted socket ownership;
- response write behavior;
- endpoint close behavior;
- stale descriptor and runtime-directory cleanup;
- startup endpoint creation and lease release;
- startup failure retention paths;
- focused endpoint, server, client, command, and lifecycle tests;
- package acceptance;
- installed workflow dogfood;
- active capability and architecture documentation.

Use Serena MCP to navigate definitions, references, call sites, tests, and ownership boundaries before editing.

Use the Superpowers Plugin for systematic investigation, implementation, test design, debugging, and final review.

Reuse the existing production seams.

Do not duplicate:

- Supervisor operation parsing;
- command action execution;
- command result handling;
- mutation serialization;
- endpoint creation;
- process inspection;
- lease ownership;
- shutdown control;
- package installation;
- installed acceptance.

## Proof-preview result projection

Correct the public result mapping for the existing proof-preview operation.

The proof-preview execution result already distinguishes:

- evaluated;
- blocked;
- failed;
- stale.

The shared command result must project those facts accurately.

Required mapping:

- evaluated maps to operation succeeded;
- blocked maps to operation blocked;
- failed maps to operation failed;
- stale must map to a non-success outcome that accurately represents the existing preview contract;
- every proof-preview result reports durable mutation not_started;
- proof-preview quarantine or session projection changes must remain represented separately from durable mutation;
- proof-preview must never report a completed durable mutation;
- proof-preview must never write proof artifacts;
- proof-preview must never gain finalization authority.

Do not infer preview outcome from rendered message text.

Do not collapse blocked, failed, or stale into succeeded.

Human pipe output must remain compatible while the structured local-control result becomes accurate.

Add exhaustive focused tests for every proof-preview status.

## Repair-control bounded result projection

Correct the result mapping for the bounded repair-control driver.

The driver may return:

- paused;
- terminal;
- failed;
- unknown;
- limit_reached.

The operation outcome and durable mutation outcome must remain separate.

Required semantics:

- paused maps to blocked;
- terminal maps to blocked;
- failed maps to failed;
- unknown maps to uncertain;
- limit_reached maps to blocked, even when earlier bounded steps completed durable mutations;
- mutationPerformed true maps to completed when the driver reports a known completed mutation;
- an unknown mutation result maps to may_have_occurred or uncertain according to the existing driver facts;
- no mutation maps to not_started;
- reaching the invocation ceiling must not report the entire operation as completed;
- a blocked result may still report mutation completed when prior bounded steps were committed;
- command-invalid handling must preserve the known operation and execution facts if that branch remains reachable.

Do not change the invocation ceiling.

Do not change repair-control state transitions.

Do not create a second driver result model.

Add focused tests covering:

- limit reached without mutation;
- limit reached after one or more committed mutations;
- paused after mutation;
- terminal after mutation when representable;
- unknown delivery;
- settlement uncertainty;
- command-invalid projection if reachable.

## Known operation projection

Once a local-control request has passed protocol parsing and its Supervisor operation is known, preserve that operation identity in all later responses where doing so is safe.

Compute the operation context immediately after successful request parsing.

Use it for responses including:

- endpoint no longer accepting;
- duplicate request identity;
- request identity capacity exhausted;
- handler execution timeout;
- handler execution failure;
- response delivery classification where the client already knows the command;
- other post-parse rejections.

Required behavior:

- capacity exhaustion returns endpoint_unavailable;
- capacity exhaustion returns mutation not_started;
- capacity exhaustion includes the known operation;
- duplicate request rejection includes the known operation;
- endpoint closing after request parsing includes the known operation;
- the command handler must not run for duplicate or capacity-rejected requests.

Authentication failure must remain fail closed.

Do not expose sensitive endpoint information merely to preserve operation identity.

Do not include secrets, tokens, internal identities, process handles, stack traces, or authority objects.

Update tests that currently expect operation null after a successfully parsed command.

## Connection errors versus endpoint ownership errors

Separate connection-local delivery failures from endpoint-resource ownership failures.

A normal client connection may produce:

- early disconnect;
- connection reset;
- broken pipe;
- response write failure;
- response close before confirmation;
- malformed response delivery at the client.

These are connection or response-delivery facts.

They must not automatically make the entire endpoint cleanup uncertain.

Required behavior:

- a client disconnect does not mark endpoint ownership cleanup failed;
- a response write error does not by itself retain the session lease;
- connection reset does not by itself mark the listening endpoint invalid;
- broken pipe does not by itself mark endpoint cleanup failed;
- accepted work continues after client disconnect;
- accepted run-mutating work remains serialized and Supervisor-owned;
- response delivery failure never rolls back accepted work;
- response delivery failure remains visible through the existing client response contract when observable;
- connection-local errors settle and remove that socket from endpoint ownership tracking;
- endpoint close may still succeed after ordinary connection-level failures.

Endpoint cleanup must still fail closed for:

- listening server runtime errors;
- listener closure uncertainty;
- accepted operation settlement uncertainty;
- socket file identity changes;
- descriptor identity changes;
- socket file cleanup failure;
- descriptor cleanup failure;
- runtime directory cleanup failure;
- unknown accepted socket settlement;
- other endpoint-owned resource uncertainty.

Do not silence all socket errors.

Classify each error by the resource that owns it.

Do not create a generic error registry.

## Accepted socket lifecycle

Every accepted socket must retain an error owner until that connection is settled.

The connection lifecycle must distinguish:

- ordinary connection completion;
- ordinary client disconnect;
- response delivery failure;
- endpoint-owned socket settlement uncertainty.

Requirements:

- connection-local error listeners must prevent unhandled EventEmitter errors;
- connection-local listeners must be removed after confirmed settlement;
- a settled client socket must be removed from the endpoint socket set;
- endpoint shutdown must bound any sockets that have not settled;
- a socket that cannot be closed or destroyed within the endpoint cleanup bound must cause cleanup failure;
- an ordinary EPIPE or ECONNRESET on an otherwise settled connection must not poison later endpoint cleanup;
- no listener or timer may remain after confirmed connection settlement.

Add focused tests proving:

- disconnect after request acceptance completes the handler;
- server close is confirmed after an ordinary client disconnect;
- response write EPIPE does not retain endpoint ownership when the socket settles;
- response reset does not retain endpoint ownership when the socket settles;
- an actually unsettled socket still fails cleanup closed;
- server runtime error still fails cleanup closed.

## Stale endpoint cleanup preflight

Reorder stale endpoint cleanup so all removable resources are validated before destructive mutation begins.

Before deleting the stale socket or descriptor, validate:

- descriptor schema and exact identity;
- stale owner process absence or process-start mismatch;
- socket path safety;
- socket identity if present;
- runtime directory identity;
- runtime directory ownership and permissions;
- runtime directory contents;
- that no unknown resource exists in the runtime directory;
- that the descriptor remains unchanged after inspection.

For a normal stale endpoint, the runtime directory may contain only the exact expected stale socket, or be empty if the socket is already absent.

If the runtime directory contains any unknown entry:

- reject cleanup before deleting the socket;
- reject cleanup before deleting the descriptor;
- preserve every stale resource unchanged;
- report a stable cleanup failure;
- do not proceed to create a replacement endpoint.

If the runtime directory identity or permissions change during preflight:

- delete nothing;
- fail closed.

Do not recursively remove stale runtime directories.

Do not remove unknown files.

Do not remove a live, foreign, or uncertain endpoint.

## Stale endpoint cleanup transaction

After complete preflight, perform stale cleanup in one explicit bounded transaction.

Track:

- whether the stale socket existed;
- whether the stale socket was removed;
- whether the descriptor was removed;
- whether the runtime directory was removed;
- whether each resource identity remained unchanged;
- whether cleanup reached a fully confirmed terminal state.

Required ordering after preflight:

- remove the exact stale socket if present;
- confirm the descriptor is still unchanged;
- remove the exact descriptor;
- confirm the runtime directory identity is unchanged and empty;
- remove the exact runtime directory.

If any destructive step fails after an earlier resource was removed:

- throw LocalControlEndpointSetupError;
- set cleanupUncertain to true;
- include a stable non-secret diagnostic;
- do not create a replacement endpoint;
- ensure startup retains the current session lease.

If no destructive step occurred, an ordinary safe rejection may remain cleanupUncertain false.

Do not pretend to roll back a deleted Unix socket or descriptor.

Do not release ownership after partial stale cleanup uncertainty.

## Startup lease-retention integration

Add lifecycle-level tests that exercise endpoint cleanup failures through the actual internal attach startup path.

Do not test only createLocalControlEndpoint in isolation.

Prove that:

- stale preflight rejection before destructive cleanup does not spawn a child;
- stale preflight rejection does not enter terminal raw mode;
- partial stale cleanup failure does not spawn a child;
- partial stale cleanup failure does not enter terminal raw mode;
- partial stale cleanup failure is reported as local_control_endpoint_cleanup_uncertain;
- partial stale cleanup failure marks ownershipCleanupFailed;
- the acquired session lease is retained;
- a safe ordinary endpoint setup rejection releases the lease only after confirmed cleanup;
- live and uncertain prior owners remain untouched.

Reuse the existing lease and startup test fixtures.

Do not create a second startup harness.

## Descriptor and endpoint transaction preservation

Preserve all completed descriptor protections:

- owner-only descriptor;
- owner-only socket;
- independent control secret;
- process-start identity validation;
- atomic no-replace descriptor installation;
- temporary-file identity checks;
- full-write loop;
- file sync;
- handle close checking;
- directory sync;
- rollback identity validation;
- fail-closed temporary cleanup;
- no removal of a changed descriptor.

Do not weaken descriptor transaction tests.

Do not expose the control secret in diagnostics or tests outside validated fixture access.

## Deadline and uncertainty preservation

Preserve the corrected deadline model.

The public client must continue to be able to receive an actual server execution_uncertain response.

Do not shorten the client budget below the complete server budget.

Preserve:

- read-only execution timeout with mutation not_started;
- run-mutating execution timeout with mutation uncertain;
- exit timeout with mutation not_started;
- endpoint-unavailable before delivery;
- response-delivery-failed after delivery;
- no automatic retry;
- no hidden resend;
- no mutation-gate release on client timeout;
- accepted work continues after timeout or disconnect.

Do not introduce a generic timeout framework.

## Request capacity preservation

Keep request identity storage bounded.

Preserve the existing fixed session capacity unless repository inspection identifies an already established constant that should be reused.

Requirements:

- the final supported request is accepted;
- the next request is rejected without handler invocation;
- capacity rejection is endpoint_unavailable;
- capacity rejection is mutation not_started;
- capacity rejection includes the known operation;
- duplicate accepted request identities remain rejected;
- the set remains bounded;
- no durable request registry is introduced;
- no silent identity eviction is introduced.

Document the supported capacity accurately.

## UTF-8 and protocol preservation

Preserve:

- closed request and response schemas;
- one request per connection;
- one response attempt per accepted request;
- bounded request size;
- bounded response size;
- bounded argument count;
- exact Supervisor argument array;
- valid UTF-8 decoding;
- complete code-point truncation;
- rejection of trailing frames;
- rejection of malformed or oversized frames;
- owner-local authentication;
- no secret output.

Do not change protocol schema identities unless a real compatibility defect requires it.

No new protocol version is required for this repair.

## Terminal isolation preservation

Do not regress terminal ownership.

The local-control implementation must never:

- write Supervisor command text into the PTY;
- call terminal AgentSession input from local control;
- call terminal writeUserLine for control delivery;
- simulate keyboard input;
- parse terminal screen content;
- inspect terminal output for workflow state;
- add hidden shortcuts;
- add overlays;
- create a delivery record for rejected terminal delivery.

Terminal task and repair delivery must remain:

- handoff_required;
- mutation not_started;
- no PTY write;
- no automatic handoff.

Outer-terminal raw input must remain the only production keyboard-byte source.

## Pipe compatibility preservation

Preserve:

- pipe as the default attach transport;
- ordinary line forwarding;
- slash-command interception;
- task and repair delivery;
- delivery records;
- repair result intake;
- child-input quarantine;
- exact child argv;
- stdout and stderr framing;
- publication and recovery;
- exit propagation;
- shared serialization between pipe and socket requests.

Do not create separate pipe and socket command implementations.

## Documentation correction

Update the active current-capability documentation so it matches the implemented system.

At minimum update the current v2 capability document that still describes independent local Supervisor control as planned.

It must accurately state that the following are implemented:

- owner-local independent Supervisor control;
- stable local control command;
- Linux Unix-socket endpoint;
- validated descriptor and process-start identity;
- pipe and native terminal compatibility;
- terminal byte isolation;
- explicit command and mutation outcomes;
- installed-package acceptance.

It must continue to state that the following remain planned or unsupported:

- explicit operator task handoff;
- explicit operator repair handoff;
- automatic native terminal injection;
- screen parsing;
- structured Codex protocol integration;
- remote control;
- unsupported platforms;
- detached descendant containment;
- registry distribution;
- public package SDK.

Do not rewrite historical planning documents unrelated to current capability status.

Keep README, runbook, system map, structure documentation, and current capability documentation mutually consistent.

## Required focused tests

Add or update focused tests proving all of the following.

### Proof preview

- evaluated maps to completed and not_started;
- blocked maps to blocked and not_started;
- failed maps to execution_failed and not_started;
- stale maps to the selected non-success status and not_started;
- quarantine remains a session projection fact, not a durable mutation;
- preview never reports mutation completed.

### Repair-control driver

- paused maps to blocked;
- terminal maps to blocked;
- failed maps to execution_failed;
- unknown maps to execution_uncertain;
- limit reached maps to blocked;
- limit reached after committed work maps to blocked and completed;
- limit reached without committed work maps to blocked and not_started;
- settlement uncertainty remains uncertain;
- unknown delivery remains may_have_occurred or uncertain according to existing facts.

### Known operation

- duplicate request includes the known operation;
- capacity exhaustion includes the known operation;
- endpoint closing after parse includes the known operation;
- execution timeout includes the known operation;
- rejected duplicate and capacity requests do not call the handler.

### Connection lifecycle

- ordinary client disconnect does not poison endpoint cleanup;
- client reset does not poison endpoint cleanup after socket settlement;
- broken response pipe does not poison endpoint cleanup after socket settlement;
- accepted handler completes after disconnect;
- accepted mutation remains serialized;
- confirmed endpoint close succeeds after ordinary connection failures;
- genuinely unsettled socket cleanup fails closed;
- server runtime error still fails cleanup closed.

### Stale cleanup

- unknown runtime entry is detected before socket deletion;
- unknown runtime entry is detected before descriptor deletion;
- changed runtime identity is detected before deletion;
- changed descriptor identity is detected before deletion;
- normal stale socket, descriptor, and empty runtime directory are removed;
- socket already absent can still be cleaned safely;
- live owner is never removed;
- foreign owner is never removed;
- uncertain process inspection is never removed;
- partial stale cleanup failure becomes cleanupUncertain true.

### Startup and lease

- stale preflight rejection prevents child spawn;
- stale preflight rejection prevents terminal activation;
- partial stale cleanup uncertainty prevents child spawn;
- partial stale cleanup uncertainty prevents terminal activation;
- cleanup uncertainty retains the lease;
- ownershipCleanupFailed is recorded;
- confirmed safe setup failure releases the lease;
- endpoint cleanup failure remains Supervisor-owned and non-proof.

### Documentation

- current capability documentation no longer describes independent local control as planned;
- operator handoff remains planned;
- structured Agent integration remains later or optional;
- proof authority wording remains intact.

## Installed-package acceptance

Reuse the existing package acceptance and installed dogfood harnesses.

Do not create another installation harness.

Preserve installed validation for:

- package archive integrity;
- closed package exports;
- isolated offline installation;
- installed root help;
- installed pipe attach;
- installed terminal attach;
- installed local status;
- blocked local command with mutation not_started;
- actual execution_uncertain response;
- terminal handoff_required;
- installed exit control;
- endpoint cleanup;
- process cleanup;
- terminal restoration;
- lease release;
- clean repository state.

Add installed coverage for proof-preview or repair-control mapping only when it can be done deterministically without bloating the harness. Focused source tests are sufficient for branches that require extensive canonical fixtures.

Do not require network access, external credentials, or an online Agent service.

## Structure and implementation discipline

Keep the current ownership layout.

Expected implementation locations are limited primarily to:

- src/adapters/cli-supervisor/command-handler.ts;
- src/adapters/cli-supervisor/local-control/server.ts;
- src/adapters/cli-supervisor/local-control/endpoint.ts;
- existing internal attach lifecycle integration only when required;
- corresponding focused tests;
- current capability documentation.

A new production file is allowed only when it owns one stable responsibility that cannot fit coherently in the existing files.

Do not:

- create a new top-level subsystem;
- create a second result model;
- create another local-control directory;
- create another socket server;
- create another endpoint descriptor;
- duplicate operation parsing;
- duplicate command actions;
- duplicate mutation serialization;
- duplicate lease logic;
- duplicate process inspection;
- duplicate shutdown control;
- create a generic error framework;
- create a generic cleanup transaction framework;
- add placeholder files;
- move unrelated code;
- rename unrelated symbols;
- let tests define production architecture.

Keep files focused and responsibility-based.

Update STRUCTURE.md only if real production ownership changes.

## Naming and content restriction

Except for this requirement statement, unchanged historical or compatibility material, and formal GOAL headings, newly created filenames and newly written or substantially rewritten source, test, fixture, documentation, comments, diagnostics, durable records, and public output must not contain the words route、参考、学习、其他仓库名、mvp, temporary version numbers, or temporary phase, stage, milestone, and iteration labels.

Do not place the formal planning version in implementation filenames, directory names, symbols, test names, comments, diagnostics, endpoint records, package output, or public command output.

Use stable product-domain names that describe actual responsibility.

## Explicit exclusions

Do not implement:

- operator task handoff;
- operator repair handoff;
- handoff records;
- handoff confirmation;
- terminal input injection;
- keyboard automation;
- terminal screen parsing;
- terminal overlays;
- structured Agent protocols;
- Codex App Server integration;
- ACP integration;
- Agent-brand detection;
- TCP control;
- remote control;
- multi-host control;
- a permanent daemon;
- a public control SDK;
- a new database;
- cgroup containment;
- subreaper ownership;
- detached descendant containment;
- macOS support;
- Windows support;
- registry publication;
- new proof semantics;
- new admission semantics;
- new publication semantics;
- new verdict semantics;
- new ledger semantics;
- new enforcement semantics.

## Validation

Run focused validation during implementation, then run the complete applicable local validation after final changes.

At minimum run the repository commands for:

- type checking;
- the full automated test suite;
- both required benchmarks;
- production build;
- package archive verification;
- package import verification;
- isolated installed-package acceptance;
- installed workflow dogfood;
- repository structure guards;
- documentation guards;
- naming and content guards;
- git diff whitespace validation.

All required local commands must pass without test failures or implementation errors.

Do not weaken, skip, delete, quarantine, or reduce existing checks merely to obtain a passing result.

Do not make remote CI inspection a completion condition.

Do not repeatedly poll GitHub.

Remote connectivity failure must be reported separately from implementation status.

Inspect the final diff for:

- preview failures still reported as succeeded;
- repair-control limit reached reported as completed;
- known operation lost after request parsing;
- client disconnect poisoning endpoint cleanup;
- connection reset causing lease retention;
- swallowed endpoint errors;
- stale resources deleted before complete preflight;
- partial stale cleanup reported as an ordinary error;
- uncertain cleanup releasing the lease;
- PTY input regression;
- duplicated command handling;
- duplicated endpoint logic;
- unbounded request identities;
- secret exposure;
- package drift;
- stale capability documentation;
- proof-authority violations;
- temporary scaffolding;
- generated residue.

## Completion and commit

Completion requires all corrective work in this GOAL to be delivered together.

Do not declare completion after fixing only proof preview, only connection errors, only stale cleanup, or only documentation.

After all required local validation passes:

- review the complete diff;
- confirm GOAL.md was not edited after the operator wrote it;
- verify the working-tree GOAL.md bytes;
- stage GOAL.md with every implementation, test, and documentation change;
- verify the staged GOAL.md bytes exactly match the working-tree file;
- create one clear git commit containing GOAL.md and the complete repair;
- do not omit GOAL.md from the commit;
- a push may be attempted;
- remote connectivity is not required for local completion;
- remote CI is not a local completion condition.

The final report must include:

- the actual commit identifier;
- confirmation that GOAL.md is present in the commit;
- proof-preview outcome mapping;
- repair-control limit result mapping;
- known-operation response behavior;
- connection versus endpoint error ownership;
- client disconnect and response write behavior;
- stale cleanup preflight and transaction behavior;
- startup lease-retention behavior;
- capability documentation correction;
- important file locations;
- focused tests added or changed;
- every complete local validation command and result;
- push result separately from implementation status;
- remaining concrete limitations.

After this GOAL is complete, the independent owner-local Supervisor control objective may be considered complete and the project may proceed to explicit operator handoff and native Agent workflow integration.
