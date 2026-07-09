# JSON Protocol and Artifacts

## Protocol principle

The agent-facing protocol should be JSON-first. It should be stable, compact, and strict.

Human display can be short text. Agent payloads should remain structured.

## Core packet types

Initial packet types:

- `normproof.task_packet`
- `normproof.checkpoint`
- `normproof.observation`
- `normproof.verification_result`
- `normproof.gate_result`
- `normproof.repair_packet`
- `normproof.repair_result`
- `normproof.completion_claim`
- `normproof.final_proof_summary`

## Task packet

A task packet should include:

- run id;
- task goal;
- domain;
- allowed mutation paths;
- forbidden mutation paths;
- required evidence ids;
- allowed verification commands;
- completion rule.

## Repair packet

A repair packet should include:

- run id;
- repair packet id;
- target checkpoint id;
- target workspace revision;
- status;
- instruction list;
- required evidence ids;
- constraints;
- completion rule.

Repair instructions should be action-oriented and machine-readable.

Example instruction kinds:

- `run_verification_command`
- `provide_diff_evidence`
- `restore_forbidden_path`
- `add_test_evidence`
- `request_human_approval`
- `clarify_completion_claim`
- `fix_failed_test`

## Observation files

Observation data should be stored as files and pointed to by compact packets.

Examples:

```text
observations/changed-files-<checkpoint-id>.json
observations/diff-<checkpoint-id>.patch
verification/<command-id>/exit-code.txt
verification/<command-id>/stdout.txt
verification/<command-id>/stderr.txt
```

## Bounded output

Command output must be bounded by byte limits. If output exceeds the limit, NormProof should store a truncated file and record the truncation status.

## Prohibited packet content

Packets must not include:

- secrets;
- unbounded raw content;
- full diff content in compact packets;
- full command output in compact packets;
- claims that metadata is proof;
- claims that agent text is proof;
- requests to bypass the gate.

## Public proof artifacts

Public proof artifact names remain stable:

- `verdict.json`
- `ledger.json`

Other files can support audit, repair, and diagnostics, but they do not become proof truth surfaces.
