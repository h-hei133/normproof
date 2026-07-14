# Bounded Repair Control Foundation Final Acceptance

## Objective

Complete the final acceptance of the bounded repair-control foundation and close the current product stage.

This task is an acceptance closeout. Do not expand product capability, introduce new abstractions, redesign existing mechanisms, or perform broad cleanup. Prefer the smallest change that proves the existing implementation satisfies its stated requirements.

## Required work

### Complete stable observation coverage

Add deterministic tests for mutations occurring at the existing after-restoration observation boundary.

Cover at least:

- a committed transition after restoration;
- an admission marker appearing after restoration;
- durable directory or record content changing after restoration.

Each case must return repair_control_snapshot_changed, preserve the external mutation, and prove that observation itself performs no writes.

Reuse the existing observation boundary injection. Do not add another synchronization system, retry loop, snapshot format, digest format, storage index, lock, transaction, or restoration mechanism.

### Complete mutation projection coverage

Add a table-driven acceptance test proving that every existing run-mutating supervisor control passes through the shared durable projector and refreshes repair-control fields.

Cover the existing mutation-producing branches for:

- checkpoint;
- verification;
- Gate evaluation;
- repair packet creation;
- task delivery;
- repair delivery;
- repair-result intake;
- successful reconciliation;
- recorded reconciliation attempt;
- failed, blocked, and unknown outcomes that may leave durable records.

The test must prove that:

- the shared projector is used;
- repair-control fields are refreshed from canonical durable state;
- projection failure marks durable state invalid;
- later mutations are blocked;
- the last validated projection is retained;
- status and exit remain available;
- no proof artifacts are written.

Prefer shared fixtures and a compact test matrix. Do not create one large duplicate fixture for every command.

### Close active product truth

Update only active current documentation needed to record completion.

In the designated compact product planning table:

- mark the bounded repair-control foundation as completed;
- remove internal closeout entries from the active product line;
- record the next planned capabilities as manual generation-bound supervisor advancement, durable intent settlement, controlled intent execution, automatic bounded repair advancement, and completion-claim intake.

Internal closeout history may remain in existing historical material. Do not rewrite archive, compatibility, research, dogfood, or completed implementation records.

Ensure active documentation accurately states:

- stable repair-control observation is implemented;
- live and restored state use one durable projector;
- action intents are emitted but not executed;
- manual and automatic advancement are not implemented;
- completion claims and proof publication are not implemented;
- process records are not proof evidence or proof truth;
- verdict and ledger remain owned by the proof kernel.

### Scope and complexity control

Do not add product behavior.

Do not add:

- manual transition commands;
- automatic advancement;
- intent settlement;
- intent execution;
- automatic repair;
- new process-record types;
- new public contracts;
- new storage layouts;
- new dependencies;
- new package scripts;
- new architecture layers;
- new generic frameworks;
- new compatibility surfaces;
- performance redesign;
- unrelated refactoring.

Do not split files merely to reduce line count. Do not move files unless an existing ownership violation makes the task impossible.

Do not change the current full-content stable observation algorithm during this closeout. Record any performance concern only in the final report as a future risk, without implementing a new optimization mechanism.

Every changed line must directly satisfy one of the acceptance requirements above.

## Naming and content discipline

Outside the designated product planning table and preserved historical text, new or modified file names, identifiers, tests, comments, and active documentation must not contain:

- route;
- 参考;
- 学习;
- names of unrelated repositories;
- mvp;
- temporary version or milestone wording.

Use stable capability and ownership names.

## Validation

Run:

- focused observation tests;
- focused durable projection and finalizer tests;
- focused supervisor mutation tests;
- documentation and structure tests;
- npm run typecheck;
- npm test;
- npm run benchmark:run;
- npm run benchmark:cross-domain;
- git diff --check;
- git diff --cached --check.

Audit the final diff and confirm:

- every change maps to an explicit requirement;
- no later capability was implemented;
- no duplicate mechanism was introduced;
- no unnecessary file was created;
- active product truth is consistent;
- the worktree is clean after commit.

Do not report completion when any acceptance item is missing.

## Completion

GOAL.md may be committed with the implementation.

After all checks pass, commit the complete closeout and report:

- modified files;
- acceptance requirements satisfied;
- validation results;
- complexity audit;
- remaining non-blocking risks;
- commit identifier.
