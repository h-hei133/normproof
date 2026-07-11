# Delivery Lifecycle Settlement Run

## Task

Exercise bounded packet write settlement, unknown delivery quarantine, late child-input error handling, control-operation settlement before ownership cleanup, and reattach retry decision using a deterministic local child fixture without proof artifacts.

## Run record

Observed from the deterministic exercise captured under the implementer scratch log and transcript (`lifecycle-exercise.log`, `lifecycle-transcript.txt`, `lifecycle-summary.json`).

- Run id: `run_lifecycle_settlement`
- Child command category: deterministic local backpressure fixture (no network agent)
- Task packet send: explicit `/np send task`
- Delivery outcome: `unknown` (`write_outcome_unknown`)
- Delivery id: `delivery_mrfudpfi_e03c8e8e`
- Attempt-only storage: yes (no `result.json`)
- Current-session quarantine: yes (`childInputQuarantined=true`)
- Ordinary input after unknown: rejected without child write
- Second send after unknown: rejected without new delivery attempt
- Status after unknown: available
  - Observed status lines included `childInputQuarantined=true` and `partial packet input cannot be ruled out`
- Late stdin error after unknown: handled without process failure; durable outcome remained `unknown`; log included `normproof child input error`
- Exit after unknown: completed (`sessionStatus=exited`, `ownershipCleanupStatus=released`)
- Lease release after exit: completed through ownership cleanup after session settlement (`leaseReleased=true`)
- After lease release: further send failed with `lease_missing` and created no delivery record
- Control settlement wait: during a later active send, the lease remained present while the control operation was in flight; child close settled the delivery; ownership cleanup then released the lease (`ownershipCleanupWaited=true`)
- Later attach: restored unknown delivery summary without inheriting live quarantine (`childInputQuarantined=false` with `lastDeliveryStatus=unknown`)
- Later session explicit send decision: observed under existing session-scoped rules
- `verdict.json` written: no
- `ledger.json` written: no

## Observed boundaries

The write deadline produced unknown without inventing a failed result. Quarantine limited the attached child to status and exit. `/np status` remained available and reported quarantine. Late stdin errors did not rewrite stored delivery outcomes. Ownership cleanup waited until active control settlement finished, then released the lease. After lease release, no new delivery record was written. A later attached session started without the previous live quarantine and could make an explicit send decision under existing rules.

No repair result intake occurred. No automatic repair occurred. No completion claim was processed. No evidence was admitted. No proof artifacts were written. Generated workspace data was removed after the exercise; no credentials, secrets, raw packet bodies, or raw child transcripts are retained.

## Final checks

The completed change was checked with the project typecheck, supervisor and agent-delivery tests, structure and docs tests, full `npm test`, benchmarks, and `git diff --check` as required by the active goal.
