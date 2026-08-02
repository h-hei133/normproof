# NormProof v2.21.1 — Local Control Result and Cleanup Completion

## Objective

Complete the corrective work required for the owner-local Supervisor control capability before closing the current medium-version objective.

The existing implementation already provides:

- an owner-local Linux Unix domain socket;
- a validated endpoint descriptor;
- an independent control secret;
- Supervisor process-start identity validation;
- a stable local control client;
- a bounded one-request protocol;
- shared pipe and local command execution;
- terminal byte isolation;
- startup and shutdown integration;
- package and installed workflow acceptance.

This work must preserve that architecture and correct the remaining result-projection, deadline, cleanup, runtime-directory, error-lifecycle, bounded-capacity, and public-command issues.

This is a completion repair only.

Do not implement operator handoff, structured Agent integration, remote control, another endpoint, another command executor, or another lifecycle system.

GOAL.md is immutable operator input during development. Do not edit, regenerate, normalize, shorten, or rewrite it.

The final git commit must include this exact GOAL.md together with the implementation, tests, and documentation. Do not leave GOAL.md unstaged. Before committing, verify that the committed GOAL.md bytes exactly match the operator-provided working-tree file.

## Authority invariant

Preserve the project authority boundary:

- the Agent executes work but cannot prove completion;
- the Supervisor observes, records, coordinates, and requests lifecycle actions but cannot decide proof truth;
- only the Proof Kernel determines obligation closure, verdicts, ledger truth, and final proof;
- local control requests, responses, endpoint state, command outcomes, process state, operator actions, cleanup observations, and timeout observations are not proof truth;
- result-projection repairs must not grant proof, admission, publication, ledger, verdict, or enforcement authority;
- cleanup uncertainty must remain attributable and fail closed;
- a client response must never imply a durable mutation that the owning operation did not report;
- a missing client response must never imply rollback;
- a successful socket write must not be treated as proof that an operation was correct;
- no repair in this work may add an alternate proof or publication path.

## Required investigation

Before changing code, inspect the current implementations and their consumers, including:

- shared Supervisor command execution;
- command parsing and operation classification;
- control action execution;
- command result handling;
- mutation finalization;
- publication and recovery result handling;
- repair-control result handling;
- local control request and response schemas;
- server execution, read, and write deadlines;
- client connection and response deadlines;
- endpoint descriptor creation and cleanup;
- stale endpoint handling;
- runtime directory selection;
- session lease release and retention;
- startup and shutdown integration;
- terminal input ownership;
- stable command help and exit behavior;
- focused tests;
- package acceptance;
- installed workflow dogfood;
- active product and runbook documentation.

Use the existing implementation as the foundation.

Do not recreate the Unix socket, endpoint descriptor, command parser, command executor, control actions, mutation finalizer, session lease, process inspection, shutdown controller, package harness, or installed workflow harness.

## Explicit command outcome

Make the layer that owns command-result semantics return an explicit command outcome.

Do not continue inferring public local-control status from a small set of fields inside ControlActionResult.

The shared command result must explicitly describe at least:

- the parsed operation;
- the operation access class;
- whether execution began;
- the operation outcome;
- the durable mutation outcome;
- the resulting Supervisor session;
- public messages;
- whether session shutdown was requested.

Use a small closed internal model based on existing domain facts.

The operation outcome must distinguish at least:

- succeeded;
- blocked;
- failed;
- uncertain.

The durable mutation outcome must distinguish at least:

- not_started;
- completed;
- may_have_occurred;
- uncertain.

A successful command invocation and a completed durable mutation are different facts.

The command handler and mutation finalizer already know the authoritative operational result. Extend their existing return values or introduce one narrow shared result type beside them.

Do not add a second result interpreter in the local-control directory.

Do not parse rendered messages to determine status.

Do not infer mutation from the operation name alone.

## Accurate result mapping

Provide deterministic mappings for every currently supported Supervisor operation.

At minimum, correctly handle:

- status;
- preview;
- publish;
- recover publication;
- checkpoint;
- verification;
- gate;
- repair packet creation;
- task and repair delivery;
- repair-result intake;
- completion-claim intake;
- repair reconciliation;
- final observation;
- admission;
- manual repair controls;
- controlled repair execution;
- bounded repair-control driving;
- exit.

Required semantics include:

- a read-only operation never reports a durable mutation;
- a missing configuration does not report completed mutation;
- a missing action result does not report completed mutation;
- a blocked operation reports blocked and not_started unless an existing operation result explicitly proves a possible or completed mutation;
- a failed operation before durable write reports failed and not_started;
- a failed operation after a confirmed durable write reports failed and completed;
- an unknown write result reports uncertain and may_have_occurred or uncertain according to the existing operation fact;
- a reused durable record reports the operation result accurately without claiming a new write;
- an already-satisfied action does not automatically imply a new durable mutation;
- publication retains its existing detailed operationOutcome and durableMutationPerformed semantics;
- task and repair send retain their existing delivery uncertainty semantics;
- terminal task and repair delivery remain handoff_required with not_started;
- exit requests session shutdown but do not claim a durable run mutation.

The public local-control response must project only the explicit result produced by the shared command execution boundary.

Pipe rendering must continue to use the same underlying result and preserve existing human behavior.

## Mutation finalization result

Extend the existing run-mutation finalization boundary so its caller can distinguish:

- operation succeeded and durable projection was valid;
- operation was blocked;
- operation failed;
- operation result was unknown;
- local session projection changed;
- durable mutation was confirmed;
- durable mutation may have occurred;
- no durable mutation began;
- durable validation failed after an operation.

Do not add another durable-state refresh.

Do not run the operation twice.

Do not inspect the filesystem a second time merely to classify the result.

Reuse the operation outcome already supplied to the finalizer and the result of its existing canonical refresh.

Keep proof authority unchanged.

## Execution and response deadlines

Correct the client and server deadline relationship.

The public client must have enough time to receive the server's own bounded execution-uncertainty response.

Do not use equal overall client and server execution deadlines when client work begins earlier.

Use a small coherent deadline model that accounts for:

- connection establishment;
- request delivery;
- server request reading;
- server execution;
- server response writing;
- client response reading;
- bounded scheduling allowance.

Keep the constants near the existing local-control implementation.

Do not create a generic timeout framework.

The public client must be able to observe a server response with:

- status execution_uncertain;
- the known operation;
- an accurate durable mutation outcome.

A client-side response timeout must remain response_delivery_failed.

Differentiate these facts:

- the endpoint was never reached;
- the request was rejected before acceptance;
- the operation was accepted but exceeded its execution deadline;
- the operation completed but its response could not be confirmed;
- the response frame was invalid;
- the response frame was too large.

## Timeout mutation accuracy

Server and client uncertainty responses must use the operation access class.

For read-only operations:

- execution timeout reports execution_uncertain;
- mutation reports not_started;
- response delivery failure reports not_started;
- the message must not imply a possible durable mutation.

For run-mutating operations:

- accepted execution timeout reports execution_uncertain;
- mutation reports uncertain unless the shared command result has already established a more precise fact;
- response delivery failure after request acceptance reports uncertain unless a more precise result was received.

For session-exit operations:

- durable mutation reports not_started;
- a response delivery failure may state that session shutdown could have been requested;
- it must not claim a durable run mutation;
- it must not resend automatically.

Populate the operation field whenever the request was parsed and the operation is known.

Do not return operation null merely because the execution deadline expired.

## Accepted operation ownership

Preserve the existing behavior that an accepted operation continues under Supervisor ownership after client disconnect or response timeout.

Requirements:

- client disconnect must not cancel the operation;
- client timeout must not release the mutation gate;
- server write failure must not roll back the operation;
- accepted work must remain part of local-control server pending settlement;
- shutdown must wait within the existing bound;
- settlement uncertainty must retain ownership;
- no automatic retry of a run-mutating command;
- no hidden resend;
- no new durable operation registry.

Ensure after-response shutdown handling remains ordered correctly.

An exit request must receive its response attempt before the existing shutdown path stops the endpoint.

## Response delivery handling

Use the existing response_delivery_failed status accurately.

The server cannot guarantee that a failed response write reached the client.

The client must classify:

- connection failure before request delivery as endpoint_unavailable;
- invalid or unsafe endpoint identity as endpoint_stale;
- failure after connection and request delivery as response_delivery_failed;
- malformed or oversized returned data as response_delivery_failed;
- an actual server execution_uncertain frame as execution_uncertain.

Do not convert all response failures into mutation uncertain.

Use the known operation class to set mutation accurately.

Do not expose endpoint secrets, lease tokens, stack traces, handles, or internal result objects.

## Safe bounded message projection

Correct bounded response-message handling so UTF-8 text is never cut in the middle of a code point.

The result must:

- remain valid UTF-8;
- stay within the existing fixed byte limit;
- preserve complete characters;
- behave deterministically;
- avoid unbounded copying;
- avoid locale-dependent behavior.

Place the helper beside the existing protocol or result-projection responsibility.

Do not create a general-purpose text utility module.

Add tests with multi-byte Unicode at the exact boundary.

## Descriptor creation transaction

Make endpoint descriptor creation and rollback strictly fail closed.

The existing no-replace descriptor design must remain.

The descriptor write transaction must explicitly track:

- temporary file creation;
- temporary file writes;
- file sync;
- temporary handle closure;
- final no-replace installation;
- directory durability where required by the current filesystem contract;
- temporary file removal;
- rollback of only resources created by the current attempt.

Do not silently ignore:

- temporary handle close failure;
- temporary file unlink failure;
- final descriptor rollback failure;
- directory cleanup failure;
- uncertain descriptor identity.

If the final descriptor was installed but temporary cleanup is uncertain:

- endpoint creation must not report success;
- clean up the current endpoint only when identity is confirmed;
- report cleanup uncertainty;
- retain the lease;
- do not spawn the Agent;
- do not enter terminal raw mode.

Do not replace an existing descriptor.

Do not delete a descriptor whose endpoint identity changed during cleanup.

Do not expose the control secret in error output.

## Endpoint startup rollback

Audit every endpoint startup failure after socket creation.

A failed setup must account for:

- listening server;
- active accepted sockets;
- socket file;
- descriptor file;
- temporary descriptor file;
- endpoint runtime directory;
- server error listeners;
- socket error listeners;
- pending timers.

Endpoint setup may return an ordinary failure only when all resources created by that attempt are confirmed absent.

Otherwise return a cleanup-uncertain failure and retain ownership.

Do not treat a missing cleanup error report as proof of successful cleanup.

## Stale endpoint runtime cleanup

Complete stale endpoint cleanup.

After positively proving the previous Supervisor process identity is stale, the implementation may remove only the resources bound by the validated stale descriptor.

Required ordering:

- validate the descriptor and endpoint identity;
- validate the stale socket path;
- confirm the old owner is absent or has a different process-start identity;
- remove the exact stale socket if safe;
- re-read and confirm the descriptor identity;
- remove the exact stale descriptor;
- verify the endpoint runtime directory is the exact validated socket parent;
- verify it is owner-only;
- verify it is empty;
- remove it.

Do not remove:

- a live endpoint;
- an uncertain endpoint;
- a foreign endpoint;
- a directory containing unknown files;
- a directory whose identity or permissions changed;
- a directory outside the validated local runtime boundary.

Any uncertainty must fail closed.

Add tests proving stale cleanup leaves no empty runtime directory.

## Secure shared temporary fallback

Strengthen the fallback used when an owner-specific runtime directory is unavailable.

When using a shared temporary parent, validate the security properties needed for safe per-user child creation.

At minimum require:

- an absolute physical directory;
- no symbolic-link components;
- an expected safe owner;
- no unsafe replacement capability by other users;
- sticky-bit protection when the parent is shared and writable;
- a newly created owner-only endpoint directory;
- validation after creation.

Reject an unsafe shared temporary parent.

Do not trust an arbitrary environment-provided temporary directory merely because it is writable.

Do not require elevated privileges.

Do not weaken support for a valid standard Linux temporary directory.

## Server and socket error lifecycle

Install lifecycle-long error ownership for the listening server.

Do not remove the only server error listener immediately after listen succeeds.

A runtime server error must:

- stop admission of new requests;
- become part of endpoint cleanup status;
- avoid an unhandled EventEmitter error;
- cause lease retention when cleanup cannot be confirmed;
- preserve accepted operation settlement.

Every accepted socket must have an error owner from the time it is accepted until its lifecycle is settled.

The non-accepting connection path must not call socket.end without an error owner.

Remove listeners only when their owned resource is confirmed settled.

Do not hide runtime endpoint failure as clean shutdown.

## Request identity capacity

Keep request identity tracking bounded.

Do not replace the current bounded set with an unbounded collection.

Choose the smallest truthful behavior compatible with the existing protocol.

It is acceptable to retain the lifetime capacity limit, but when exhausted:

- return a stable endpoint_unavailable response;
- mutation must be not_started;
- the message must explicitly state that the local control request capacity is exhausted;
- do not classify it as malformed input;
- do not invoke the command handler;
- do not alter session state;
- document the exact supported bound;
- test the boundary and the first rejected request.

Do not silently evict request identities if doing so would allow an old accepted request identity to be replayed as new.

Do not introduce a durable request registry.

## Stable command help and parsing

Make the public control command discoverable from root help.

Root help must include:

- np control help;
- an explicit manifest control example;
- the exact default-manifest control form.

Invalid root-command diagnostics must list control as a supported command.

Preserve:

- existing attach parsing;
- exact arguments after the separator;
- control command validation before connection;
- JSON output isolation;
- stable exit status mapping;
- package version behavior.

Do not add aliases.

## Terminal isolation preservation

Do not regress terminal ownership.

The local control server and client must never:

- call the terminal AgentSession input primitive;
- call AttachedSupervisor.writeUserLine;
- inject slash-command text;
- simulate keyboard input;
- parse terminal output;
- inspect terminal screen content;
- create keyboard shortcuts;
- create an overlay;
- create a delivery record for rejected terminal delivery.

Terminal send task and send repair must remain:

- status handoff_required;
- mutation not_started;
- no PTY write;
- no delivery mutation;
- no automatic handoff.

Outer-terminal raw byte forwarding must remain the only production terminal input source.

## Pipe compatibility preservation

Do not regress pipe behavior.

Preserve:

- pipe as the default transport;
- ordinary line forwarding;
- slash-command interception;
- task and repair child delivery;
- delivery record behavior;
- child-input quarantine;
- exact child argv;
- stdout and stderr behavior;
- publication and recovery;
- exit propagation;
- shared serialization between pipe and local requests.

Do not create separate pipe and socket command handlers.

## Endpoint and lease preservation

Preserve the current endpoint startup position:

- after manifest and workspace validation;
- after lease acquisition;
- after durable restoration;
- after publication projection;
- after session identity establishment;
- before child-possible marking;
- before child spawn;
- before terminal raw mode.

Endpoint setup failure must not spawn a child.

Endpoint cleanup failure must prevent clean lease release.

A stale or uncertain endpoint must not be removed speculatively.

The endpoint descriptor remains non-proof operational state.

The session lease remains the authoritative session ownership record.

The control secret remains independent from the lease token.

## Required focused tests

Add or update focused tests proving all of the following.

### Explicit result projection

- status reports completed and not_started;
- preview reports the correct read-only mutation outcome;
- verification-not-configured does not report completed mutation;
- checkpoint-not-configured does not report completed mutation;
- missing action result does not report completed mutation;
- blocked repair-control reports blocked and not_started;
- approval-required reports blocked and not_started;
- a confirmed durable mutation reports completed;
- a reused result does not claim a new write unless the existing operation contract says otherwise;
- a failed pre-write operation reports failed and not_started;
- a failed post-write operation reports failed and completed or may_have_occurred as appropriate;
- an unknown write reports execution_uncertain with accurate mutation;
- publication mappings remain unchanged;
- terminal handoff-required remains unchanged;
- exit reports no durable mutation.

### Deadline behavior

- the public client receives an actual execution_uncertain server response;
- the server response contains the known operation;
- read-only execution timeout reports not_started;
- run-mutating execution timeout reports uncertain;
- exit timeout reports not_started with accurate shutdown uncertainty text;
- client connection failure remains endpoint_unavailable;
- response timeout after connection is response_delivery_failed;
- an invalid returned frame is response_delivery_failed;
- an oversized returned frame is response_delivery_failed;
- accepted work continues after client timeout;
- accepted work continues after disconnect;
- no mutation gate is released early.

### Descriptor transaction

- temporary file write failure cleans confirmed resources;
- temporary file close failure is not ignored;
- temporary file unlink failure makes cleanup uncertain;
- final descriptor no-replace failure preserves the existing descriptor;
- rollback never deletes a changed descriptor;
- descriptor installation followed by temporary cleanup failure prevents child spawn;
- uncertain startup cleanup retains the lease;
- successful creation leaves no temporary descriptor file.

### Stale runtime cleanup

- stale socket is removed only after owner absence is proved;
- stale descriptor identity is rechecked;
- stale empty runtime directory is removed;
- non-empty stale runtime directory is retained and rejected;
- changed directory identity is rejected;
- live owner state is never removed;
- uncertain process inspection is never removed;
- foreign identity is never removed.

### Shared temporary safety

- valid standard shared temporary parent is accepted;
- shared writable parent without sticky protection is rejected;
- symbolic-link parent is rejected;
- unsafe owner or permissions are rejected;
- created endpoint directory is owner-only;
- post-creation validation is enforced.

### Server and socket errors

- a runtime server error does not become unhandled;
- runtime server error stops new request admission;
- runtime server error makes cleanup fail closed;
- lease release is prevented when cleanup is uncertain;
- a socket error during the non-accepting path is owned;
- listeners and timers are removed after confirmed settlement.

### Request identity capacity

- the final supported request identity is accepted;
- the next request returns endpoint_unavailable;
- capacity exhaustion reports not_started;
- the command handler is not called;
- duplicate accepted request identity remains rejected;
- capacity storage remains bounded.

### Message and help

- multi-byte Unicode is truncated only at a valid code-point boundary;
- response remains within the byte limit;
- root help shows control;
- invalid root command diagnostics mention control;
- attach help and parsing remain unchanged.

## Installed-package acceptance

Extend the existing package and installed workflow harness rather than creating a second harness.

Installed acceptance must continue to prove:

- archive integrity;
- local-control runtime files are included;
- package exports remain closed;
- isolated offline installation;
- installed pipe attach and control status;
- installed pipe delivery;
- installed terminal attach and control status;
- terminal handoff-required with no PTY bytes;
- installed exit control;
- endpoint, socket, process, terminal, and lease cleanup;
- stale and malformed endpoint rejection;
- clean repository state after dogfood.

Add installed coverage for the corrected public result contract where practical, including at least:

- one blocked or not-configured run-mutating command that reports not_started;
- one actual server execution_uncertain response observable by the installed client;
- root help containing the control command.

Do not require internet access, external credentials, or an online Agent service.

## Documentation

Update only active documentation affected by these corrections.

Document:

- command status and durable mutation are separate;
- blocked and failed commands do not automatically imply mutation;
- execution_uncertain versus response_delivery_failed;
- read-only uncertainty never implies durable mutation;
- exit may have requested shutdown without durable run mutation;
- exact request identity capacity;
- stale endpoint runtime directory cleanup;
- secure shared temporary fallback;
- runtime endpoint errors retain ownership;
- cleanup uncertainty prevents lease release;
- root control help;
- terminal isolation remains unchanged;
- operator handoff remains unavailable;
- local-control facts remain non-proof.

Do not describe future handoff or structured Agent integration as implemented.

## Structure and implementation discipline

Keep the current production ownership layout.

Prefer focused changes to:

- control-execution.ts;
- command-handler.ts;
- mutation-finalizer.ts;
- local-control protocol, server, client, and endpoint files;
- stable command parsing and help;
- existing lifecycle integration;
- existing focused tests;
- existing package and dogfood harnesses.

A new file is allowed only when it owns one stable responsibility that cannot fit cleanly in an existing file.

Do not:

- create a second command result model beside an existing new one;
- create a generic result framework;
- create a generic timeout framework;
- create a second endpoint;
- create another socket server;
- create a second mutation queue;
- duplicate command parsing;
- duplicate control action execution;
- duplicate lease logic;
- duplicate Linux process parsing;
- create a new durable store;
- add temporary adapters;
- preserve obsolete aliases without a real compatibility need;
- move unrelated code;
- rename unrelated symbols;
- let tests define production architecture.

Keep STRUCTURE.md synchronized only if real production ownership changes.

## Naming and content restriction

Except for this requirement statement, unchanged historical or compatibility material, and formal GOAL headings, newly created filenames and newly written or substantially rewritten source, test, fixture, documentation, comments, diagnostics, durable records, and public output must not contain the words route、参考、学习、其他仓库名、mvp, temporary version numbers, or temporary phase, stage, milestone, and iteration labels.

Do not place the formal planning version in implementation filenames, directory names, symbols, test names, comments, diagnostics, endpoint records, package output, or public command output.

Use stable product-domain names describing actual responsibility.

## Explicit exclusions

Do not implement:

- operator task handoff;
- operator repair handoff;
- handoff records;
- handoff confirmation;
- terminal keyboard automation;
- terminal command injection;
- terminal screen parsing;
- terminal overlays;
- structured Agent protocols;
- Agent-brand detection;
- Codex App Server integration;
- ACP integration;
- TCP or remote control;
- multi-host control;
- a permanent daemon;
- a public control SDK;
- cgroup containment;
- subreaper ownership;
- detached descendant containment;
- macOS or Windows support;
- a new database;
- registry distribution;
- new proof, admission, publication, ledger, verdict, or enforcement semantics.

## Validation

Run focused validation while implementing, then run the complete applicable local validation after the final changes.

At minimum run the repository commands for:

- type checking;
- the full automated test suite;
- required benchmarks;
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

- result inference remaining in local-control projection;
- false completed mutation claims;
- read-only mutation uncertainty;
- unusable execution-uncertainty timing;
- swallowed cleanup errors;
- temporary descriptor residue;
- unsafe stale cleanup;
- unsafe shared temporary directories;
- unhandled server or socket errors;
- unbounded request identities;
- invalid UTF-8 truncation;
- PTY input regression;
- duplicated command execution;
- lease-release regression;
- package drift;
- public secret exposure;
- proof-authority violations;
- temporary scaffolding;
- generated artifacts.

## Completion and commit

Completion requires all corrective work in this GOAL to be delivered together.

Do not declare completion after fixing only result projection, only deadlines, or only cleanup.

After all required local validation passes:

- review the complete diff;
- confirm GOAL.md was not edited after the operator wrote it;
- verify the working-tree GOAL.md bytes match the intended operator input;
- stage GOAL.md with every implementation, test, and documentation change;
- verify the staged GOAL.md bytes exactly match the working-tree GOAL.md;
- create one clear git commit containing GOAL.md and the completed repair;
- do not omit GOAL.md from the commit;
- a push may be attempted, but remote connectivity is not required for local completion;
- do not inspect or wait for remote CI as a completion requirement.

The final report must include:

- the actual committed identifier;
- confirmation that GOAL.md is in the commit;
- explicit command-result model changes;
- corrected operation and mutation mappings;
- corrected client and server deadline behavior;
- descriptor transaction and rollback behavior;
- stale runtime cleanup;
- shared temporary directory security;
- server and socket error ownership;
- request identity capacity behavior;
- UTF-8 boundary handling;
- root help correction;
- important file locations;
- focused tests added or changed;
- every complete local validation command and result;
- push result separately from implementation status;
- remaining concrete limitations.

After this GOAL is complete, the owner-local Supervisor control medium-version capability may be considered complete and the project may proceed to explicit operator handoff and native Agent workflow integration.
