Project Milestone: v0.22 - Public Sidecar CLI and File Run Contract

1. Purpose

v0.22 must make NormProof callable by an external host through a stable file contract.

CLI means Command Line Interface.

JSON means JavaScript Object Notation.

The goal is a public sidecar command that reads sidecar input from a file, writes the full artifact set to an output directory, and preserves all proof semantics.

This is a productization milestone.

Do not add a new domain.

Do not build an agent loop.

Do not change proof semantics.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- a public sidecar CLI command exists
- the command reads sidecar input JSON from a file
- the command writes all sidecar artifacts to an output directory
- the command uses the v0.21.2 sidecar contract
- the command validates input before running
- the command validates generated sidecar output
- the command writes context-bundle.json
- the command writes a machine readable run result JSON
- the command has deterministic exit behavior
- not_proven is treated as a valid proof result, not a CLI crash
- contract or runtime errors are reported separately from proof verdicts
- README documents usage, inputs, outputs, exit behavior, and compatibility
- existing runtime sidecar behavior remains compatible
- benchmark can still run unchanged or through a clearly isolated path
- all required checks pass

3. CLI Contract

Add a public command with stable behavior.

The command must accept:

- input sidecar JSON file path
- output directory path

The command must not require a host adapter.

The command must not require internal runtime imports from callers.

The command must not read host-specific state.

The command must write artifacts under the output directory.

Required artifacts:

- verdict.json
- ledger.json
- enforcement.json
- open-obligations-summary.json
- report.md
- context-bundle.json
- evidence/run-trace.jsonl
- sidecar-result.json

sidecar-result.json must include:

- sidecar contract name
- sidecar contract version
- verdict status
- artifact paths
- context cost telemetry
- host claim accounting
- errors when present

sidecar-result.json must not include report body, raw evidence content, raw command output, raw diff, or host final answer body.

4. Exit Behavior

Define deterministic exit behavior.

Use this policy unless an existing project convention already defines stricter behavior:

- exit 0 when the command ran and produced a valid sidecar proof result, including proven, not_proven, or failed verdicts
- exit 1 for invalid input, invalid contract shape, missing input file, unreadable input file, output write failure, or unexpected runtime error
- exit 2 only when blocking enforcement explicitly requires blocking

Do not make proven the only successful CLI state.

Do not make not_proven a process failure.

Do not hide contract errors inside a proven or not_proven verdict.

5. File Input Rules

The input file must use the current sidecar input contract.

It may contain:

- runId
- taskText
- taskAllowsMutation
- evidences
- taskManifest
- runMetadata
- enforcementMode
- allowMutation
- completionClaimed
- generatedAt

It must not contain raw evidence content.

It must not contain raw final answer body.

It must not contain command output.

It must not contain report body.

It must not contain adapter-local state.

6. Evidence Reading Rules

Evidence must be loaded lazily through the existing reader contract.

Evidence pointers must remain metadata only.

The CLI may resolve evidence paths relative to the input file directory or current working directory, but the behavior must be documented and tested.

Unreadable evidence must become a preserved proof gap or evidence read error, not an empty string.

Do not use evidence read failures as proof.

7. Artifact Rules

Artifacts must be written after validation.

Artifact paths must stay stable.

context-bundle.json must remain a sidecar artifact only.

context-bundle.json must not become evidence.

context-bundle.json must not feed the Truth Kernel.

report.md must remain a human projection.

sidecar-result.json must remain a command result envelope, not proof source.

8. Tests Required

Add or update tests proving:

- CLI reads a valid sidecar input file
- CLI writes the full artifact set
- CLI writes sidecar-result.json
- CLI returns exit 0 for proven
- CLI returns exit 0 for not_proven
- CLI returns exit 1 for invalid input JSON
- CLI returns exit 1 for stale sidecar output shape when validation is forced through current output validation
- CLI does not include raw evidence content in sidecar-result.json
- CLI does not include report body in sidecar-result.json
- context-bundle.json does not affect verdict
- host claim alone remains not proof
- runtime sidecar tests still pass
- benchmark tests still pass

9. Documentation Required

Update README with:

- CLI command usage
- input file shape
- output artifact list
- exit behavior
- evidence path behavior
- compatibility rules
- warning that process success is not proof success
- warning that verdict status is the proof result

10. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not build an agent loop.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

Do not add files or content containing the user specified banned terms.

11. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

12. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.22 public sidecar CLI and file contract.
