# Checkpoint and Gate Design

## Checkpoint definition

A checkpoint is the stable transaction boundary for proof review.

NormProof should not try to judge every file change in real time. It should freeze a known workspace state, collect bounded evidence, and run a gate on that state.

## Checkpoint types

Initial checkpoint kinds:

- `before`
- `turn_end`
- `verification`
- `repair`
- `final`

## Required checkpoint fields

Each checkpoint should include:

- contract name;
- version;
- run id;
- checkpoint id;
- parent checkpoint id or root marker;
- checkpoint kind;
- workspace revision;
- task manifest hash;
- created time;
- changed file summary;
- evidence pointer ids;
- stale policy.

No checkpoint should contain unbounded raw content.

## Workspace revision

The first supported workspace revision strategy should be:

```text
HEAD sha + dirty diff hash
```

A later version can support non-git workspaces.

## Stale detection

Repair packets must bind to:

- run id;
- checkpoint id;
- workspace revision.

Before sending or consuming a repair packet, NormProof must compare the current workspace revision to the repair packet revision.

If they differ, the packet is stale and the next action is to create a new checkpoint and run the gate again.

## Implemented gate hardening

Checkpoint and gate storage uses physical path containment and pre-write validation before process-record creation. Gate-time workspace freshness is captured immediately before gate construction while excluding the active run directory. A changed workspace produces `repair_required` with the compact `workspace_revision_stale` obligation; an unreliable revision capture produces `failed` without writing a gate.

For each required command, the latest capture is selected before stale classification. A newer stale or failed capture therefore cannot fall back to an older success.

## Gate results

Gate status values:

- `continue_allowed`
- `repair_required`
- `blocked`
- `failed`

`continue_allowed` means no blocking gap remains for the checkpoint.

`repair_required` means the agent can fix missing evidence or failed verification.

`blocked` means a boundary was violated or human approval is required.

`failed` means NormProof could not evaluate the gate reliably.

## Final proof boundary

The following is the proof-owned boundary. The supervisor prepares and delegates; the proof
runtime owns final truth.

The final checkpoint is implemented: `/np observe final` creates it, runs fresh final verification for every required command exactly once, and stores `FinalCandidateObservation` as verification eligibility only. One frozen active run binding retains the startup run, manifest, norm-context, profile-source, allowed-command, and required-final-command identities. Status refresh, restoration, final observation, and every run-mutation finalization transfer that binding with one explicit canonical profile resource root into the shared durable projector. Neither the binding nor the absolute resource root enters process projection, status output, proof input, or proof truth. The internal `/np admit` command performs bounded Supervisor eligibility and candidate assembly through shared admission and stores durable non-proof process records.

The exact internal `/np preview` command is implemented as a read-only in-memory proof preview. It requires current session ownership and one current replay-validated fully admitted Supervisor admission, projects only admitted contained evidence pointers into immutable `RunInputs`, and evaluates baseline and integrated inputs through the shared Proof Kernel and ledger preview builders. It rechecks workspace, admission, and frozen norm context after evaluation, writes no proof artifact, grants no finalization authority, and never treats Supervisor process records as proof evidence. Admissions without one canonical file-backed source per target, including multi-command aggregate-only candidates, fail closed before evaluation. Only canonical durable corruption marks the session invalid; other preview failures leave ordinary session state unchanged. Internal `/np publish` and `/np recover publication` complete sealed final proof publication and bounded recovery. The stable attach entries delegate to this lifecycle; enforcement remains unimplemented.

The implemented final proof path requires:

1. the implemented final checkpoint and its fresh verification records;
2. completion claim;
3. evidence pointers;
4. proof evaluation;
5. `verdict.json`;
6. `ledger.json`.

A completion claim is never proof by itself.
