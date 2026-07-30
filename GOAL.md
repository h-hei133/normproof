# NormProof v2.20 Agent Session Transport and Settlement Foundation

## Objective

Establish one narrow transport-neutral Agent session and settlement foundation inside the existing command-line Supervisor adapter.

Migrate the current pipe child lifecycle onto that foundation without changing public behavior.

This task prepares the lifecycle boundary required by future native terminal work. It does not implement PTY transport, terminal mode, local control, operator handoff, or structured Agent integration.

Also correct the known active-document wording that describes the current pipe child as working in a normal terminal session. Current documentation must describe it as a line-oriented supervised child session or equivalent wording without suggesting that PTY support already exists.

## Current Baseline

The following capabilities are already implemented and must remain intact:

- stable source-level and installed np attach;
- line-oriented pipe transport as the default;
- exact child argv forwarding;
- explicit task and repair packet delivery;
- direct-child process ownership and settlement;
- exclusive session lease;
- bounded shutdown and signal handling;
- durable process-record restoration;
- repair-control;
- evidence admission;
- proof preview;
- sealed proof publication and recovery;
- private package and isolated installation;
- installed workflow dogfood;
- Node.js 24 and Linux support.

Pipe transport is implemented.

PTY transport, native terminal interaction, local Supervisor control, operator handoff, native Codex acceptance, and structured Codex integration remain planned and unavailable.

## Required Architecture

Keep all transport and host-process ownership inside src/adapters/cli-supervisor.

Core and engine must remain unaware of child transport, process handles, terminal state, signals, local endpoints, and settlement mechanics.

Runtime must continue to own deterministic process state, repair-control, admission, and publication semantics. It must not import adapter session implementations or host-process types.

Introduce or extract the smallest coherent internal abstraction needed to represent:

- the active Agent session transport;
- declared capabilities required by the current pipe implementation;
- child or session input ownership;
- signal and shutdown requests;
- confirmed session settlement;
- cleanup confirmation;
- whether a controlled process may still exist;
- the final process exit outcome;
- ownership-retention requirements when settlement cannot be confirmed.

The abstraction may use different names when repository inspection shows a clearer existing naming convention. Responsibilities and dependency direction are mandatory; exact speculative names are not.

Do not create a generic framework for hypothetical adapters.

Do not add PTY-only implementation methods, empty extension points, placeholder classes, or unused abstractions merely for future appearance.

## Existing Logic Reuse

Reuse the existing implementations for:

- child spawning;
- process identity inspection;
- signal forwarding;
- stdin closure;
- bounded grace periods;
- SIGTERM and SIGKILL escalation;
- child absence confirmation;
- lease update and release;
- lifecycle error observation;
- process cleanup;
- shutdown finalization;
- publication child-absence checks;
- stable attach output and exit ownership.

There must remain one authoritative implementation of process inspection, timeout, signal, cleanup, and lease behavior.

Do not copy these foundations into a new session implementation.

Do not establish:

- a second lifecycle state machine;
- a second lease model;
- a second shutdown transaction;
- a parallel process registry;
- a parallel durable store;
- a second command grammar;
- a new proof or publication authority.

## Pipe Session Migration

Represent the existing pipe child through the new internal session boundary.

The migrated pipe behavior must remain exactly compatible:

- pipe remains the default transport;
- stdin, stdout, and stderr remain pipe-backed;
- ordinary user lines continue to reach child stdin;
- Supervisor command lines continue to use the existing parser;
- task and repair delivery continue to use existing canonical packets and delivery records;
- a sent result continues to mean only that the child-input write completed;
- unknown writes continue to quarantine the current child;
- child stdout and stderr framing remains unchanged;
- human and machine output contracts remain unchanged;
- exact child exit statuses remain unchanged;
- signal-derived statuses remain unchanged;
- startup and preflight failure ownership remains unchanged;
- no packet is sent automatically;
- attach does not imply delivery;
- no Agent acknowledgement is invented.

Do not add transport selection based on the child command name or Agent brand.

## Settlement Semantics

Create one shared confirmed settlement result or equivalent internal fact consumed by lifecycle owners.

Settlement must distinguish at least:

- normal confirmed child exit;
- confirmed termination after escalation;
- confirmed process absence;
- termination not confirmed;
- cleanup failure;
- process identity inspection failure when absence cannot be proven;
- final exit outcome when known;
- whether ownership may safely be released.

The existing fail-closed rules remain mandatory:

- release the session lease only after settlement and required cleanup are confirmed;
- retain the lease when termination is unconfirmed;
- retain ownership when a controlled process may still exist;
- treat ownership cleanup failure as a failed session and command result;
- never convert unknown settlement into successful cleanup;
- do not infer absence only from a signal request or elapsed timeout;
- do not let one session release another session's ownership;
- keep shutdown idempotent.

Do not change the durable lease schema unless the current implementation cannot express an already-existing fact. Any schema change requires a demonstrated necessity, focused migration and restoration tests, and no new product semantics.

Prefer no durable schema change.

## Shutdown and Publication Integration

Ordinary shutdown must consume the shared session settlement boundary rather than maintaining a separate interpretation of child settlement.

Existing publication and recovery prerequisites that depend on child absence or settled child ownership must use the same authoritative settlement or absence-confirmation foundation.

Do not change:

- publication eligibility;
- publication candidate identity;
- publication input identity;
- final authorization;
- proof artifact bytes;
- proof authority;
- recovery classification;
- mutation blocking;
- operator guidance;
- current-proof-publication semantics.

Publication and recovery must remain proof-owned operations controlled through the existing sealed path.

A session abstraction must not become proof evidence, proof input, verdict data, ledger data, admission data, or publication authority.

## File Placement and Structure

Inspect existing symbols and ownership before choosing file locations.

Prefer extending the existing session-lifecycle and process ownership modules under src/adapters/cli-supervisor.

Add a focused directory only when a stable responsibility genuinely requires multiple files.

Do not:

- create empty directories;
- add placeholder implementation;
- split files only to reduce line count;
- introduce broad wrapper layers;
- move unrelated code;
- rename unrelated files;
- duplicate helpers;
- let test support define product architecture.

Tests must follow the ownership of the production behavior they protect.

Update STRUCTURE.md only when the implemented ownership boundary needs to be recorded.

Update only active documentation that currently describes this behavior. Do not rewrite research, archive, release, compatibility, or historical dogfood records to make them sound current.

## Naming and Content Restrictions

Except for this requirement statement, unchanged historical or compatibility material, and formal planning headings in GOAL.md, new filenames and newly added or rewritten source, test, and documentation content must not contain:

- route
- 参考
- 学习
- 其他仓库名
- mvp
- temporary development version numbers
- temporary phase, stage, milestone, or iteration labels

Use stable responsibility-based names.

Do not place the formal planning version number in implementation filenames, symbols, test names, comments, diagnostics, durable records, public output, or newly written product documentation.

## Required Tests

Add or strengthen focused tests that prove the shared session boundary without weakening existing tests.

At minimum verify:

- the existing pipe session uses the new settlement boundary;
- a normal child exit produces confirmed settlement;
- bounded termination produces confirmed settlement only after actual exit or positive absence confirmation;
- termination uncertainty retains ownership and returns failure;
- cleanup failure cannot become a clean session;
- live or possibly live child state blocks unsafe ownership release;
- repeated shutdown remains idempotent;
- signal handling retains existing exit ownership and status;
- ordinary pipe input and explicit packet delivery remain unchanged;
- unknown child-input write quarantine remains unchanged;
- publication child-absence prerequisites retain existing semantics;
- control-only publication and recovery remain valid where previously valid;
- core, engine, and runtime do not import the adapter session implementation;
- PTY behavior is not presented as implemented;
- the corrected active-document wording no longer claims a normal terminal session for the pipe child.

Reuse existing fixtures and lifecycle test support where possible.

Do not create a second large Agent simulator or end-to-end framework.

## Public Contract Restrictions

Do not add or change:

- public commands;
- command options;
- command grammar;
- stable events;
- output fields;
- reason codes;
- exit statuses;
- package exports;
- package dependencies;
- package scripts;
- manifest fields;
- durable packet formats;
- proof contracts;
- admission contracts;
- publication contracts;
- CI workflow behavior.

Do not implement:

- PTY creation;
- raw terminal mode;
- terminal resize;
- terminal restoration;
- foreground process-group support;
- local sockets;
- control clients;
- operator handoff records;
- automatic prompt injection;
- terminal screen parsing;
- structured Codex integration;
- self-hosting;
- registry publication;
- additional platform support.

## Documentation Requirements

Synchronize only the active documentation necessary to describe the implemented internal settlement foundation.

Keep these statements explicit:

- pipe transport is implemented and remains the default;
- the current interface is line-oriented;
- PTY transport remains planned and unavailable;
- the current support claim does not include terminal-session settlement;
- the current support claim does not guarantee containment of detached descendants;
- proof evaluation and publication authority remain independent of transport.

Correct the misleading normal terminal session wording without broad documentation rewriting.

Update documentation contract tests when needed to lock the corrected boundary.

## Validation

Run all of the following:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- npm run build
- npm run verify:package-archive
- npm run verify:package-imports
- npm run test:package
- npm run test:dogfood
- git diff --check

Also perform:

- focused settlement and lifecycle test review;
- dependency-direction audit;
- changed-file scope audit;
- public command and output audit;
- package manifest and archive-content audit;
- final diff review;
- tracked working-tree cleanliness check.

Restore benchmark-generated tracked artifacts before the final cleanliness check.

Do not claim completion when a required command is skipped, replaced, or fails.

## Git Discipline

GOAL.md is operator-supplied immutable task input.

Do not edit, reinterpret, shorten, regenerate, or replace GOAL.md.

The implementation commit may include the unchanged GOAL.md as the task record.

Do not amend, squash, reorder, or rewrite prior commits.

After all required validation succeeds:

- review the complete diff;
- confirm no forbidden scope entered;
- confirm GOAL.md content is unchanged;
- create one coherent commit for this task;
- push the current branch;
- inspect the remote CI result when available.

If remote CI cannot be inspected, report that limitation explicitly rather than claiming it passed.

## Completion Report

Report:

- status;
- commit identity;
- pushed branch;
- modified files grouped by responsibility;
- implemented settlement boundary;
- reused lifecycle foundations;
- tests added or strengthened;
- every validation command and result;
- remote CI result when available;
- public compatibility confirmation;
- package compatibility confirmation;
- remaining risks;
- confirmation that PTY, local control, operator handoff, and structured Agent integration were not implemented;
- confirmation that GOAL.md was not modified.
