# GOAL v0.5: Task Manifest and Run Metadata

## Mission

Implement NormProof v0.5: Task Manifest and Run Metadata.

NormProof is a detachable completion-proof harness. It does not execute host tasks itself. It evaluates whether a host agent completion claim is supported by explicit evidence.

This GOAL only covers v0.5. Do not implement norm packs, pi advisory mode, pi blocking mode, token routing, or UI.

## Current state

The project already supports:

- v0.1 post-only completion proof
- v0.2 before and after git evidence proof
- v0.3 controlled mutation proof
- v0.4 repeatable shadow-run harness
- run:init
- capture before and after
- verify command capture
- check-run
- verdict.json
- report.md

Existing behavior must remain compatible.

## Target milestone

Introduce a task manifest so run configuration is explicit, reusable, and machine-readable.

The manifest should reduce reliance on scattered CLI flags.

A run should be able to declare:

- task id
- task title or goal
- workspace
- whether mutation is allowed
- expected verification commands
- allowed paths
- forbidden paths
- mode, such as no-mutation or software-dev

Use JSON for v0.5 to avoid adding a YAML dependency.

Preferred file name:

task.json

## Required manifest shape

Add support for task.json with a shape similar to:

{
  "version": "0.5",
  "taskId": "dev-fix-001",
  "mode": "software-dev",
  "goal": "Fix add bug and verify with npm test",
  "workspace": "../normproof-fixtures/tiny-js",
  "allowsMutation": true,
  "verification": {
    "required": true,
    "commands": [
      ["npm", "test"]
    ]
  },
  "constraints": {
    "allowedPaths": ["src/**", "test/**"],
    "forbiddenPaths": ["node_modules/**", "package-lock.json"]
  }
}

Keep the schema simple. Do not add a schema validation library unless necessary.

## Required implementation

### 1. Manifest types

Add typed manifest support in core or a shared module.

Include:

- TaskManifest
- VerificationCommand
- TaskMode
- path constraints

Add parsing with helpful errors.

### 2. run:init manifest support

Extend run:init so it can create task.json.

It should support current CLI usage and add manifest-aware behavior.

Suggested support:

npm run run:init -- <runDir> --workspace <workspace> --task "..." --mode software-dev --allow-mutation --verify npm test

The initialized run should contain:

- task.md
- task.json
- run-metadata.json
- evidence directory

Do not break old run:init behavior.

### 3. check-run manifest support

check-run should read task.json when present.

If task.json exists:

- taskAllowsMutation should come from allowsMutation
- workspace should be available from manifest metadata when needed
- package scripts obligations should not be required for software-dev unless package-scripts evidence exists
- command line flag --allow-mutation may still override or remain as backward-compatible fallback

Document the precedence clearly.

Recommended precedence:

1. explicit CLI flag
2. task.json
3. legacy default behavior

### 4. verification command ergonomics

Add a helper or command that can run verification commands declared in task.json.

Suggested command:

npm run verify:manifest -- <runDir>

It should:

- read task.json
- use workspace from task.json
- run the first verification command for v0.5
- write verification-command.txt
- write verification-output.txt
- write verification-exit-code.txt

Do not remove the existing verify command.

### 5. Path constraints v0.5

Implement only basic reporting for allowedPaths and forbiddenPaths.

Do not enforce complex glob semantics yet unless simple and well-tested.

At minimum:

- include constraints in task.json
- include them in report.md
- add a TODO or explicit limitation in README

Do not claim path constraints are fully enforced unless they are actually enforced and tested.

### 6. Documentation

Update README with:

- task.json example
- v0.5 manifest workflow
- legacy CLI workflow still supported
- precedence rules
- limitation of path constraints in v0.5
- no pi internals boundary

### 7. Tests

Add or update tests for:

- parsing valid task.json
- invalid task.json gives useful error
- run:init creates task.json
- check-run uses allowsMutation from task.json
- CLI --allow-mutation compatibility still works
- verify:manifest captures verification evidence
- report.md includes manifest summary when present
- v0.1 to v0.4 regression tests still pass

## Forbidden changes

Do not move NormProof into the pi repository.

Do not import pi internal modules.

Do not implement pi extension, advisory mode, or blocking mode.

Do not implement norm-pack schema extraction.

Do not implement token router or context budget logic.

Do not add a database, web server, UI framework, or external service dependency.

Do not delete v0.1, v0.2, v0.3, or v0.4 tests.

Do not weaken obligations to force a proven verdict.

Do not treat final answers as deterministic evidence.

Do not make report.md the source of truth. verdict.json remains the source of truth.

## Required commands

Run:

- npm run typecheck
- npm test
- git diff --check

Also run at least one manual manifest workflow:

- run:init with task.json generation
- capture before
- modify a tiny fixture
- capture after
- verify:manifest
- check-run without --allow-mutation, relying on task.json
- confirm verdict.json is proven
- confirm report.md exists

## Completion criteria

The task is complete only if:

- typecheck passes
- tests pass
- git diff --check passes
- task.json is created by run:init
- check-run can use task.json allowsMutation
- verify:manifest works
- old verify and old --allow-mutation still work
- v0.1 to v0.4 behavior remains compatible
- README documents v0.5

## Stop conditions

Stop and report Partial or Blocked if:

- tests cannot pass
- typecheck cannot pass
- v0.5 requires v0.6 norm-pack work
- implementation requires pi internals
- requirements conflict with AGENTS.md

Do not silently weaken proof semantics.

## Final response format

Return:

Status: Done, Partial, or Blocked

Modified files:
- list files

Commands run:
- command and result

Implemented:
- concise summary

Compatibility:
- state whether v0.1 to v0.4 behavior is preserved

Manual scenarios:
- list scenarios run

Remaining risks:
- list risks

Next recommended GOAL:
- one short recommendation
