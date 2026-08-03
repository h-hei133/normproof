# NormProof v2.22.1 — Handoff Status Closure

## Objective

Complete the final bounded-observation and documentation corrections required to close the operator-handoff capability.

The current implementation already provides:

- explicit task and repair handoff preparation;
- explicit operator confirmation;
- deterministic preparation and confirmation identities;
- exact run, session, packet, hash, and repair-generation binding;
- bounded immutable handoff storage;
- direct pipe delivery preservation;
- native terminal byte isolation;
- handoff-aware repair-result intake;
- handoff-aware repair-control dispatch;
- reconciliation binding;
- public human and JSON projection;
- installed package acceptance;
- installed workflow dogfood;
- a documented operator-run native Codex smoke procedure.

Do not redesign those capabilities.

This repair must close the remaining problems in:

- current handoff status packet observation;
- bounded canonical packet reading;
- missing versus invalid state classification;
- read-time identity confirmation;
- status failure projection;
- native Codex smoke documentation accuracy;
- automated versus hands-on acceptance wording.

The result must remain deterministic, replayable, attributable, bounded, and fail closed.

GOAL.md is immutable operator input.

Do not edit, regenerate, normalize, shorten, or rewrite GOAL.md during development.

The final commit must contain this exact GOAL.md together with all implementation, tests, and documentation changes.

Before committing, verify that:

- the working-tree GOAL.md bytes match the operator-provided file;
- the staged GOAL.md bytes match the working-tree file;
- the committed GOAL.md bytes match the staged file.

Work on the currently checked-out main development line.

Do not introduce or document a new branching framework as part of this repair.

## Authority invariant

Preserve the project authority boundary:

- the Agent executes work but cannot prove completion;
- the Supervisor observes, records, coordinates, and requests operations but cannot decide proof truth;
- only the Proof Kernel determines obligation closure, verdicts, ledgers, and final proof;
- handoff preparation is not delivery;
- handoff confirmation is only an operator claim;
- handoff confirmation does not establish Agent receipt, acceptance, execution, repair success, completion, or proof truth;
- status is a read-only operational projection;
- status must not create, repair, replace, delete, or confirm durable records;
- status failure must not be hidden as an ordinary empty state;
- no adapter observation may invent a more successful state than the canonical owner supports.

Every affected handoff projection must preserve:

- proofEvidence false;
- proofTruth false;
- finalizationAllowed false where owned by the existing contract.

Do not add or change proof, evidence-admission, verdict, ledger, publication, or enforcement authority.

## Required investigation

Before editing, inspect the actual current repository and all relevant definitions, callers, and tests, including:

- src/adapters/cli-supervisor/operator-handoff/status.ts;
- src/runtime/operator-handoff/store.ts;
- src/runtime/operator-handoff/model.ts;
- src/runtime/operator-handoff/index.ts;
- canonical task packet storage and loading;
- canonical repair packet storage and loading;
- packet hash builders;
- contained path helpers;
- bounded JSON readers;
- run-record identity confirmation;
- handoff history loading;
- Supervisor durable refresh;
- status human output;
- status JSON projection;
- local-control response bounds;
- repair-control readiness;
- installed workflow documentation;
- current capability documentation;
- focused handoff status tests;
- package acceptance and installed dogfood.

Use Serena MCP to inspect symbols, references, ownership boundaries, and existing reusable helpers before editing.

Use the Superpowers Plugin for investigation, design validation, implementation, debugging, tests, and final review.

Do not rebuild an existing reader, validator, path boundary, packet parser, packet hash function, status projector, mutation queue, local-control protocol, or repair-control owner when the established owner can be reused or minimally extended.

## Known status observation problem

The current handoff status adapter contains packet byte-reading behavior that is weaker than the runtime handoff storage boundary.

The current implementation may:

- read packet bytes through a duplicate adapter-local helper;
- omit the runtime packet size bound;
- omit full before-and-after file identity confirmation;
- collapse canonical loader failures into a null current packet;
- project invalid canonical state as none or stale;
- provide an ordinary next action when durable state actually requires inspection.

Replace this behavior with one shared bounded canonical observation path.

Do not retain two semantic owners for handoff packet observation.

## Runtime packet observation

Reuse or minimally extend the operator-handoff runtime owner with one narrow read-only packet observation capability.

It must support the status adapter without moving CLI or presentation logic into runtime.

The observation must accept only trusted caller-owned canonical expectations, including as applicable:

- run root;
- normalized contained packet path;
- handoff kind;
- expected packet identity;
- expected canonical packet hash.

It must:

- normalize and contain the relative packet path;
- reject absolute paths and parent traversal;
- reject symbolic-link escape;
- require an ordinary file;
- enforce the existing handoff byte bound;
- use fatal UTF-8 decoding where packet contracts require text;
- parse the packet through the existing task or repair validator;
- compute the existing canonical task or repair packet hash;
- compare the parsed packet identity with the expected identity;
- compare the canonical packet hash with the expected hash;
- compute the exact packet byte hash;
- confirm file device, inode, type, and size before and after reading;
- reject disappearance or replacement during observation;
- return one closed typed result;
- perform no mutation.

Do not add a second packet format.

Do not copy packet contents into status results.

Do not expose raw packet contents, arbitrary filesystem errors, secrets, credentials, or stack traces.

Use existing size constants unless repository inspection proves a shared stable constant should own the boundary.

## Observation result semantics

The shared observation must distinguish at least:

- valid canonical packet;
- missing packet;
- invalid packet or binding;
- unreadable or unsafe packet;
- packet changed during observation.

The exact internal discriminants may follow current repository conventions.

Do not collapse every failure to null.

Do not parse error message text to determine the result type.

Do not make public status depend on arbitrary operating-system error strings.

## Task status semantics

An active supervised run requires its canonical task record.

For task handoff status:

- a valid canonical task packet may produce none, prepared, confirmed, stale, or conflicting according to existing handoff and delivery facts;
- a missing canonical task packet for an active run is invalid durable state;
- an invalid task packet is invalid durable state;
- invalid task metadata is invalid durable state;
- task packet and metadata mismatch is invalid durable state;
- oversized task packet is invalid durable state;
- unsafe task packet path is invalid durable state;
- task packet replacement during observation is invalid durable state;
- canonical packet identity or hash mismatch is invalid durable state;
- invalid state must not be projected as none;
- invalid state must not be projected as ordinary stale history;
- invalid state must provide a bounded inspection or recovery action rather than instructing the operator to prepare another handoff.

Do not mutate the task store while projecting status.

## Repair status semantics

Repair packet absence may be legitimate when no repair packet is currently required.

For repair handoff status:

- no current repair requirement and no applicable current packet may remain none;
- a historical handoff whose generation or session is no longer current may remain stale;
- invalid repair directory layout is invalid durable state;
- invalid repair packet or metadata is invalid durable state;
- ambiguous current repair packet selection is invalid durable state;
- selected repair packet and metadata mismatch is invalid durable state;
- oversized selected repair packet is invalid durable state;
- unsafe selected repair packet path is invalid durable state;
- selected repair packet replacement during observation is invalid durable state;
- selected packet identity or canonical hash mismatch is invalid durable state;
- invalid repair generation binding is invalid durable state;
- invalid current repair state must not be hidden as none or stale.

Reuse the canonical current repair packet selection already owned by repair-control and handoff execution where possible.

Do not add another independent most-recent repair selector.

## Handoff history preservation

Preserve existing handoff history validation:

- bounded record count;
- bounded record bytes;
- strict closed validators;
- deterministic ordering;
- confirmation-to-preparation binding;
- exact replay;
- conflict rejection;
- no-replace storage;
- proof flags false.

If handoff history is invalid:

- task and repair handoff status remain invalid;
- no invalid record is selected as current;
- status performs no cleanup;
- status performs no repair;
- status performs no deletion.

Do not weaken history validation to accommodate status.

## Public status projection

Preserve the current closed public handoff status shape unless a minimal compatible reason field correction is required.

Status must continue to expose bounded safe fields only:

- state;
- handoff identity when valid and applicable;
- confirmation identity when valid and applicable;
- packet identity when valid and safe;
- packet hash when valid and safe;
- reason;
- next operator action;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false.

Requirements:

- invalid canonical packet state maps to invalid;
- ordinary absence remains distinguishable from invalidity;
- stale session or generation remains distinguishable from corruption;
- delivery conflict remains distinguishable from invalid storage;
- next actions accurately match the state;
- read-only status reports durable mutation not_started;
- status does not create handoff records;
- status does not confirm handoffs;
- status does not advance repair control;
- human output and JSON output derive from the same structured status result;
- local-control response bounds remain enforced;
- no secret or internal authority object is exposed.

Do not infer structured state by parsing rendered human output.

## Concurrency and read-time changes

Status observation must fail closed when canonical packet state changes during observation.

Add deterministic test seams only when needed to test the existing boundary.

Cover changes including:

- file replaced between initial identity capture and final identity confirmation;
- file size changed during reading;
- packet content changed while retaining a misleading external path;
- canonical record removed during observation;
- symbolic-link substitution;
- repair generation changes while the status projection is being derived.

Do not solve this with sleeps.

Do not add broad retries.

Do not automatically repeat an uncertain observation until it appears valid.

Use existing durable snapshot and confirmation ownership where it already covers the operation.

## Repair-control preservation

Do not change completed repair-control semantics except where a shared read-only helper requires a mechanical caller update.

Preserve:

- current repair round selection;
- generation-bound handoff confirmation;
- stale session replacement;
- direct Supervisor delivery;
- dispatch conflict rejection;
- repair-result dispatch binding;
- reconciliation binding;
- bounded advancement;
- replay validation;
- mutation serialization;
- unknown delivery handling;
- proof authority isolation.

Add regression tests only where status changes could affect shared helpers.

Do not redesign repair-control states or transitions.

## Terminal and local-control preservation

Preserve native terminal isolation.

Status and packet observation must never:

- write PTY bytes;
- call Agent input;
- simulate keyboard activity;
- simulate paste;
- inject commands;
- parse terminal screens;
- scrape terminal output;
- claim Agent readiness;
- claim Agent receipt.

Preserve the existing owner-local control endpoint, protocol, authentication, response bounds, cleanup, lease, process identity, and timeout semantics.

Do not add another endpoint or transport.

## Documentation corrections

Correct the bounded native Codex smoke documentation.

The documentation must:

- define or clearly explain every shell variable used by the smoke procedure;
- show complete installed command forms;
- show the complete second-terminal np control command rather than only the inner Supervisor command;
- distinguish automated installed acceptance from hands-on usability acceptance;
- distinguish the documented smoke procedure from an actually executed smoke result;
- state the real prerequisites: installed command, Codex executable, configured authentication, controlling terminal, and second terminal;
- state that manual packet transfer is the intended workflow, not a reason the smoke cannot be run;
- state that operator confirmation remains a non-proof claim;
- state that missing prerequisites must be reported precisely;
- avoid claiming hands-on acceptance when it has not occurred.

Update the current development and capability documents only where needed to make the following distinction explicit:

- automated installed native workflow acceptance is implemented;
- hands-on installed native workflow acceptance remains incomplete until an operator performs it;
- real Codex smoke remains an operator-run check;
- the existing handoff implementation remains complete after this status repair.

Do not expand the roadmap.

Do not introduce a new release process.

Do not claim public release readiness.

## AGENTS.md

Preserve the current repository-wide authority and engineering instructions.

Do not rewrite AGENTS.md for this focused repair unless repository inspection finds a concrete contradiction with implemented behavior.

Do not add branch-management policy as part of this work.

## Required focused tests

Add or update focused tests covering all requirements below.

### Shared packet observation

- valid canonical task packet succeeds;
- valid canonical repair packet succeeds;
- packet path escape is rejected;
- symbolic-link packet is rejected;
- oversized packet is rejected before unbounded allocation;
- malformed UTF-8 is rejected;
- invalid JSON is rejected;
- wrong packet contract is rejected;
- packet identity mismatch is rejected;
- canonical packet hash mismatch is rejected;
- packet replacement during observation is rejected;
- packet size change during observation is rejected;
- observation performs no mutation.

### Task status

- valid task with no handoff reports none;
- prepared task reports prepared;
- confirmed task reports confirmed;
- stale session reports stale;
- delivery conflict reports the existing conflict state;
- missing canonical task record reports invalid;
- invalid task packet reports invalid;
- invalid task metadata reports invalid;
- task packet and metadata mismatch reports invalid;
- oversized task packet reports invalid;
- changed task packet during observation reports invalid;
- invalid task state does not instruct the operator to prepare a handoff;
- status reports no durable mutation.

### Repair status

- no repair requirement may report none;
- prepared current repair handoff reports prepared;
- confirmed current repair handoff reports confirmed;
- old generation reports stale;
- prior session reports stale;
- invalid repair directory reports invalid;
- invalid repair packet reports invalid;
- invalid repair metadata reports invalid;
- ambiguous current repair packet reports invalid;
- oversized current repair packet reports invalid;
- changed repair packet during observation reports invalid;
- invalid repair generation reports invalid;
- status performs no repair-control mutation.

### Public output

- human task invalid state is accurate and bounded;
- human repair invalid state is accurate and bounded;
- JSON task invalid state is accurate;
- JSON repair invalid state is accurate;
- proof flags remain false;
- mutation remains not_started;
- secrets do not appear;
- existing valid output remains compatible.

### Regression

- handoff preparation still works;
- handoff confirmation still works;
- exact replay still works;
- stale confirmation rejection still works;
- direct pipe delivery still works;
- repair-result handoff binding still works;
- repair-control stale session replacement still works;
- reconciliation still validates the dispatch binding;
- terminal handoff and status write no PTY bytes;
- installed package acceptance remains valid;
- installed dogfood remains valid.

## Naming and content restriction

Except for this requirement statement, unchanged historical or compatibility material, and formal GOAL headings, newly created filenames and newly written or substantially rewritten source, test, fixture, documentation, comments, diagnostics, durable records, and public output must not contain the words route、参考、学习、其他仓库名、mvp, temporary version numbers, or temporary phase, stage, milestone, and iteration labels.

Do not place the formal planning version in implementation filenames, directories, symbols, tests, comments, diagnostics, durable records, package output, or public command output.

Use stable responsibility-based product terminology.

## Explicit exclusions

Do not implement:

- a new handoff protocol;
- a new packet format;
- a new status command;
- a new local-control endpoint;
- a new mutation queue;
- a new durable store;
- automatic packet transfer;
- keyboard injection;
- clipboard automation;
- screen parsing;
- terminal output scraping;
- Agent receipt detection;
- Agent completion detection;
- Codex-specific production integration;
- structured Agent protocol integration;
- remote control;
- background daemon operation;
- new proof semantics;
- new evidence-admission semantics;
- new verdict or ledger semantics;
- new publication authority;
- release automation;
- branch-management automation.

## Validation

Run focused checks during implementation and the complete applicable local validation after final changes.

At minimum run repository commands for:

- focused handoff runtime and status tests;
- focused repair-control and repair-result regression tests;
- type checking;
- full automated test suite;
- production build;
- package archive verification;
- package import verification;
- isolated installed-package acceptance;
- installed workflow dogfood;
- both required benchmarks;
- repository structure guards;
- documentation guards;
- naming and content guards;
- git diff whitespace validation.

All required local commands must pass without test failures or implementation errors.

Investigate any transient failure.

Do not hide a failure by:

- adding arbitrary sleeps;
- broad deadline increases without evidence;
- silent retry;
- test skipping;
- weakened assertions;
- global concurrency reduction.

If a failure cannot be reproduced after focused investigation, report the exact original failure and the subsequent evidence.

Remote CI is separate from local completion.

Do not repeatedly poll GitHub.

## Manual native Codex smoke boundary

The Agent is not required to claim that the operator-run native Codex smoke was executed.

The implementation task must leave the repository ready for the operator to perform that smoke after the automated candidate passes.

The final report must state one of the following truthfully:

- the smoke was executed with its actual result;
- the smoke was not executed and remains an operator follow-up;
- a specific prerequisite was unavailable.

Do not state that manual packet transfer itself prevents the smoke. Manual transfer is the intended process.

Do not claim hands-on usability acceptance from automated tests.

## Final review

Inspect the complete diff for:

- duplicate packet readers;
- unbounded reads;
- adapter-owned canonical validation;
- missing versus invalid collapse;
- invalid state projected as none;
- invalid state projected as ordinary stale;
- inaccurate next operator action;
- read-time packet replacement;
- symbolic-link escape;
- packet identity mismatch;
- packet hash mismatch;
- mutation from status;
- PTY writes;
- repair-control semantic changes;
- local-control regression;
- proof authority leakage;
- secret exposure;
- documentation overclaim;
- stale smoke commands;
- package drift;
- unrelated refactoring;
- generated residue.

## Completion and commit

Completion requires the complete status observation and documentation correction.

Do not declare completion after changing only the adapter helper, only tests, or only documentation.

Before committing:

- run all required validation;
- review the complete diff;
- verify GOAL.md was not edited;
- verify working-tree, staged, and committed GOAL.md bytes;
- stage GOAL.md with every implementation, test, and documentation change;
- ensure no generated artifact, credential, local plan file, or unrelated file is staged.

Create one clear git commit containing the complete repair and exact GOAL.md.

A suitable commit message is:

fix: close handoff status observation gaps

The Agent is allowed to commit after all required checks pass.

Push and remote CI are not local completion requirements.

The final report must include:

- Done, Partial, or Blocked;
- actual commit identifier;
- confirmation that exact GOAL.md is committed;
- modified files and ownership;
- shared packet observation design;
- missing versus invalid semantics;
- task status behavior;
- repair status behavior;
- read-time change handling;
- public human and JSON behavior;
- proof and terminal authority preservation;
- documentation corrections;
- validation commands and results;
- transient failures and investigation;
- manual Codex smoke status stated accurately;
- push and remote CI status separately;
- remaining concrete limitations.

After this repair and operator acceptance, the v2.22 operator-handoff capability may be closed.
