# JSON Protocol and Artifacts

## Protocol principle

The agent-facing protocol should be JSON-first. It should be stable, compact, and strict.

Human display can be short text. Agent payloads should remain structured.

Canonical validated JSON packets are packet truth. The internal supervisor derives deterministic child-facing text projections for explicit delivery; projections are not a second packet format or a proof surface.

## Agent session boundary

The implemented `AgentSession` boundary declares only transport identity and input ownership. The
shared lifecycle consumes the concrete input/output, resize, signals, process inspection, lifecycle observation, cleanup, and settlement operations directly; no unused capability catalog is carried
across the boundary. Pipe and Linux terminal implementations share this boundary without selecting
behavior from an agent command name or brand.

Pipe mode owns line input, separate stdout/stderr, and explicit structured task and repair delivery.
Terminal mode owns raw terminal input, one PTY output stream, resize, and foreground process-group
settlement; it does not declare structured delivery. Machine JSON framing cannot share terminal mode.
Proof evaluation and publication authority are transport-independent.

## Core packet types

Initial packet types:

- `normproof.task_packet`
- `normproof.checkpoint_packet`
- `normproof.observation_packet`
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
run-norm-context/context.json
verification/<command-id>/<record-id>/result.json
verification/<command-id>/<record-id>/meta.json
verification/<command-id>/<record-id>/stdout.txt
verification/<command-id>/<record-id>/stderr.txt
delivery/<delivery-id>/attempt.json
delivery/<delivery-id>/result.json
operator-handoff/preparations/<handoff-id>.json
operator-handoff/confirmations/<handoff-id>.json
final-candidate-observations/<candidate-identity>.json
```

The immutable context separates the complete allowlist from required final commands. Exact `/np observe final` runs each required final command once, runs no optional allowlisted commands automatically, binds the fresh records to one final Gate, and stores one `FinalCandidateObservation`. Its final verification eligibility is process state, not proof evidence or proof truth, and cannot authorize evidence admission, proof evaluation, `verdict.json`, `ledger.json`, or publication.

The final checkpoint is implemented: `/np observe final` creates it, runs fresh final verification for every required command exactly once, and stores `FinalCandidateObservation` as verification eligibility only. One frozen active run binding retains the startup run, manifest, norm-context, profile-source, allowed-command, and required-final-command identities. Status refresh, restoration, final observation, and every run-mutation finalization transfer that binding with one explicit canonical profile resource root into the shared durable projector. Neither the binding nor the absolute resource root enters process projection, status output, proof input, or proof truth. The internal `/np admit` command performs bounded Supervisor eligibility and candidate assembly through shared admission and stores durable non-proof process records.

The exact internal `/np preview` command is implemented as a read-only in-memory proof preview. It requires current session ownership and one current replay-validated fully admitted Supervisor admission, projects only admitted contained evidence pointers into immutable `RunInputs`, and evaluates baseline and integrated inputs through the shared Proof Kernel and ledger preview builders. It rechecks workspace, admission, and frozen norm context after evaluation, writes no proof artifact, grants no finalization authority, and never treats Supervisor process records as proof evidence. Admissions without one canonical file-backed source per target, including multi-command aggregate-only candidates, fail closed before evaluation. Only canonical durable corruption marks the session invalid; other preview failures leave ordinary session state unchanged. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and bounded recovery. Stable attach delegates to the same protocol and publication lifecycle; enforcement remains unimplemented.

Each verification capture has a stable internal record id and created time. Gate selection is deterministic: it chooses the latest valid capture for the target run and checkpoint by created time and stable record id. Earlier captures remain stored.

Compact packet and meta files are validated together so packet and meta partial-write states remain detectable and fail closed. Missing, invalid, stale, cross-run, cross-checkpoint, or internally inconsistent records cannot support a positive gate result.

Process-record paths use lexical and physical containment. Caller-controlled identifiers, hashes, timestamps, path policy, and limits undergo pre-write validation. Storage errors return controlled checkpoint, observation, verification, gate, or repair failures while partial packet and meta states remain detectable.

Verification meta records configured byte limits, stored byte sizes, and stdout and stderr hashes. Verification pointer integrity is checked before gate use: pointers must remain inside their record directory, and missing, invalid, oversized, or hash-mismatched files fail closed.

Delivery attempts and results are validated process records with false proof flags. An attempt without
a result has an unknown outcome. A `sent` result means only that the child-input write callback
completed without a reported stream error. Records retain packet and projection hashes for audit but
never store the projection body or child output. Duplicate successful delivery of the same packet
hash within one session is rejected. A failed attempt may be retried under the existing session
rules; an unknown attempt quarantines the current child to status and exit and cannot be blindly
retried in that child session. A later attach may make an explicit retry only after valid restoration
and the session-scoped eligibility checks pass.

Operator handoff preparations and confirmations are bounded process records, not packet replacements
or proof artifacts. Preparation and confirmation repeat the run, active session, manifest hash,
norm-context identity, packet id, packet hash, packet-bytes hash, and contained packet path. Repair
handoffs also repeat the current repair round and generation. A preparation is a next-action record;
confirmation has `claimKind: "operator_claimed_delivered"` and records only an operator claim. Both
records require `proofEvidence: false`, `proofTruth: false`, and `finalizationAllowed: false`.
Native-terminal handoff uses the owner-local control endpoint and never writes PTY bytes. A confirmed
handoff may bind repair-result intake through `/np intake repair handoff <handoff-id> <confirmation-id>
<result-file>`, but it does not establish Agent receipt, execution, repair success, evidence admission,
or proof truth.

## Bounded output

Command output and captured diffs are bounded by validated byte limits with a hard byte ceiling. Zero is a valid fully truncated limit. If output exceeds its configured limit, NormProof stores only the bounded prefix and records truncation status.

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
