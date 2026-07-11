# Internal Semantic Reuse for Repair Intake and Reconciliation

## 1. Target v2 capability

v2.9 must add two bounded capabilities:

1. controlled repair-result intake;
2. one reconciliation pass.

It must not add:

- automatic repair execution;
- an unbounded loop;
- completion finalization;
- direct evidence admission from agent output;
- final proof publication.

The safest reuse source is not an external workflow framework. It is the repository's existing project-development compatibility implementation.

## 2. Existing reusable semantics

The older project-development result-intake contracts already encode a strong boundary:

```text
agent result is claim-only
observed metadata is not automatically proof evidence
the intake cannot write the ledger
the intake cannot close obligations
the intake cannot finalize completion
the intake cannot execute commands
```

The existing reconciliation implementation also separates:

- agent-declared changed paths;
- observed workspace inventory;
- agent-declared evidence returns;
- selected observed reads;
- agent verification claims;
- independently controlled observations.

This is exactly the semantic distinction v2.9 needs.

## 3. What to reuse

Reuse the concepts and deterministic comparison logic:

### Claim intake

A repair result must be validated and stored as a process record.

Required binding:

```text
repair result
→ run
→ repair packet
→ target checkpoint
→ sent delivery
→ session/ownership state
```

A valid shape is not enough. A result referencing a repair packet that was not successfully sent must be rejected.

### Post-work observation

After accepting the claim as metadata, NormProof must independently capture the new state:

```text
new checkpoint
new workspace revision
actual changed files
path-policy status
new verification records
new gate
```

The repair result must never supply these values as authoritative facts.

### Reconciliation

The reconciliation compares:

```text
what the repair packet required
what the agent claims it completed
what NormProof observed
what verification actually established
what the new gate concludes
```

### Audit

A separate audit object should verify that the reconciliation preserved all proof-boundary flags and all required bindings.

## 4. What not to copy

Do not revive the old project-development workflow as a parallel runtime.

Avoid copying:

- old contract names that encode historical versioning;
- old packet structures when v2 already has stable packets;
- old adapter paths;
- old artifact names;
- old result statuses that do not map cleanly to v2;
- proof-admission stages that are outside v2.9.

The target is semantic extraction, not compatibility-surface duplication.

## 5. Proposed v2.9 conceptual records

### Repair result intake record

```ts
type RepairResultIntakeRecord = {
  runId: string;
  intakeId: string;
  repairResultId: string;
  repairPacketId: string;
  sourceDeliveryId: string;
  sourceDeliveryStatus: "sent";
  claimedCheckpointId: string;
  claimedStatus: "applied" | "partially_applied" | "blocked" | "failed";
  completedInstructionKinds: string[];
  acceptedAsClaimOnly: true;
  isProof: false;
  createdAt: string;
};
```

The exact public contract must remain aligned with existing v2 contracts. The example shows ownership rather than prescribing a final DTO.

### Reconciliation record

```ts
type RepairReconciliationRecord = {
  runId: string;
  reconciliationId: string;
  intakeId: string;
  repairPacketId: string;
  previousCheckpointId: string;
  reconciliationCheckpointId: string;
  previousWorkspaceRevision: WorkspaceRevision;
  reconciledWorkspaceRevision: WorkspaceRevision;
  verificationRecordIds: string[];
  gateId: string;
  status:
    | "accepted_for_next_decision"
    | "needs_repair"
    | "blocked"
    | "failed";
  agentClaimAcceptedAsMetadata: boolean;
  proofEvidenceAdmitted: false;
  finalizationAllowed: false;
};
```

## 6. Reconciliation algorithm

A deterministic sequence should be used.

### Step 1 — Validate the claim

Validate:

- packet type and version;
- compact IDs;
- no raw or secret carriers;
- allowed statuses;
- completed instruction kinds;
- no unknown fields.

### Step 2 — Bind the claim to durable delivery history

Require:

- the referenced repair packet exists;
- the packet belongs to the same run;
- a canonical repair packet hash matches;
- a delivery attempt exists;
- the delivery result is `sent`;
- the delivered canonical packet is the referenced packet;
- no unknown delivery outcome is treated as sent.

### Step 3 — Check intake freshness

The repair packet was generated against a target workspace revision. Intake must explicitly classify whether:

- the current workspace is still the target revision;
- the workspace changed as expected during repair;
- unrelated mutation makes the claim ambiguous;
- the packet is stale.

The claim cannot determine freshness.

### Step 4 — Capture a new checkpoint

Use the existing checkpoint runtime. Do not create a new workspace observation mechanism.

### Step 5 — Run required verifications

The reconciliation planner should derive the minimal required verification set from:

- failed or missing verification in the previous gate;
- repair instructions;
- manifest-declared required commands;
- norm obligations affected by changed paths.

Only allowlisted commands may run.

### Step 6 — Build a new gate

Use the existing gate implementation. Do not create a reconciliation-specific truth engine.

### Step 7 — Derive reconciliation status

Suggested precedence:

```text
storage or validation failure      → failed
missing controlled observation     → blocked
stale or ambiguous binding         → blocked
new gate = repair_required          → needs_repair
new gate = blocked                  → blocked
new gate = failed                   → failed
otherwise                           → accepted_for_next_decision
```

### Step 8 — Audit boundary flags

The audit must confirm:

- agent claim is metadata only;
- no result field was inserted as proof evidence;
- no obligation was closed by the intake;
- no verdict or ledger was written;
- all record IDs and revisions match.

## 7. Idempotency and duplicate intake

A repair result may be delivered more than once. NormProof must define deterministic duplicate behavior.

Recommended rule:

- same canonical result, same repair packet, same result ID: return existing intake record;
- different canonical content with the same result ID: fail closed;
- new result ID for an already reconciled repair packet: reject unless the protocol explicitly permits supersession;
- result for an unknown or unsent repair packet: reject.

## 8. Recovery

On reattach, the runtime should be able to determine:

```text
repair sent, no result
repair result stored, no reconciliation
reconciliation checkpoint stored, verification incomplete
verification complete, gate missing
gate stored, reconciliation record missing
reconciliation complete
```

Recovery should resume only from durable records and must not repeat an uncertain child write or command execution without explicit policy.

## 9. Required negative tests

At minimum:

- repair result references another run;
- repair result references an unsent repair packet;
- source delivery is unknown;
- canonical packet hash mismatch;
- duplicate result ID with different content;
- claimed checkpoint mismatch;
- stale repair target;
- workspace changes during reconciliation;
- required verification missing;
- verification output pointer invalid;
- gate belongs to a different checkpoint;
- reconciliation attempts to set proof flags;
- partial record directory;
- reattach after each intermediate durable state.

The central lesson from the older implementation is simple:

> Reconciliation is a comparison between claims and controlled observations, not a mechanism for upgrading claims into proof.
