# NormProof v2.21 — Independent Local Supervisor Control

## Objective

Implement one complete owner-local Supervisor control capability for active pipe and native terminal sessions.

The completed result must allow an operator to use a second local process to send an explicit Supervisor command to an already running attached session without sharing, intercepting, or modifying the Agent terminal data stream.

The intended public form is:

    np control --manifest <path> -- /np status

A convenience manifest form may be supported only through the same exact manifest-selection rules already used by the stable attach command.

This work must deliver the complete local control capability together:

- one owner-local Unix domain socket server;
- one validated endpoint descriptor;
- one stable control client;
- shared command parsing and execution;
- serialized read and mutation handling;
- safe startup, shutdown, stale-state handling, and cleanup;
- pipe and terminal integration;
- isolated installed-package acceptance;
- documentation and repository boundary checks.

Do not split this objective into separate formal sub-releases.

GOAL.md is immutable operator input during development. Do not edit, regenerate, normalize, or rewrite it.

The final git commit must include this exact GOAL.md together with the implementation, tests, and documentation. Do not leave GOAL.md unstaged merely because it remained unchanged during development. Before committing, confirm that the committed GOAL.md bytes match the operator-provided working-tree file exactly.

## Authority invariant

Preserve the project authority boundary:

- the Agent executes work but cannot prove completion;
- the Supervisor observes, records, coordinates, and requests lifecycle actions but cannot decide proof truth;
- only the Proof Kernel determines obligation closure, verdicts, ledger truth, and final proof;
- a local control request, response, connection, endpoint descriptor, socket, operator command, Agent output, process exit, or successful mutation is not proof truth;
- local control must reuse existing ownership, mutation, admission, publication, settlement, and proof boundaries;
- uncertainty must remain attributable and fail closed;
- no local control component may write verdict, ledger, final proof, admission truth, or alternate publication authority.

Do not add a second proof path, second publication path, or control-specific proof semantics.

## Required investigation

Before changing code, inspect the existing implementation and its consumers, including:

- stable attach command parsing and manifest selection;
- internal attach startup ordering;
- session lease acquisition, binding, retention, restoration, and release;
- active run binding and workspace validation;
- AgentSession ownership and settlement;
- pipe and terminal input ownership;
- Supervisor command classification and parsing;
- control action execution;
- serialized run-mutation handling;
- control operation settlement;
- shutdown and signal ownership;
- proof publication and recovery settlement;
- stable human and JSON output;
- package archive and installed acceptance;
- current repository structure and active documentation.

Identify the smallest existing command-execution boundary that can be reused by both attached line input and independent local control.

Do not copy the command parser, command handlers, control actions, ownership checks, mutation finalizer, publication lifecycle, shutdown controller, lease implementation, process inspection, or package harness.

## Supported environment

Implement this capability for the currently supported Linux environment.

Use an owner-local Unix domain socket only.

Do not use:

- TCP;
- UDP;
- network interfaces;
- remote access;
- multi-host coordination;
- browser transport;
- an external daemon;
- a background service independent of the attached Supervisor;
- elevated privileges.

The endpoint belongs to one active Supervisor process and ends with that Supervisor session.

## Public control command

Add a stable public command with forms equivalent to:

    np control --manifest <path> -- /np status
    np control --json --manifest <path> -- /np status

The exact option ordering may follow the existing stable parser conventions.

Requirements:

- the separator before the Supervisor command is mandatory;
- exactly one Supervisor command is accepted per invocation;
- command text and arguments after the separator must be preserved exactly;
- the command must use the existing Supervisor command grammar;
- unknown options and malformed commands must fail before connection;
- manifest resolution must reuse the stable attach manifest rules;
- explicit relative paths must resolve against the invocation working directory;
- the convenience form must use only the exact existing default manifest location;
- no directory scanning or manifest guessing;
- no command-name or Agent-brand detection;
- human output must be stable and concise;
- JSON output must contain one complete bounded machine-readable response and no human text on stdout;
- transport or endpoint secrets must never appear in human or JSON output;
- process handles, lease tokens, internal authority objects, stack traces, and test seams must not be serialized.

The control client must not require access to the Agent stdin, stdout, stderr, PTY, screen, or process handle.

## Shared control execution boundary

Extract or refine the smallest coherent internal boundary that executes one parsed Supervisor command for an active session.

Both of these callers must use it:

- the existing pipe line-oriented Supervisor interface;
- the new local control server.

The shared execution boundary must own or coordinate:

- input classification;
- Supervisor operation parsing;
- command rejection;
- current session restrictions;
- child-input quarantine checks;
- ownership confirmation;
- read-only and run-mutating operation classification;
- serialized mutation entry;
- existing control action execution;
- canonical session update;
- result projection;
- shutdown intent;
- control-operation settlement.

Do not create a second command handler or duplicate switch statements for socket requests.

Keep presentation outside the shared execution boundary:

- pipe line input may continue to render existing messages to its attached output;
- the local control server must return a structured internal result to the requesting client;
- terminal Agent output must remain untouched.

A client disconnect must not cancel or roll back an already accepted durable mutation. The server must finish or fail the operation through the existing bounded operation lifecycle and record the real result.

## Terminal data ownership

Preserve the completed terminal ownership contract.

In terminal mode:

- every ordinary PTY input byte must continue to originate only from the owned outer terminal data listener;
- the local control server must never call the terminal AgentSession write primitive;
- the local control server must never call AttachedSupervisor.writeUserLine;
- the control client must never simulate keyboard input;
- slash commands must not be injected into the PTY;
- task packets and repair packets must not be injected into the PTY;
- terminal escape sequences must not be parsed as Supervisor control;
- terminal output and screen content must not be inspected;
- no hidden keyboard shortcut or overlay may be added;
- control responses must never be written into the Agent terminal stream.

When a requested operation requires child-input delivery and the active transport does not provide the required pipe child-input capability, return one stable non-mutating result indicating that explicit operator handoff is required.

Do not implement the handoff itself in this work.

Pipe mode must preserve its existing explicit task and repair delivery behavior through the same existing child-input and delivery-record boundaries.

## Local endpoint ownership

Create one local control endpoint owned by the active Supervisor session.

The endpoint must be established only after:

- manifest and workspace validation;
- run identity resolution;
- lease acquisition;
- durable session restoration;
- publication projection restoration;
- active session identity establishment.

The endpoint must be successfully established before any child process may be spawned or marked as bound.

If endpoint creation fails:

- do not spawn the Agent;
- do not enter terminal raw mode;
- clean up any endpoint resources already created;
- release the session lease only when cleanup is confirmed;
- retain ownership when endpoint cleanup is uncertain;
- return a stable Supervisor-owned failure.

Endpoint creation must not become a second session lease. The existing session lease remains the authoritative local ownership record.

## Runtime directory and socket path

Place the Unix socket in a short owner-local runtime directory suitable for Unix socket path limits.

The implementation must:

- prefer an existing secure per-user runtime directory when valid;
- use a secure per-user fallback only when necessary;
- validate every existing directory component used for the endpoint;
- reject symbolic links where ownership could be redirected;
- reject paths owned by another user;
- reject group-accessible or world-accessible endpoint directories;
- create new endpoint directories with owner-only permissions;
- use a short bounded socket filename;
- avoid embedding arbitrary workspace paths in the socket filename;
- avoid relying on the current working directory;
- avoid predictable replacement of another live endpoint.

Do not place the socket directly under an arbitrarily deep workspace or run-root path.

The socket file must be owner-accessible only.

The implementation must account for Unix socket path-length limits before listening.

## Endpoint descriptor

Store one validated endpoint descriptor under the existing run root.

Use a stable responsibility-based filename and place it beside other session-owned operational records unless repository inspection identifies a more accurate existing location.

The descriptor must be a closed validated record that binds at least:

- descriptor schema identity;
- run identity;
- Supervisor session identity;
- host identity;
- local user identity;
- Supervisor process id;
- Supervisor process-start identity sufficient to reject PID reuse;
- socket path;
- endpoint identity;
- independent control secret;
- creation time;
- proofEvidence set to false;
- proofTruth set to false.

Do not expose or reuse the session lease token as the control secret.

The control secret must be independently generated with cryptographic randomness.

The descriptor must:

- be written atomically;
- be created without replacing an unknown existing file;
- be an ordinary file;
- not be a symbolic link;
- be owner-only;
- reject unknown fields;
- reject missing or malformed identity fields;
- reject unsafe socket paths;
- remain non-proof operational state.

The descriptor must not include:

- Agent command output;
- terminal bytes;
- proof inputs;
- verdicts;
- ledger content;
- publication authority objects;
- private environment variables;
- authentication credentials unrelated to local control.

## Process identity and stale endpoint protection

Prevent PID reuse and stale endpoint confusion.

Reuse the existing Linux process metadata reader and procfs parsing foundation. Do not create another procfs scanner.

The active endpoint identity must be bound to both:

- Supervisor process id;
- a process-start identity read from supported Linux process metadata.

A client must reject the descriptor when:

- the owner process is absent;
- the process-start identity does not match;
- process identity inspection fails;
- the host identity differs;
- the local user identity differs;
- the run identity differs;
- the session identity is malformed or inconsistent;
- the endpoint identity is malformed;
- the socket path is unsafe;
- the descriptor permissions or ownership are unsafe.

Do not infer that a matching PID identifies the same Supervisor process.

Stale endpoint cleanup may occur only after the implementation has positively established that the previous owner cannot still own the endpoint.

Uncertainty must not delete another session's socket or descriptor.

## Connection authentication and request binding

Each connection must authenticate against the endpoint descriptor before executing a command.

A request must bind:

- descriptor schema identity;
- run identity;
- session identity;
- endpoint identity;
- independent control secret;
- one exact Supervisor command;
- one request identity.

The server must compare the request against its in-memory endpoint state and current session ownership.

Reject:

- wrong control secret;
- wrong endpoint identity;
- wrong run identity;
- wrong session identity;
- duplicate or malformed request identity;
- unknown fields;
- missing fields;
- unsupported message shape;
- multiple commands on one connection.

The control secret is an owner-local anti-confusion mechanism, not remote authentication. Document the supported same-user local threat boundary accurately.

Do not log, display, or persist request secrets outside the endpoint descriptor and in-memory endpoint state.

## Bounded local protocol

Use one small deterministic bounded protocol over the Unix socket.

The protocol must:

- accept exactly one request per connection;
- return exactly one final response per accepted request;
- use explicit closed schemas;
- support Unicode command text;
- use a fixed maximum request byte size;
- use a fixed maximum response byte size;
- use bounded connection, read, execution, and write deadlines;
- reject incomplete frames;
- reject trailing second requests;
- reject malformed encoding;
- reject malformed JSON or equivalent record encoding;
- reject oversized input before unbounded allocation;
- avoid indefinite buffering;
- close the connection after the response;
- remove all connection listeners and timers.

Do not create a public SDK or generic IPC framework.

Do not add streaming control sessions, subscriptions, event feeds, or persistent interactive clients.

## Request serialization

All accepted local control requests must enter the same existing Supervisor serialization rules as attached pipe commands.

Requirements:

- read-only operations must observe a coherent current session;
- run-mutating operations must use the existing mutation classification;
- only one run-mutating operation may execute at a time;
- local requests and pipe commands must not bypass each other;
- publication and recovery must retain their existing operation-settlement protection;
- control disconnect must not release the mutation gate early;
- request timeout must not falsely report that an accepted mutation did not occur;
- a timeout response must report uncertainty accurately when durable mutation may have occurred;
- shutdown must stop admission of new requests before final session settlement;
- active accepted operations must settle through existing bounded control-operation handling.

Do not add another queue, lock file, mutation marker, or durable operation registry when the current serialized operation mechanism can be extended.

## Control responses

Return one structured internal response that can be rendered by the public control client.

The response must distinguish at least:

- command completed;
- command rejected before execution;
- operation blocked by current session state;
- ownership unconfirmed;
- operator handoff required;
- endpoint unavailable;
- endpoint stale;
- request invalid;
- request too large;
- execution failed;
- execution settlement uncertain;
- response delivery failed after execution.

The response must state when durable mutation:

- did not begin;
- completed;
- may have occurred;
- remains uncertain.

Do not claim rollback merely because the client disconnected.

Human output and JSON output must project the same underlying result.

## Session shutdown integration

The local control server is owned by the attached Supervisor lifecycle.

On normal child exit, explicit exit, signal shutdown, publication settlement, startup failure, or disposal:

- stop accepting new connections;
- reject newly arriving requests deterministically;
- allow already accepted operations to settle within the existing bound;
- close active sockets;
- close the listening server;
- remove the socket file;
- remove the endpoint descriptor;
- remove listeners and timers;
- then allow lease release only when required cleanup and Agent session settlement are confirmed.

Endpoint cleanup failure must:

- mark ownership cleanup failed or retained through the existing session semantics;
- prevent clean lease release;
- produce a stable Supervisor-owned failure;
- remain idempotent on repeated cleanup requests.

A client disconnect must not shut down the Agent session.

A control request for the existing exit operation must use the existing shutdown request path. It must not directly kill the child or close the PTY.

## Attach integration

Both stable pipe attach and stable terminal attach must establish the local control endpoint.

The attach command should report enough non-secret information for an operator to know that independent local control is available, without printing the control secret or internal descriptor content.

Do not corrupt terminal applications with startup or lifecycle output.

For terminal mode, Supervisor status text must remain outside the child terminal output stream according to the existing output policy.

Control-only publication or recovery startup that intentionally suppresses child spawn must be handled consistently:

- establish an endpoint only when an active attached Supervisor session genuinely exists and can accept control;
- do not create an endpoint for an already completed one-shot failure;
- preserve the existing publication and recovery restrictions.

## Client discovery

The control client must discover the endpoint through the validated manifest and run root, not through process scanning or socket directory scanning.

The client must:

- reuse manifest and workspace containment checks;
- derive the exact run root;
- read the exact endpoint descriptor;
- validate descriptor file type, ownership, permissions, schema, and identities;
- confirm the owner process and process-start identity;
- connect only to the descriptor's validated socket path;
- send one authenticated request;
- receive one bounded response;
- remove no endpoint resource during an ordinary client invocation.

The client must not guess among multiple sockets.

## Pipe compatibility

Preserve all existing pipe behavior:

- pipe remains the default attach transport;
- ordinary user lines still reach child stdin;
- slash commands still use the existing parser;
- task and repair delivery remain explicit;
- exact child argv remains unchanged;
- stdout and stderr framing remains unchanged;
- JSON attach behavior remains unchanged;
- write quarantine remains unchanged;
- shutdown status propagation remains unchanged;
- proof publication and recovery remain unchanged.

The new control server must use the same command execution boundary as pipe commands rather than adding a competing command implementation.

## Terminal compatibility

Preserve all completed terminal behavior:

- explicit terminal selection;
- TTY and Linux process-visibility preflight;
- exact executable and argv;
- cwd and inherited environment;
- PTY stdin, stdout, and stderr;
- raw outer terminal input;
- initial dimensions;
- resize and SIGWINCH;
- output backpressure;
- process group and session settlement;
- bounded graceful and forced shutdown;
- PTY descriptor closure;
- outer terminal restoration;
- fail-closed lease retention;
- installed-package operation;
- real full-screen Agent compatibility.

The local control endpoint must not change terminal byte forwarding or screen drawing.

## Required tests

Add or strengthen focused tests proving the following.

### Endpoint filesystem safety

- secure runtime directory acceptance;
- owner-only runtime directory creation;
- rejection of symbolic-link directories;
- rejection of wrong owner;
- rejection of unsafe permissions;
- socket path-length rejection;
- no-replace descriptor creation;
- descriptor ordinary-file validation;
- descriptor owner-only permissions;
- socket owner-only permissions;
- cleanup removes socket and descriptor;
- repeated cleanup is idempotent;
- cleanup failure retains ownership.

### Endpoint identity

- run identity binding;
- session identity binding;
- host identity binding;
- user identity binding;
- process id binding;
- process-start identity binding;
- PID reuse rejection;
- endpoint identity binding;
- independent control secret binding;
- malformed and unknown descriptor fields rejected;
- lease token is absent from the descriptor;
- proofEvidence and proofTruth remain false.

### Protocol

- one valid request produces one response;
- Unicode command text is preserved;
- malformed input is rejected;
- unknown fields are rejected;
- missing fields are rejected;
- wrong secret is rejected;
- wrong run, session, or endpoint identity is rejected;
- oversized request is rejected;
- incomplete request times out;
- a second request on the same connection is rejected;
- oversized response fails safely;
- all timers and listeners are removed;
- client disconnect does not terminate the Agent.

### Shared execution

- pipe line commands and socket commands use the same parser and action executor;
- no duplicate command dispatch implementation exists;
- read-only status works through the local client;
- run-mutating commands use the existing mutation gate;
- concurrent local mutation requests serialize;
- pipe and local requests serialize together;
- publication settlement does not self-deadlock;
- operation uncertainty is represented accurately;
- client disconnect after acceptance does not cancel durable work.

### Terminal isolation

- local status control does not write PTY bytes;
- local exit control does not inject slash-command text;
- terminal writeUserLine remains a no-op;
- outer terminal raw bytes still reach the child;
- control responses appear only in the client process;
- terminal screen output is never parsed;
- child-input delivery operations return operator handoff required in terminal mode;
- no durable delivery record is written for a rejected terminal delivery request.

### Pipe behavior

- pipe status through the local client;
- pipe task delivery through the existing child-input boundary;
- pipe repair delivery through the existing child-input boundary;
- existing delivery records and quarantine behavior remain unchanged;
- exact child exit propagation remains unchanged.

### Startup and shutdown

- endpoint failure occurs before child spawn;
- endpoint failure occurs before terminal raw mode;
- startup cleanup releases the lease only after confirmed endpoint cleanup;
- shutdown stops accepting new requests;
- accepted operations settle before final cleanup;
- exit control uses existing shutdown;
- socket, descriptor, connections, process, terminal, and lease are absent after clean exit;
- endpoint cleanup uncertainty retains the lease;
- stale endpoint owned by a dead process is handled safely;
- a live or uncertain prior owner is never removed.

## Installed-package acceptance

Extend the existing package and installed workflow harness rather than creating a second harness.

The installed acceptance must prove at least:

- the package archive contains all emitted local-control runtime code;
- package exports remain closed;
- no source-tree or development-tool dependency;
- isolated offline installation;
- installed pipe attach creates a usable local endpoint;
- a second installed control process obtains status;
- installed pipe control can execute an existing child-input delivery operation;
- installed terminal attach creates a usable local endpoint;
- a second installed control process obtains status without changing PTY bytes;
- terminal child-input delivery returns operator handoff required;
- installed exit control shuts down the attached session;
- socket and descriptor cleanup completes;
- Agent process and controlled group are absent;
- terminal state is restored;
- lease is released;
- malformed and stale endpoint cases fail closed;
- package and dogfood repository state remains clean.

Do not require internet access, external credentials, or an online Agent service for automated acceptance.

Use a deterministic local PTY fixture for terminal acceptance.

## Documentation

Update only active product, architecture, structure, command, and runbook documentation affected by this capability.

Document:

- the public control command;
- owner-local Linux-only scope;
- endpoint discovery through the manifest;
- socket and descriptor ownership;
- independent control secret;
- PID reuse protection;
- one-request protocol;
- stable human and JSON results;
- terminal byte isolation;
- pipe delivery compatibility;
- operator handoff required for terminal child-input delivery;
- startup and cleanup behavior;
- stale endpoint handling;
- fail-closed uncertainty;
- control records are not proof truth;
- remote control is not implemented.

Do not describe later operator handoff or structured Agent integration as implemented.

## Structure and implementation discipline

Keep the implementation inside the existing command-line Supervisor adapter and its established lifecycle, stable command, and test areas.

Choose file locations by stable responsibility.

A focused local-control directory is acceptable only when multiple cohesive files are genuinely required, such as:

- endpoint descriptor validation;
- runtime socket ownership;
- bounded protocol;
- public client execution.

Do not place all responsibilities in one oversized file.

Do not create unnecessary wrapper layers.

Do not:

- create a new top-level subsystem;
- duplicate the command parser;
- duplicate control actions;
- duplicate mutation serialization;
- duplicate lease logic;
- duplicate procfs parsing;
- create a second shutdown controller;
- create a second session state machine;
- create a second durable operation store;
- create a generic IPC framework;
- create a plugin registry;
- add placeholder files;
- move unrelated code;
- rename unrelated symbols;
- let tests define production architecture.

Update STRUCTURE.md only to describe real production ownership.

## Naming and content restriction

Except for this requirement statement, unchanged historical or compatibility material, and formal GOAL headings, newly created filenames and newly written or substantially rewritten source, test, fixture, documentation, comments, diagnostics, durable records, and public output must not contain the words route、参考、学习、其他仓库名、mvp, temporary version numbers, or temporary phase, stage, milestone, and iteration labels.

Do not place the formal planning version in implementation filenames, directory names, symbols, test names, comments, diagnostics, endpoint records, package output, or public command output.

Use stable product-domain names describing actual responsibility.

## Explicit exclusions

Do not implement:

- TCP or remote control;
- multi-host control;
- browser access;
- a permanent daemon;
- task handoff to terminal Agents;
- repair handoff to terminal Agents;
- operator handoff records;
- operator confirmation records;
- keyboard automation;
- terminal screen parsing;
- terminal overlays;
- Agent-brand detection;
- structured Agent protocols;
- Codex App Server integration;
- ACP integration;
- cgroup containment;
- subreaper ownership;
- deliberately detached descendant containment;
- macOS or Windows support;
- a public control SDK;
- registry distribution;
- a new database;
- new proof, admission, publication, ledger, verdict, or enforcement semantics.

## Validation

Run focused validation during implementation and the complete applicable local validation after final changes.

At minimum run the repository commands for:

- type checking;
- full automated tests;
- required benchmarks;
- production build;
- package archive verification;
- package import verification;
- isolated installed-package acceptance;
- installed workflow dogfood;
- repository structure and documentation guards;
- naming and content guards;
- git diff whitespace validation.

All required local commands must pass without test failures or implementation errors.

Do not weaken, skip, delete, quarantine, or reduce existing checks merely to obtain a passing result.

Do not make remote CI inspection a completion condition. Do not repeatedly poll GitHub. Remote connectivity failure must be reported separately from implementation status.

Inspect the final diff for:

- copied command parsing;
- copied control actions;
- a second mutation queue;
- PTY byte injection;
- lease token exposure;
- unsafe descriptor permissions;
- unsafe socket paths;
- PID reuse vulnerability;
- stale endpoint deletion uncertainty;
- unbounded frames or timers;
- client-disconnect cancellation;
- shutdown races;
- cleanup uncertainty converted to success;
- terminal restoration regressions;
- package drift;
- proof-authority violations;
- misplaced files;
- temporary scaffolding;
- generated artifacts.

## Completion and commit

Completion requires the entire local control capability in this GOAL to be delivered together.

Do not declare completion after creating only a socket, descriptor, parser, client, or test fixture.

After all required local validation passes:

- review the complete diff;
- confirm GOAL.md was not edited after the operator wrote it;
- verify the working-tree GOAL.md bytes match the intended operator input;
- stage GOAL.md together with every implementation, test, and documentation change;
- verify the staged GOAL.md bytes exactly match the working-tree GOAL.md;
- create one clear git commit containing GOAL.md and the completed capability;
- do not omit GOAL.md from the commit;
- a push may be attempted, but remote connectivity is not required for local completion;
- do not inspect or wait for remote CI as a completion requirement.

The final report must include:

- public command syntax;
- endpoint and descriptor design;
- ownership and security checks;
- PID reuse protection;
- shared command-execution integration;
- terminal isolation behavior;
- pipe compatibility;
- startup and shutdown cleanup;
- important file locations;
- focused tests;
- every complete local validation command and result;
- confirmation that GOAL.md is part of the commit;
- commit identifier;
- push result separately from implementation status;
- remaining concrete limitations.

When this GOAL is complete, the project may proceed to explicit operator handoff and native Agent workflow integration.
