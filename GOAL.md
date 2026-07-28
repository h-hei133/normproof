# Stable Attach Closeout

## Objective

Close the stable source attach contract by correcting startup termination, failure ownership, operator documentation consistency, and failed-test process cleanup.

Keep the stable command as a thin layer over the existing attach lifecycle. Do not enter package building, installation, export boundaries, release validation, publication redesign, or additional platform work.

## Startup Termination

The stable command must own SIGINT, SIGTERM, and SIGHUP from the moment a valid attach invocation has been parsed until final lease settlement completes.

Use one narrow abort signal propagated through the existing startup path.

Required behavior:

1. Install signal handlers after successful attach parsing and before manifest resolution or task preflight.
2. The first signal determines the final signal status. Repeated signals must not create another shutdown owner or another terminal result.
3. Once cancellation is observed, do not begin another startup read, durable write, lease transition, child preparation, or child spawn.
4. An operation already executing when cancellation occurs may finish, but the next boundary must stop startup.
5. If no lease has been acquired, return the signal-owned terminal result without creating runtime state.
6. If a lease has been acquired, reuse the existing failed-start cleanup to release it.
7. If child possibility has been recorded but no child was spawned, release the owned lease without retaining an unidentified-child state.
8. If an attached child was created before cancellation became observable, use the existing bounded shutdown and lease settlement lifecycle.
9. Do not add another child controller, signal controller, cancellation framework, or polling loop.

Add cancellation checks at meaningful boundaries, including:

- before manifest resolution;
- after manifest resolution;
- after task preflight and before lease acquisition;
- after lease acquisition;
- before and between initialization durability operations;
- after session restoration and publication projection refresh;
- before child-possible mutation;
- immediately before child spawn.

Use an internal AbortSignal or an equivalently narrow mechanism. Keep it out of stable public output and package-facing contracts.

## Failure Ownership

Remove substring-based exit classification.

The stable command must not determine preflight rejection by searching reason text for words such as manifest, task, workspace, or preflight.

Represent startup failure ownership explicitly through the existing internal attach result:

- input_rejection for manifest, task, workspace, profile, norm-context, and other pre-child validation rejection;
- supervisor_failure for lease acquisition, cleanup, restoration, child preparation, spawn, binding, or runtime failure.

Required mapping:

- input_rejection returns exit status 65;
- supervisor_failure returns exit status 70;
- ownership cleanup failure always returns supervisor failure;
- signal termination remains 128 plus the signal number;
- ordinary child exits remain child-owned.

Keep the internal classification narrow. Do not introduce a general error hierarchy or change existing stable reason strings.

Add compile-time or exhaustive tests showing that every failed internal attach result carries explicit ownership and that the stable command no longer contains reason substring classification.

## Unsupported Platform Consistency

Keep the existing runtime behavior for a clean run on an unsupported publication platform:

- proof authority does not exist;
- publication is unavailable;
- mutations are not globally blocked;
- publication recovery is not required;
- prior durable publication mutation is not implied;
- no publication command is allowed;
- operator action is use_supported_platform.

Update the existing operator matrix, runbook assertions, and documentation consistency tests to match the runtime and stable JSON projection.

Do not change publication authority, platform capability detection, or operator action vocabulary.

## Process Test Cleanup

Strengthen stable command process-test cleanup.

When a test leaves a child running or a deadline fails:

1. send bounded termination;
2. wait for the child close event;
3. destroy streams and remove listeners;
4. only then remove temporary files;
5. preserve useful stdout and stderr in timeout failures.

Reuse the existing process-test helper. Do not create a general process framework.

## Tests

Add focused tests covering:

- signal during manifest resolution prevents attach startup;
- signal after preflight but before lease acquisition prevents lease creation;
- signal after lease acquisition prevents child spawn and removes the lease;
- signal after child-possible mutation prevents child spawn and removes the lease;
- repeated signals produce one shutdown and one terminal event;
- startup signal JSON output identifies Supervisor ownership and the correct status;
- no attach_started event is emitted before manifest selection succeeds;
- explicit input rejection maps to 65;
- explicit Supervisor failure maps to 70;
- ownership cleanup failure maps to 70;
- child exit codes remain unchanged;
- unsupported-platform documentation matches runtime guidance;
- failed real-process tests wait for child reaping.

Use deterministic internal boundaries or existing injected seams. Do not depend on arbitrary delays or scheduling luck. Any new test seam must remain narrow, internal, and absent from stable public exports.

Run the real stable command process suite with Node deprecation tracing and confirm that no production FileHandle warning appears.

## Scope Control

Do not implement:

- package bin configuration;
- package exports;
- build artifact publication;
- package archive inspection;
- installed-package tests;
- remote workflow configuration;
- release dogfood;
- new output events;
- new exit status numbers;
- publication or recovery changes;
- additional operating-system support;
- broad timing changes;
- complete concurrency or crash testing.

Only make the minimum lifecycle changes needed for the required startup cancellation and explicit failure ownership.

## Validation

Run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Also run the focused stable attach command, entry, shutdown, Supervisor, documentation, and real-process tests with Node deprecation tracing where applicable.

Review the final diff for:

- startup continuing after cancellation;
- child spawn after an observed signal;
- a lease retained after cancelled startup;
- duplicated signal or shutdown ownership;
- reason substring exit classification;
- changed stable reason strings;
- unsupported-platform documentation contradicting runtime;
- unreaped test children;
- package or installation work entering the change.
