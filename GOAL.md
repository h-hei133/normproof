# Repository Structure Acceptance and CI Repair

## Objective

Complete the structural boundary refactor by restoring every current repository guard that was lost or weakened, correcting active structure documentation, and resolving the current CI failure.

This is a behavior-preserving acceptance task. Inspect the actual CI logs before changing code. Apply the smallest coherent fix and do not use the CI failure as permission for unrelated cleanup or product development.

## Required work

### Diagnose and repair CI

Inspect the failing GitHub Actions run and identify the exact failing job, command, test, assertion, generated file, or environment difference.

Reproduce the failure locally when possible.

Fix the underlying cause rather than weakening, skipping, deleting, or conditionally bypassing a valid check.

Do not change benchmark expectations, test totals, package scripts, workflow semantics, or runtime behavior unless the existing repository contract proves they are incorrect.

Record the CI root cause and the exact fix in the completion report.

### Restore adapter mutation boundaries

Restore executable guards proving that adapter source cannot:

- call initializeRepairControlLoop;
- call commitRepairControlTransition;
- invoke transitionRepairControl;
- create repair-control transition records;
- construct arbitrary repair-control events;
- import repair-control commit, transition, store, records, admission, layout, binding, measurements, settlement, model, or internal identity modules;
- interpret durable transition records;
- decide the next repair-control workflow state.

Adapters may consume only the stable repair-control facade operations and types explicitly required for observation and projection.

Do not remove complete initialization or transition commit from the runtime facade merely to satisfy adapter guards. These operations remain runtime capabilities for future runtime-owned orchestration.

### Tighten the stable repair-control facade guard

Keep the current explicit root exports.

Add source-level tests proving the root facade does not export:

- RepairControlEvent;
- RepairControlState;
- RepairControlActionIntent;
- RepairControlTransitionRecord;
- RepairControlCommittedHead;
- transitionRepairControl;
- transition-record construction;
- low-level admission, layout, binding, measurement, settlement, or commit internals.

Runtime value-export checks alone are insufficient because type exports are erased.

Do not add another facade or abstraction layer.

### Restore current layout guards

Restore the current structural assertions that were removed during test separation:

- src/contracts root contains only index.ts;
- src/engine root contains only index.ts;
- src/engine/proof root contains its approved current files;
- src/adapters/pi-shadow has no root TypeScript files;
- test/engine has no root TypeScript files;
- benchmark root and cross-domain generated file inventories remain exact;
- top-level source and test directory inventories remain exact;
- existing flat-directory limits remain enforced.

Keep these checks in test/structure.test.ts.

### Restore documentation and archive guards

In the focused documentation test, restore assertions for:

- the complete active hierarchy in docs/DOCS_STATUS.md;
- compatibility, research, and implementation-history paths;
- obsolete package manifests resolving all listed files;
- removed former active directories remaining absent;
- structure history remaining discoverable from the implementation-history index.

Move or restore assertions without duplicating ownership across test files.

### Restore proof-boundary coverage

Ensure the process-record proof-artifact naming guard covers all current process-record owners, including:

- agent task;
- checkpoint;
- verification;
- Gate;
- repair;
- delivery;
- repair-result and reconciliation;
- repair-control;
- run-record storage.

These areas must not name verdict.json or ledger.json as owned outputs.

Keep adapters prohibited from writing proof artifacts or deciding proof truth.

### Complete active structure truth

Update STRUCTURE.md so its current flat-directory exceptions are explicit and match executable tests:

- src/contracts/proof/project-development-feedback with limit 9;
- src/runtime/agent-delivery with limit 9;
- src/runtime/repair-control with limit 15.

Restore all currently supported stable artifact names, including:

- evidence/verification-runs.json;
- repair-plan.json;
- test/benchmark/summary.json;
- test/benchmark/report.md;
- test/benchmark/cross-domain/summary.json;
- test/benchmark/cross-domain/report.md.

Do not restore historical cleanup narratives to the active document.

### Clean the refactor residue

Rename the broad guard test so its file name accurately reflects repository-wide boundary ownership.

Consolidate duplicate imports introduced by the previous facade refactor.

Do not rename unrelated files or apply broad formatting changes.

The final test ownership must remain:

- test/structure.test.ts for current layout;
- one focused test under test/docs for documentation and history;
- one focused test under test/guard for naming, dependency, proof, facade, and adapter boundaries.

Do not add additional governance test files.

## Product boundaries

Do not add or modify:

- Supervisor commands;
- repair-control initialization commands;
- manual advancement;
- event derivation;
- intent settlement;
- intent execution;
- automatic repair;
- automatic advancement;
- completion claims;
- proof preview;
- final proof;
- state-machine behavior;
- storage layouts;
- admission;
- restoration;
- observation;
- process-record contracts;
- public proof contracts;
- dependencies;
- package scripts;
- benchmark expectations.

No product behavior may change.

## Scope control

Every change must directly restore a lost boundary, correct current structure truth, clean import residue, or fix the observed CI failure.

Do not recreate existing validators, readers, storage, transition, projection, testing, or documentation mechanisms.

Prefer moving and strengthening existing assertions over introducing new helpers.

## Validation

Run:

- the previously failing CI command locally;
- focused structure tests;
- focused documentation tests;
- focused repository-boundary tests;
- focused repair-control facade tests;
- npm run typecheck;
- npm test;
- npm run benchmark:run;
- npm run benchmark:cross-domain;
- git diff --check;
- git diff --cached --check.

Inspect the final GitHub Actions result after pushing when access is available.

Audit the final diff and confirm:

- the CI root cause is fixed;
- no valid test was weakened or skipped;
- all lost current guards are restored;
- no assertions are unnecessarily duplicated;
- adapter transition authority remains prohibited;
- facade type and value exports are locked;
- active structure documentation matches executable truth;
- no product behavior changed;
- no new framework or subsystem was introduced;
- the worktree is clean after commit.

GOAL.md may be committed with the changes.

After every required check passes, commit and report the CI root cause, modified files, restored guards, documentation corrections, validation results, complexity audit, remaining risks, and commit identifier.
