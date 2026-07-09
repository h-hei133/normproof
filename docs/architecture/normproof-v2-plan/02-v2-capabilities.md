# NormProof v2 Capabilities

## Completion bar

The v2 line is complete when NormProof can support a real terminal-agent development session without manual JSON handoff.

A complete v2 run should support this sequence:

1. Start a supervised agent session.
2. Send a task packet to the agent.
3. Let the agent work in its normal terminal session.
4. Create a checkpoint after a work turn or user command.
5. Capture changed files, diff pointer, workspace revision, and allowed-path status.
6. Run allowed verification commands.
7. Store command text, exit code, bounded output pointers, and hashes.
8. Build a gate result from proof obligations and evidence pointers.
9. Produce a JSON repair packet if evidence is missing or a boundary is violated.
10. Send the repair packet to the agent.
11. Detect stale repair packets when the workspace has changed.
12. Run at least one repair cycle.
13. Finalize with `verdict.json` and `ledger.json`.

## Initial domains

The v2 line should focus on development work first.

Priority order:

1. Project development
2. Software development
3. Database development

Other domains should wait until NormProof can develop itself through the v2 supervisor.

## Project development expectations

Project development should cover:

- task manifest exists;
- allowed mutation paths are declared;
- changed files evidence exists;
- diff evidence exists;
- required docs or tests are updated;
- verification evidence exists when required;
- final proof is separate from preview metadata.

## Software development expectations

Software development should cover:

- changed files;
- diff pointer;
- allowed paths;
- forbidden paths;
- typecheck result;
- test result;
- dependency change approval when package files change;
- public API change summary and test evidence when needed.

## Database development expectations

Database development should cover:

- migration file evidence;
- schema diff pointer;
- migration command result;
- rollback plan when required;
- destructive change approval when required;
- database test result;
- no production credential access.

## Success signal

The first strong success signal is not broad domain coverage. It is a real NormProof self-development task completed through the v2 supervisor with checkpoint, gate, repair, and final proof.
