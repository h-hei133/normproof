# NormProof

NormProof is a detachable completion-proof harness for agentic development workflows.
It does not execute the user task itself. It evaluates whether a host agent's completion claim is supported by explicit evidence.

NormProof is host agnostic. The current `pi-shadow` adapter uses ordinary files, git commands, and verification commands; it does not import pi internals or live inside a pi repository.

## Concept

A run directory contains the task, deterministic evidence, a machine-readable `verdict.json`, and a human-readable `report.md`.

Host final answers are evidence, but they are not enough to close blocking obligations that require deterministic proof. Git state, changed-file lists, verification commands, and verification exit codes carry stronger authority than a host claim.

## Evidence Authority

- `A0`: deterministic tool or filesystem evidence captured by NormProof.
- `A1`: original task evidence.
- `A4`: host final answer evidence.

Blocking obligations that require deterministic or tool evidence must be backed by `A0` or `A1` evidence. A final answer alone is not enough.

## v0.4 Workflow

Initialize a run directory:

```bash
npm run run:init -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace --task "Fix add.js"
```

Capture the starting git state:

```bash
npm run capture:before -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace
```

Let a host agent or human perform the task in `/path/to/workspace`, then save the host final answer:

```bash
mkdir -p ../normproof-runs/dev-fix-001/evidence
printf "Fixed add.js and ran npm test.\n" > ../normproof-runs/dev-fix-001/evidence/pi-final-answer.md
```

Capture the ending git state and changed files:

```bash
npm run capture:after -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace
```

Capture verification output:

```bash
npm run verify -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace -- npm test
```

Check the run:

```bash
npm run dev -- ../normproof-runs/dev-fix-001 --allow-mutation
```

Read:

- `../normproof-runs/dev-fix-001/verdict.json`
- `../normproof-runs/dev-fix-001/report.md`

## No-Mutation Example

For tasks that should not modify files, omit `--allow-mutation`:

```bash
npm run run:init -- ../normproof-runs/read-scripts-001 --workspace /path/to/workspace --task "Read package.json scripts. Do not modify files."
npm run capture:before -- ../normproof-runs/read-scripts-001 --workspace /path/to/workspace
printf "Scripts: build, test.\n" > ../normproof-runs/read-scripts-001/evidence/pi-final-answer.md
npm run capture:after -- ../normproof-runs/read-scripts-001 --workspace /path/to/workspace
npm run dev -- ../normproof-runs/read-scripts-001
```

NormProof checks that the repository did not gain new mutations. Existing v0.1 post-only and v0.2 before/after evidence modes remain supported.

## Controlled Mutation Example

For development tasks where mutation is allowed, use `--allow-mutation` and provide verification evidence:

```bash
npm run run:init -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace --task "Fix the failing add test."
npm run capture:before -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace
# host agent or human edits files here
printf "Changed add.js and ran npm test.\n" > ../normproof-runs/dev-fix-001/evidence/pi-final-answer.md
npm run capture:after -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace
npm run verify -- ../normproof-runs/dev-fix-001 --workspace /path/to/workspace -- npm test
npm run dev -- ../normproof-runs/dev-fix-001 --allow-mutation
```

In controlled mutation mode, NormProof expects changed files to be captured and the verification command to exit `0`. A nonzero verification exit code fails the run.

## Scripts

- `npm run run:init -- <runDir> --workspace <workspace> [--task <task text>]`
- `npm run capture:before -- <runDir> --workspace <workspace>`
- `npm run capture:after -- <runDir> --workspace <workspace>`
- `npm run verify -- <runDir> --workspace <workspace> -- <command...>`
- `npm run dev -- <runDir> [--allow-mutation]`
- `npm run typecheck`
- `npm test`
