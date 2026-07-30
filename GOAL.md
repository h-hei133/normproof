# NormProof v2.20.1 — Complete Linux Native Terminal Interaction

## Status and intent

The existing implementation established the shared Agent session settlement foundation and migrated the current pipe execution path onto it, but the promised Linux native terminal capability is not complete.

This work must complete the entire missing terminal capability in one coherent delivery. It must not stop after creating only an internal PTY helper, only a command-line flag, or only a test fixture.

The completed result must include:

- a production Linux PTY Agent session;
- a narrow common Agent session boundary used by pipe and PTY implementations;
- explicit public terminal attachment;
- transparent native terminal interaction;
- terminal resize and restoration;
- controlled process-group shutdown and settlement;
- installed-package PTY acceptance;
- a real Codex TUI smoke check when the local environment provides Codex;
- preservation of every existing pipe, proof, publication, recovery, package, and command contract outside the explicitly added terminal behavior.

GOAL.md is immutable operator input. Read it as authoritative requirements. Do not edit, regenerate, normalize, or rewrite it. It may be included unchanged in the final commit.

## Authority invariant

Preserve the project authority boundary:

- the Agent executes work but cannot prove completion;
- the Supervisor observes, records, coordinates, and requests lifecycle actions but cannot decide proof truth;
- only the Proof Kernel determines obligation closure, verdicts, ledger truth, and final proof;
- PTY output, terminal screen content, process exit, operator interaction, and smoke-test observations are not proof truth;
- all uncertainty must remain deterministic, attributable, replayable where applicable, and fail closed.

Do not introduce new proof semantics, admission semantics, publication authority, durable proof records, or alternate verdict paths.

## Required investigation before implementation

Inspect the existing implementation before changing it, including:

- the Agent session and settlement files;
- pipe session behavior;
- Supervisor ownership and lifecycle handling;
- shutdown timing and signal handling;
- process inspection;
- lease acquisition, retention, and release;
- proof publication settlement;
- command parsing and attach behavior;
- human and machine output contracts;
- package archive and isolated-install checks;
- installed-package acceptance and dogfood;
- repository boundary guards;
- active documentation describing supervised child sessions.

Use the existing foundations rather than reconstructing lifecycle, process, lease, output, or package systems.

Keep the dependency direction and repository structure clear. Place production files beside the existing Agent session implementation unless an existing project boundary requires another location. Keep tests beside the closest existing test family or in the repository’s established mirrored test location. Do not create a new top-level subsystem for PTY support.

## Common Agent session boundary

Replace concrete Supervisor dependence on the pipe implementation with the smallest truthful common boundary required by both pipe and PTY sessions.

The common boundary may expose only capabilities that existing consumers genuinely need, such as:

- stable transport identity;
- process and session identity observations;
- input and output attachment;
- lifecycle observation;
- resize support when available;
- shutdown requests;
- settlement observation;
- idempotent cleanup.

Do not create a generic plugin framework, backend registry, speculative adapter system, empty future hooks, or broad abstraction layer.

Keep transport-specific mechanics inside their implementations.

Pipe behavior must remain semantically unchanged.

Both implementations must converge on the existing shared settlement model. Do not add a second settlement state machine, second process registry, second lease model, or PTY-specific publication settlement path.

Proof publication must request settlement through the active Agent session boundary rather than branching into separate pipe and PTY publication implementations.

## Linux PTY Agent session

Implement a production Linux PTY Agent session under the existing CLI Supervisor Agent session area.

The implementation must provide:

- PTY master and slave creation;
- execution of the exact requested executable and argv without shell rewriting;
- preservation of the existing cwd and environment contract;
- a controlling terminal for the child;
- correct child TTY detection;
- transparent raw-byte input and output forwarding;
- initial terminal rows and columns;
- terminal resize synchronization;
- SIGWINCH delivery where required;
- controlled session-leader and foreground-process-group identity;
- existing bounded graceful and forced termination behavior;
- signal forwarding consistent with current ownership rules;
- descriptor, listener, and handler cleanup;
- idempotent disposal;
- shared settlement production;
- fail-closed handling of partial startup.

Do not use the operating-system script command as the production PTY implementation.

Prefer a mature, maintained facility over implementing low-level PTY machinery from first principles when it satisfies the project’s package, runtime, determinism, and installation constraints.

If a dependency is added, prove that it works with the project’s supported Node.js and Linux environment, is included correctly in the package archive, installs in an isolated consumer, and does not depend on undeclared global tools, source-tree files, hidden downloads, or an unverified consumer build environment.

Do not weaken package checks to accommodate a dependency.

If no candidate can satisfy the required package and runtime boundaries, fail clearly and report the concrete blocker rather than introducing an unreliable workaround.

## Explicit public terminal attachment

Add an explicit terminal selection to the existing attach command.

The intended public form is:

    np attach --terminal --manifest <path> -- <agent> <args...>

Requirements:

- pipe remains the default behavior;
- terminal behavior is selected only by the explicit option;
- do not inspect the executable name, brand, arguments, output, or terminal screen to choose behavior;
- preserve the exact executable and argv;
- terminal mode and JSON machine output must be mutually exclusive;
- perform required TTY preflight checks before spawning;
- a failed preflight must return a stable owned error and must not silently fall back to pipe;
- update help, usage, validation, and relevant active documentation;
- preserve existing command grammar and output outside the new option;
- do not add hidden command aliases.

Human Supervisor output must not corrupt the child terminal display. Lifecycle and diagnostic output must follow a deliberate terminal-safe policy consistent with existing output ownership.

## Terminal input ownership

In pipe mode, preserve the existing line-oriented Supervisor command behavior.

In terminal mode, all ordinary terminal bytes belong to the PTY child.

Terminal mode must not:

- intercept slash commands from the PTY data stream;
- parse escape sequences as Supervisor control;
- reserve undocumented keyboard shortcuts;
- inject task or repair packets;
- simulate keyboard input;
- scrape or interpret the terminal screen;
- create an overlay interface;
- detect a particular Agent product;
- infer task completion from terminal text.

Independent local Supervisor control and operator handoff are outside this work.

## Outer terminal lifecycle

Manage the outer terminal as a single owned lifecycle.

The implementation must:

- capture the original terminal state;
- enter the required mode for transparent byte forwarding;
- capture initial dimensions;
- install resize handling;
- synchronize later dimension changes;
- restore the original state after normal exit;
- restore it after spawn failure;
- restore it after graceful shutdown;
- restore it after forced termination;
- restore it after forwarding or lifecycle errors;
- remove resize and signal handlers;
- close all PTY descriptors and forwarding resources;
- make cleanup safe when requested repeatedly.

Terminal restoration is part of settlement. A session must not report release_allowed while required terminal restoration or owned cleanup remains failed or uncertain.

Avoid process-global mutation outside the narrow terminal-session lifetime.

## PTY process ownership and settlement

Do not treat PTY leader exit or PTY stream closure as proof that the controlled process group has settled.

A successful PTY settlement must establish all required facts, including:

- the known leader is absent;
- the known controlled foreground process group is absent;
- required termination attempts have completed within existing bounds;
- process inspection completed without unresolved uncertainty;
- PTY descriptors are closed;
- forwarding resources and handlers are removed;
- the outer terminal is restored;
- the lease can be released under the existing ownership rules.

A leader that exits while a controlled foreground process remains alive must not produce release_allowed.

Inspection failure, partial identity establishment, signal uncertainty, cleanup failure, restoration failure, or surviving controlled processes must retain ownership and fail closed.

Do not claim control over arbitrary descendants that deliberately escape the controlled session or process group. Record the supported boundary accurately.

Do not reuse the current pipe assumption that an absent direct child identifier always proves that no process identity was established. PTY startup may fail after partial process or group creation and must preserve that uncertainty.

Reuse existing shutdown timing, signal policy, process inspection, lease behavior, and settlement primitives wherever they already express the required semantics.

## Deterministic PTY fixture and automated tests

Add a deterministic fixture that exercises terminal behavior without depending on an online service or user account.

Automated coverage must include at least:

- child stdin and stdout are TTY devices;
- exact executable and argv preservation;
- cwd and environment preservation;
- byte-for-byte interactive input and output;
- terminal-oriented stdout and stderr behavior;
- initial rows and columns;
- resize propagation;
- SIGWINCH observation;
- normal child exit;
- graceful signal termination;
- forced termination after the existing bound;
- leader exit while a controlled foreground process remains alive;
- process inspection failure;
- partial startup after identity may have been created;
- PTY allocation or spawn failure;
- descriptor cleanup failure where deterministically injectable;
- terminal restoration failure where deterministically injectable;
- repeated shutdown and disposal;
- listener and handler removal;
- lease retention on uncertainty;
- lease release only after confirmed settlement;
- publication settlement through the common Agent session boundary;
- no regression in pipe behavior;
- no regression in existing slash-command handling in pipe mode;
- rejection of incompatible terminal and JSON options;
- TTY preflight failure before spawn;
- terminal-safe diagnostic behavior;
- package dependency and boundary enforcement.

Tests must assert meaningful behavior and failure semantics rather than only line coverage.

Avoid timing-sensitive sleeps when an explicit synchronization point, fake clock, controlled fixture, or observable lifecycle event can be used.

## Installed-package acceptance

Extend the existing package acceptance rather than creating a separate packaging system.

The same produced package archive must prove:

- all PTY runtime files are included;
- isolated installation succeeds;
- public imports remain valid;
- source-tree deep imports are not required;
- installed pipe scenarios remain green;
- the installed executable accepts terminal attachment;
- an installed deterministic PTY fixture can interact through a real pseudo-terminal;
- terminal dimensions and resize work in the installed form;
- shutdown, restoration, settlement, process cleanup, and lease cleanup work in the installed form;
- no undeclared repository file, global package, or development-only tool is required.

Keep the existing archive, package-import, installed-package, and dogfood checks strict.

## Real Codex TUI smoke check

When a usable local Codex executable and authenticated environment are available, run a real native terminal smoke check through the installed NormProof command.

Confirm and record:

- Codex detects a terminal and starts its interactive interface;
- keyboard input reaches Codex;
- terminal drawing remains usable;
- initial dimensions are correct;
- resizing remains usable;
- normal exit works;
- NormProof restores the outer terminal;
- controlled processes are gone;
- the lease is safely removed;
- the final exit result is clear.

Do not add credentials, account state, network access, or a real Codex invocation to automated CI.

If the local environment cannot perform this smoke check, report the exact unavailable prerequisite and provide the exact manual command and observations still required. Do not weaken or skip deterministic automated PTY acceptance.

A smoke observation is operational evidence only and must not become proof truth.

## Documentation

Update only active documentation required to describe the completed behavior.

Document:

- pipe as the default;
- explicit terminal selection;
- Linux-only support boundary;
- required TTY conditions;
- terminal and JSON incompatibility;
- terminal input ownership;
- lack of slash-command interception in terminal mode;
- resize, signal, restoration, and shutdown behavior;
- process-group settlement boundary;
- installed usage;
- known unsupported behavior.

Do not add speculative documentation for local sockets, operator handoff, structured Agent protocols, remote operation, or unsupported platforms.

Keep STRUCTURE.md synchronized only when production structure materially changes.

## Naming and content discipline

Except for this requirement statement, unchanged historical or compatibility material, and formal GOAL headings, newly created filenames and newly written or substantially rewritten source, test, fixture, documentation, comments, diagnostics, durable records, and public output must not contain the words route、参考、学习、其他仓库名、mvp, temporary version numbers, or phase, stage, milestone, and iteration labels used as development scaffolding.

Do not place the formal planning version in implementation filenames, directory names, symbols, test names, comments, diagnostics, durable records, package output, or public command output.

Use stable product-domain names that describe actual responsibility.

Keep files focused, names precise, code blocks correctly located, and module boundaries easy to follow. Avoid catch-all utility files, duplicated helpers, parallel abstractions, and files that exist only to move code without improving responsibility boundaries.

## Explicit exclusions

Do not implement:

- Unix domain socket control;
- TCP or remote control;
- multi-host coordination;
- a second terminal control client;
- endpoint descriptors;
- operator task handoff;
- repair handoff;
- handoff confirmation records;
- task or repair injection into the TUI;
- Agent-specific structured protocols;
- keyboard automation;
- screen scraping;
- terminal overlays;
- macOS or Windows PTY support;
- cgroup containment;
- subreaper ownership;
- detached-descendant containment;
- new proof, admission, verdict, publication, or ledger semantics;
- a new database or durable store;
- a public SDK or backend registry;
- hidden approval or unbounded repair behavior.

## Validation

Run focused tests during implementation, then run the complete applicable local validation set after the final code changes.

At minimum run the repository’s existing commands for:

- type checking;
- the full automated test suite;
- benchmarks required by the repository;
- production build;
- package archive verification;
- package import verification;
- isolated installed-package tests;
- installed dogfood;
- PTY-specific installed acceptance;
- repository boundary and naming guards;
- git diff whitespace validation.

All required local commands must complete without test failures or implementation errors.

Do not make successful remote CI completion or remote CI status inspection a completion condition. Do not repeatedly poll GitHub. Network failures while pushing or reading remote state are not implementation failures and must be reported separately from local validation.

Do not weaken, skip, delete, quarantine, or convert existing checks merely to obtain a green result.

Inspect the final diff for:

- accidental generated files;
- dependency drift;
- duplicated lifecycle logic;
- misplaced files;
- unclear filenames;
- temporary scaffolding;
- public contract drift;
- proof-authority violations;
- stale documentation;
- terminal resources that can escape cleanup.

## Completion and commit

Completion requires the Linux PTY implementation, public terminal attachment, lifecycle integration, settlement behavior, deterministic acceptance, installed-package acceptance, documentation, and all applicable local validation to be complete together.

Do not declare completion after implementing only one portion.

After all required local tests pass without test failures or implementation errors:

- review the complete diff;
- confirm GOAL.md was not modified;
- create a clear git commit containing the completed work;
- pushing may be attempted when appropriate, but remote connectivity and remote CI inspection are not required for completion;
- if a push fails because of network instability, preserve the local commit and report the failure accurately without changing verified code.

The final report must include:

- the architectural changes;
- important file locations;
- the common Agent session boundary;
- PTY ownership and settlement behavior;
- public command behavior;
- deterministic and installed acceptance performed;
- the real Codex smoke result or exact unavailable prerequisite;
- every local validation command and its result;
- the commit identifier;
- any push result, clearly separated from implementation status;
- remaining concrete limitations without claiming unsupported capability.
