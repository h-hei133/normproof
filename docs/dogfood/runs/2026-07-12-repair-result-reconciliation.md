# Repair Result Intake And Single Reconciliation

This deterministic internal runtime session exercises one bounded repair round. It is a process
record, not proof evidence or proof truth.

## Observed flow

```text
repair_required
-> canonical sent repair delivery
-> validated repair result intake
-> one repair checkpoint
-> allowlisted verification
-> fresh repair_required gate
-> needs_repair reconciliation
-> stop
```

The session uses run id `run_repair_result`, delivery id `delivery_repair_result`, and the
`typecheck` allowlisted command. The repair result reports only an instruction kind claim. The
post-repair checkpoint, verification record, and gate are NormProof-controlled process records.

## Outcome

The resulting gate remained `repair_required`, so reconciliation status was `needs_repair`.
No new repair packet was created or sent. No repair was automatically executed. No
`verdict.json` or `ledger.json` was written.

## Verification

The observed flow is covered by
`test/runtime/agent-reconciliation/repair-result-store.test.ts`.
