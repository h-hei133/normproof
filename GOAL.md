# Stable Attach Contract

## Objective

Establish one stable source-level command contract for attaching an agent to the existing Supervisor runtime.

The canonical invocation is:

np attach --manifest config/task.json -- agent-command agent-argument

The convenience invocation is:

np attach -- agent-command agent-argument

The convenience form is allowed only when the exact default manifest path .normproof/task.json exists under the invocation working directory. Do not scan directories, guess among files, or place the agent command in the manifest.

This task defines command grammar, process behavior, output, signals, exit status, documentation, and source-level acceptance. Package installation, binary publication, package exports, and release dogfood remain separate work.

## Implementation Boundary

Build a thin stable command layer over the existing attach implementation.

Reuse:

- startInternalAttach;
- internal task preflight and initialization;
- session ownership and lease handling;
- child process lifecycle;
- Supervisor command handling;
- publication execution and recovery;
- operator guidance and existing renderers.

Do not duplicate attach, publication, recovery, signal, lease, session, or command-processing foundations.

Keep the current internal entry available where existing tests or development workflows require it. The new stable command must not expose internal test hooks, raw publication writers, sealed-operation injection, or internal runtime objects.

## Command Grammar

Support:

- np --help
- np --version
- np attach --help
- np attach --manifest path -- child-command child-arguments
- np attach -- child-command child-arguments
- np attach --json --manifest path -- child-command child-arguments
- np attach --json -- child-command child-arguments

Required parsing behavior:

1. Arguments before the first separator belong only to NormProof.
2. Arguments after the separator are passed to the child exactly, without shell parsing, normalization, joining, or reinterpretation.
3. The separator is mandatory when a child command is supplied.
4. Reject unknown options, repeated single-value options, missing option values, missing manifest files, missing child commands, and unexpected positional arguments.
5. Resolve an explicit relative manifest against the invocation working directory.
6. Use .normproof/task.json only for the convenience form and only when that exact file exists.
7. Preserve spaces, Unicode, empty child arguments, option-looking child arguments, and argument order.
8. Help and invocation errors must not start a child or acquire a session lease.
9. Version output must come from one existing package metadata source rather than a duplicated literal.

Keep parsing pure and separately testable.

## Human Output Contract

In normal terminal mode:

1. Preserve child stdout on stdout and child stderr on stderr.
2. Send Supervisor-owned status, control, diagnostic, and publication messages to stderr so child stdout remains usable.
3. Human messages may improve over time and must not be the automation contract.
4. Every failure must include one stable code or reason already owned by the relevant runtime layer.
5. Do not infer proof authority from process success or command success.

Do not redesign the existing interactive control namespace.

## Machine Output Contract

The json mode must emit deterministic newline-delimited JSON records to stdout.

Use one narrow envelope containing:

- schema;
- event;
- code or reason when applicable;
- data containing only the event-specific public payload.

Cover at least:

- attach_started;
- child_stdout;
- child_stderr;
- supervisor_output;
- command_result;
- child_exit;
- attach_exit;
- attach_error.

Required behavior:

1. Child output must be represented as framed events so stdout remains valid JSON lines.
2. Do not serialize raw Supervisor sessions, lease tokens, internal authority objects, file handles, stack traces, or test capabilities.
3. Publication command events must expose the stable rendered result or a bounded public projection, including operation outcome, recovery requirement, mutation reporting, operator action, and proof authority.
4. Every line must be complete JSON terminated by one newline.
5. Record ordering must follow observed execution order.
6. stderr is reserved for a failure that prevents the JSON writer from being established.
7. The final attach_exit or attach_error record must make the process exit status explainable without parsing human text.

Keep the envelope small. Do not introduce a general logging framework or a second protocol runtime.

## Exit Status Contract

Define constants and tests for:

- 0: controlled clean completion;
- 64: invalid invocation;
- 65: manifest, task, workspace, or preflight rejection;
- 70: Supervisor startup or runtime failure;
- 128 plus the operating-system signal number: signal termination.

When the child exits normally without a Supervisor failure, propagate the child exit code exactly.

A blocked publication command, recovery-required result, failed preview, failed verification, or another interactive command result must not automatically terminate an otherwise healthy attach process.

The machine output must distinguish a propagated child exit from a Supervisor-owned exit even when their numeric values coincide.

## Signal and Teardown Contract

Handle SIGINT, SIGTERM, and SIGHUP through the existing child and attach settlement behavior.

Required invariants:

1. Install each process-level signal listener at most once per command invocation.
2. Stop accepting new user input after shutdown begins.
3. Settle or terminate the child through existing lifecycle functions.
4. Release the session lease only after child ownership is no longer live or possible.
5. Exit exactly once.
6. Remove process listeners, stream listeners, timers, and readline resources.
7. A startup failure, child spawn failure, terminal close, child signal exit, repeated signal, or controlled exit must not leave a stale lease.
8. Do not use arbitrary sleep to determine process completion.

## Source-Level Acceptance

Add focused unit and real-process tests covering:

- pure command parsing;
- help and version;
- explicit and default manifest selection;
- missing and ambiguous invocation inputs;
- exact child argv passthrough;
- empty, space-containing, Unicode, and option-looking child arguments;
- child stdout and stderr separation;
- deterministic JSON line framing and ordering;
- clean child exit;
- nonzero child exit propagation;
- child signal exit;
- SIGINT, SIGTERM, and SIGHUP handling;
- repeated signal handling;
- terminal input closure;
- child spawn failure;
- preflight rejection before lease acquisition;
- clean lease removal after every terminal path;
- real status command output;
- real publication and recovery command output through execution, operator guidance, and the stable envelope;
- unsupported publication capability remaining fail closed.

Run the stable command from a subprocess through the repository source execution path. Do not require a globally installed package in this task.

Use bounded deadlines and deterministic barriers for process tests. Reuse the existing admitted publication fixture and process harness only where they fit without broadening them into a generic framework.

## Deprecation Attribution

Run the stable attach real-process tests with Node deprecation tracing enabled.

If the FileHandle warning originates from a real stable attach, lease, publication root, or teardown path, fix it and add a focused regression.

If it is limited to a test runner or deliberately terminated fixture, record the exact traced source and prove that the stable command exits without an open production handle.

Do not finish with an unexplained warning from the stable command path.

## Documentation

Update the existing command and runbook documentation with:

- canonical and convenience invocation;
- exact default manifest rule;
- separator and child argument behavior;
- human and JSON output;
- stable event envelope;
- exit statuses;
- signal handling;
- child stream behavior;
- supported publication platform;
- distinction between process success, command success, durable mutation, and proof authority.

Do not describe package installation or package exports as completed.

## Scope Control

Do not implement:

- package bin configuration;
- package exports;
- build artifact publication;
- npm pack;
- installed-package tests;
- release dogfood;
- agent command configuration inside the manifest;
- additional platform backends;
- a new attach runtime;
- a new publication or recovery model;
- the complete crash or concurrency matrix;
- broad timing infrastructure changes.

Only make a narrow runtime correction when a stable command test exposes a real correctness or cleanup defect.

## Validation

Run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Also run the focused real-process attach suite with Node deprecation tracing and report its exact command and result.

Review the final diff for:

- duplicated attach or child lifecycle logic;
- shell-based child argument reconstruction;
- unstable text used as machine authority;
- secrets or internal runtime objects in JSON;
- stale leases;
- duplicate process listeners;
- unclosed streams, timers, readline instances, or file handles;
- package and installation work entering this task;
- publication command outcome being confused with proof authority.
