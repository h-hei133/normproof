# Stable Repair Control Observation and Projection Consistency

## Objective

Complete the bounded repair-control foundation by making read-only observation stable under concurrent mutation, making repair-control state part of the shared durable projection, and preserving exact admission error provenance.

The implementation must remain fail-closed, deterministic, replayable, read-only at the supervisor observation boundary, and separate from proof truth.

## Required work

### Stable repair-control observation

Strengthen the existing read-only observation path without creating another restoration or locking system.

The observation must:

- discover at most one physically contained loop;
- inspect admission before restoration;
- capture the committed head before restoration;
- restore through the existing replay restoration capability;
- inspect admission again after restoration;
- capture the committed head again after restoration;
- rediscover the loop directory after restoration;
- confirm that the directory, loop identity, committed head, generation, sequence, and admission state remained stable;
- return repair_control_snapshot_changed when a concurrent change prevents a stable snapshot;
- remain read-only and never create, remove, retain, or modify admission or repair-control records.

Busy, recovery-required, invalid, ambiguous, uncontained, and unsupported durable states must continue to fail closed with their existing precise reasons.

Do not add a hidden retry loop. A changed snapshot must be reported explicitly.

### Shared durable projection

Make the shared durable process projector the single owner of repair-control projection.

The same canonical projection path must be used by:

- initial restoration before child spawn;
- live post-mutation finalization;
- session projection conversion;
- projection application;
- live and restored projection comparison;
- status rendering inputs.

The durable projection must include all current repair-control status fields:

- loop identity;
- committed sequence;
- active round number;
- state kind;
- stop reason;
- counters;
- immutable policy;
- admission state;
- restoration status.

Remove the separate attach-only projection behavior. After every existing run mutation, live status must reflect the latest stable repair-control snapshot or fail closed as durable-state-invalid.

Do not execute intents, initialize loops, commit transitions, create repair packets, send deliveries, or perform automatic advancement.

### Admission error provenance

Preserve creation, inspection, and retention failures as independent facts.

Requirements:

- creationError describes only exclusive marker creation failure;
- inspectionError describes only post-failure marker inspection failure;
- retentionError is present only when a retention operation was attempted and its result was not confirmed;
- inspectionError must never be copied into retentionError;
- the primary message must not erase the structured error fields.

### Structure and reuse

Reuse the existing:

- observation and replay restoration;
- committed-head loading and validation;
- admission inspection;
- durable process projector;
- session projection conversion and application;
- durable-state-invalid finalization;
- repair-control tests and fixtures.

Do not introduce a second state machine, storage layout, transaction mechanism, restoration framework, admission mechanism, or projection subsystem.

Keep runtime orchestration in runtime ownership and supervisor integration in adapter ownership. Preserve the established dependency direction.

## Tests

Add deterministic focused and negative tests covering at least:

- committed head changes during observation;
- a valid writer admission marker appears during observation;
- loop directory contents change during observation;
- loop identity changes during observation;
- a legal committed transition occurs during observation;
- unchanged observation succeeds;
- observation remains read-only;
- attach and post-mutation projection use the same fields and values;
- live and restored durable projections remain equal;
- every existing mutating control refreshes repair-control projection;
- projection observation failure marks durable state invalid and blocks further mutation;
- inspection failure is not duplicated into retentionError;
- retentionError appears only after a real failed retention attempt;
- existing busy, recovery-required, ambiguous, invalid, uncontained, and unsupported-state behavior remains unchanged.

Concurrency tests must use explicit synchronization or injected boundaries rather than timing assumptions.

## Documentation

Update only active current documentation that becomes inaccurate because of this work.

Do not rewrite archived plans, historical observations, compatibility records, or unrelated documentation.

The active documentation must continue to state that:

- repair-control observation is read-only;
- action intents are not executed;
- automatic bounded advancement is not implemented;
- supervisor process records are not proof evidence or proof truth;
- verdict and ledger remain owned by the proof kernel.

## Prohibited changes

Do not add:

- supervisor intent execution;
- manual transition advancement;
- automatic repair;
- automatic advancement;
- completion-claim intake;
- evidence admission;
- proof preview;
- final proof publication;
- new dependencies;
- new package scripts;
- public protocol changes;
- proof semantic changes;
- benchmark expectation changes.

## Validation

Run and report:

- focused tests for observation, admission, durable projection, restoration, and supervisor status;
- npm run typecheck;
- npm test;
- npm run benchmark:run;
- npm run benchmark:cross-domain;
- git diff --check;
- static dependency and scope audit.

Do not claim completion unless all required checks pass.

## Completion report

Report:

- status;
- modified files;
- implementation summary;
- focused and full checks;
- preserved compatibility;
- remaining risks;
- commit identifier.
