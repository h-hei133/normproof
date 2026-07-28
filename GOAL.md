# Installed Workflow Dogfood

## Objective

Prove that one inspected package archive can complete a realistic Supervisor workflow through the installed np executable, survive fresh-process restart, recover recognized publication uncertainty, and remain fail closed for unsafe residual state.

The automated dogfood must use the stable installed command as a user would. It must not rely on repository source execution, package deep imports, direct calls to Supervisor internals, or manual edits to normal durable records.

Also provide one concise human acceptance checklist for a later hands-on usability pass. Human execution is not required before this implementation is committed.

## Installed Artifact Identity

Use one package archive for every automated scenario in this task.

Required behavior:

1. Build once through the existing product build.
2. Create and inspect one archive through the existing package boundary.
3. Compute and retain its SHA-256 identity.
4. Install that exact archive into one isolated consumer environment.
5. Use only the generated node_modules/.bin/np executable.
6. Do not rebuild, repack, reinstall, or switch executable between the main workflow, restart, recovery, and unsafe-state scenarios.
7. Record the commit identity, archive identity, Node and npm details, operating system, executable path, and installed package metadata in the dogfood summary.
8. Keep generated archives, installations, workspaces, logs, and summaries outside the repository and remove them after completion.

Reuse the existing package acceptance support. Extract only the smallest shared installed-package helper if direct reuse is impossible. Do not copy archive, installation, process-group, timeout, or cleanup foundations into another large implementation.

## File Placement

Prefer a focused structure such as:

- test/dogfood/installed-workflow-acceptance.ts
- test/dogfood/installed-workflow-agent.ts only when a dedicated deterministic child is necessary
- docs/dogfood/installed-workflow.md

Add one package script named test:dogfood.

Keep package preparation support under the existing package test area. Do not create a general end-to-end framework, general agent simulator, or second Supervisor harness.

## Main Installed Workflow

Create a fresh temporary git workspace and a real task manifest whose verification command checks an observable workspace result.

Drive a deterministic child process through installed np attach. The child represents a bounded external agent and may modify only ordinary workspace files and its own structured response files.

The child must not:

- import NormProof package modules;
- write under the durable run directory;
- construct proof, ledger, publication, lease, session, admission, checkpoint, or repair-control records;
- infer success from command exit alone;
- receive hidden authority or identities from test-only environment variables.

The workflow must use the existing Supervisor commands and current runtime semantics. Inspect the actual command names and prerequisites before implementation; do not add aliases or new commands for the test.

Exercise one continuous workflow containing:

1. fresh installed attach;
2. initial status inspection;
3. explicit task delivery;
4. bounded child work producing an intentionally incomplete result;
5. checkpoint and required verification;
6. one real failed gate or repair-required state;
7. repair preparation and explicit repair delivery;
8. child correction and structured repair result;
9. repair-result intake and reconciliation;
10. fresh successful verification;
11. final candidate observation;
12. one candidate-bound completion claim produced from information legitimately available to the child or stable command;
13. completion-claim intake;
14. evidence admission;
15. controlled proof preview;
16. sealed proof publication;
17. controlled exit.

Use deterministic barriers and stable machine output. Do not use arbitrary sleep to decide when a command or child action has completed.

The workflow must prove that:

- task and repair packets are delivered only through existing Supervisor delivery;
- the child cannot create proof authority;
- failed verification does not become completion;
- repair result and completion claim remain process records;
- admission does not itself create proof truth;
- preview is read only;
- publication authority appears only after the existing sealed publication path succeeds;
- durable mutation reporting and operator guidance match the actual result;
- the final session lease is removed;
- the child and all descendants are reaped.

## Fresh Restart

After successful publication, start a new installed np process against the same workspace and manifest.

The new process must:

- use the same installed executable and archive identity;
- have a different process identity;
- restore state only from durable records;
- suppress ordinary child startup when terminal publication state requires it;
- report the same publication candidate, input, commit, artifact, run, and authority identities;
- report valid settled proof authority;
- expose no recovery requirement;
- allow controlled status inspection and exit;
- remove its session lease.

Do not pass in-memory state, handles, maps, callbacks, or objects from the first process to the restarted process.

## Recognized Publication Recovery

Add one separate bounded recovery scenario using the same installed package.

Repository test support may prepare admitted inputs and may create one recognized publication durability interruption at an existing explicit real-file-operation boundary. It must not perform recovery or final inspection for the installed command.

Required sequence:

1. prepare eligible durable inputs;
2. enter installed publication;
3. interrupt at one existing recognized durability boundary;
4. terminate the publisher after the explicit boundary event;
5. start a fresh installed np process;
6. inspect recovery-required status;
7. invoke the existing publication recovery command;
8. inspect the resulting settled authority;
9. exit and verify lease and process cleanup.

Recovery must use the installed Supervisor command and existing recovery implementation. Do not construct current authority, settlement, operator guidance, or recovered publication in the test.

## Unsafe Residual State

Add one narrow fail-closed scenario for an invalid, conflicting, or changing publication residual already recognized by the existing lifecycle inspection.

Use existing focused test support where possible.

The installed command must demonstrate:

- no proof authority;
- no speculative publication or recovery;
- mutation blocking when required by the existing lifecycle contract;
- stable diagnostic reason;
- operator guidance requiring inspection or isolation;
- no durable mutation from status inspection;
- no child startup when the restored state forbids it;
- controlled exit and lease cleanup.

Do not expand this into a complete corruption, crash, or concurrency matrix.

## Stable Output and Evidence Summary

Drive automation from the installed stable machine output.

The runner may read ordinary child-produced response files and final durable artifacts for assertion, but it must not use internal package imports or repository source modules to interpret command results.

Emit one final JSON summary to stdout containing only bounded acceptance evidence, including:

- archive SHA-256;
- commit identity;
- environment details;
- installed executable identity;
- completed scenario names;
- process restart evidence;
- verification and repair outcome;
- publication and recovery outcomes;
- final proof-authority state;
- lease and process cleanup results;
- deprecation result;
- duration and bounded resource observations.

The summary is test and release process evidence only. It is not proof evidence, ledger content, verdict authority, or final proof truth.

Do not commit machine-specific run output.

## Resource and Repetition Checks

Within the same dogfood invocation, perform a small bounded repetition of clean installed attach and controlled exit.

Confirm:

- no stale session lease;
- no surviving child or descendant;
- no duplicate signal owner;
- no unhandled rejection;
- no incomplete JSON line;
- no production FileHandle warning;
- no unexplained product deprecation warning;
- no repository working-tree change;
- no package archive or installation residue.

Keep repetition small and deterministic. Do not create a stress or soak framework.

## Human Acceptance Checklist

Update docs/dogfood/installed-workflow.md with a short hands-on procedure for a user to run after automation passes.

The checklist must cover:

- creating one local archive and isolated installation;
- invoking installed np attach with a real agent command;
- status inspection;
- task delivery;
- bounded advancement;
- final observation;
- admission;
- preview;
- publication;
- controlled exit;
- fresh reattach;
- checking whether output and operator guidance are understandable.

The human checklist must ask the user to note:

- confusing command names;
- unclear next actions;
- excessive or missing output;
- ambiguity between child input and Supervisor commands;
- uncertainty about publication authority;
- unexpected shutdown behavior;
- restart state that conflicts with user expectations.

Do not ask the human to inspect hashes, manually edit durable records, or decide proof authority from filesystem presence.

## Continuous Integration

Extend the existing workflow and add npm run test:dogfood after the package acceptance gates.

Keep the existing typecheck, tests, build, archive, import, installed-package, benchmark, and clean-tree gates.

The dogfood command must:

- run on the current Linux and Node environment;
- use the same local script in CI and developer execution;
- have bounded deadlines;
- clean all processes and temporary resources;
- fail with useful captured output;
- leave the tracked and untracked repository state clean.

Do not add another workflow.

## Documentation

Update existing package and Supervisor documentation only where needed to describe:

- the automated installed workflow command;
- what it proves;
- the human acceptance procedure;
- installed artifact identity;
- restart and publication recovery behavior;
- known platform and interaction limitations.

Do not claim registry availability, public release readiness, cross-platform support, autonomous proof authority, or completed human acceptance.

## Scope Control

Do not implement:

- registry publication;
- removal of private package protection;
- package naming or metadata release changes;
- a public package SDK;
- new Supervisor commands;
- new stable output events;
- new exit statuses;
- new agent integration architecture;
- database storage;
- self-hosting;
- additional platform support;
- publication or recovery redesign;
- proof, ledger, admission, repair-control, or lifecycle semantic changes;
- complete adversarial, crash, concurrency, stress, or timing coverage.

When dogfood reveals a real product correctness or cleanup defect, add one focused regression and apply the smallest correction.

## Validation

Run:

- npm run typecheck
- npm test
- npm run build
- npm run verify:package-archive
- npm run verify:package-imports
- npm run test:package
- npm run test:dogfood
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Confirm the updated remote workflow passes after push.

Review the final diff for:

- source execution replacing the installed executable;
- multiple archives or installations used by one dogfood run;
- package deep imports;
- direct normal-flow durable record construction;
- fixtures performing product commands;
- hidden authority passed to the child;
- duplicated package or process infrastructure;
- arbitrary timing waits;
- proof authority inferred before publication;
- restart inheriting process memory;
- stale leases or unreaped descendants;
- committed machine-specific output;
- new product behavior added solely to satisfy dogfood.
