# Documentation Truth Closeout

This is a documentation maintenance task and must not be registered as a product release.

GOAL.md is immutable task input.
Do not edit GOAL.md after work begins.
Keep the change focused.
Commit only after all checks pass.

## Objective

Close the remaining documentation truth gaps left by the previous reorganization.

The final documentation must preserve:

- one clear active hierarchy
- accurate current implementation facts
- an explicit compact product version line
- immutable historical observations
- valid research indexes
- clean separation between current, compatibility, research, and archive material

Code, contracts, and tests remain executable truth.

## Development restrictions

Do not introduce the following wording into new file names, new directories, active documentation prose, test names, or new identifiers:

- route
- 参考
- 学习
- names of unrelated repositories
- mvp
- temporary version or milestone labels

GOAL.md, archived historical text, existing contract names, existing release records, and the designated product planning table are exempt.

Version numbers may appear only in the compact product planning table and preserved historical material.

Use stable capability and ownership names.
Do not create temporary notes, inventories, drafts, migration files, or new documentation frameworks.

## Boundaries

- Do not change runtime behavior.
- Do not change public contracts.
- Do not change packet or process-record shapes.
- Do not change proof semantics.
- Do not change package scripts or dependencies.
- Do not change benchmark expectations.
- Do not rewrite dogfood observations.
- Do not rewrite completed implementation plans to use current paths.
- Do not delete unique historical material.
- Use git moves for any remaining relocation.
- Reuse existing documentation and structure tests.

## Allowed changes

- GOAL.md only as immutable input
- README.md
- STRUCTURE.md
- docs/**
- test/docs/**
- test/structure.test.ts
- focused documentation contract tests

## Required work

### Correct active truth

Fix the active protocol documentation so packet names exactly match the exported contract constants, including checkpoint and observation packet names.

Correct README evidence wording:

- host final answers are low-authority claim evidence
- they can prove that a host answered
- they cannot prove task completion
- they cannot replace required deterministic or trusted task-source evidence

Correct the product definition so unimplemented repair-loop behavior is not presented as an existing product identity.

Change implemented source and test ownership in the boundaries document from planned ownership to current ownership.
Keep genuinely unimplemented paths clearly marked as planned.

### Restore the compact product version line

Restore a concise product planning table that records:

- v2.8 controlled packet delivery completed
- v2.8.1 delivery consistency closeout completed
- v2.8.2 delivery lifecycle settlement completed
- v2.8.3 settlement regression closeout completed
- v2.9 repair result intake and single reconciliation next
- v2.10 bounded repair loop planned
- v2.11 completion claim and proof preview planned
- v2.12 final proof planned

Do not restore expanded descriptions of old completed stages.
Do not place these version labels outside the designated planning section and preserved history.

### Preserve historical truth

Restore original paths and wording inside dogfood records and archived implementation plans where the previous cleanup replaced historical paths with current relocated paths.

Historical records must describe what existed at the time.

Add short relocation notes only in archive or history navigation files.
Do not alter recorded commands, run ids, hashes, allowed paths, outcomes, limitations, or verification claims.

### Repair research navigation

Make every research README list only files that actually exist in its own directory.

Use real Markdown links rather than plain file-name text.

Move obsolete execution roadmaps out of durable research and into the existing obsolete planning archive, including old staged implementation roadmaps and concrete execution plans.

Keep durable research focused on:

- proof obligations
- evidence authority
- host-neutral positioning
- gate, evaluation, trace, and replay
- safety and governance
- norm evolution
- domain constraints
- context and token cost principles

Do not preserve obsolete commands or implementation stages as current research guidance.

### Finish active document separation

Shorten STRUCTURE.md so it primarily owns:

- directory purpose
- dependency direction
- public artifact names
- stable structure rules

Move or remove detailed historical product-chain narratives that already exist in compatibility or archive material.

Shorten current-implementation-system-map.md so it primarily owns:

- currently implemented capabilities
- capability owners
- proof and process-record boundaries
- current not-implemented capabilities

Detailed compatibility contract chains, old implementation history, long test inventories, and old release narratives must live in compatibility or archive material rather than the active current map.

Do not lose facts required to maintain existing compatibility code.

### Clarify the active task entry

Keep docs/DOCS_STATUS.md accurate:

- GOAL.md is the current task input only while it describes the current repository task
- completed task files must not be treated as permanent implementation truth
- code, contracts, tests, active architecture, and runbooks remain the sources for current behavior

This GOAL is the active task during this cleanup.
Do not describe the completed delivery closeout as the current task.

### Strengthen tests

Add focused regression checks that verify:

- active protocol packet names equal exported contract constants
- the compact product version line remains present
- research README links resolve to files in their own directories
- obsolete roadmaps are not under durable research
- historical dogfood paths remain the original observed paths
- active product documentation does not claim the repair loop is implemented
- README preserves the A4 claim-evidence boundary
- active indexes and retained manifests resolve
- current architecture documents do not contain the removed long compatibility chain sections

Prefer importing contract constants over copying packet strings into tests.

## Final validation

Run:

- npm run typecheck
- npm test -- test/docs/
- npm test -- test/contracts/current-implementation-system-map.test.ts
- npm test -- test/contracts/project-development-feedback-capability-map.test.ts
- npm test -- test/contracts/project-development-feedback-contract-architecture-cleanup.test.ts
- npm test -- test/structure.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Before committing, confirm:

- active documentation matches current contracts and code
- the compact product version line is restored
- historical records preserve their original observations
- research indexes contain no missing files
- obsolete roadmaps are archived
- STRUCTURE.md and the current implementation map are materially shorter and more focused
- compatibility detail remains discoverable
- all links and manifests resolve
- no runtime, contract, proof, script, dependency, or benchmark behavior changed
- GOAL.md remained unchanged
- the task was not assigned a new product version

Commit all completed changes after every check passes.
