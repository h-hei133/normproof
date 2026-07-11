# Controlled Packet Delivery Run

## Task

Validate explicit task and repair packet delivery through the internal line-oriented supervisor without admitting agent results, executing repairs automatically, or producing proof artifacts.

## Run record

- Run id: `run_controlled_packet_delivery_20260711`
- Manifest hash: `c219204828bb2640241e90a1255b7326459578bbc280ee94853627d72385de2c`
- Child command category: installed pipe-compatible coding agent
- Task packet hash: `1f578672af48c7c40279824d68f13242cd45d1d3d7a780c7075d0db26bf05431`
- Task projection hash: `eb0878522068eb109cdc6b372489ba8ef3c45459d4ecc8092c7413cda172b45c`
- Task delivery: `delivery_mrfl8wqi_5ee2a29c`, `sent`
- Checkpoint: `ckpt_turn_end_1`
- Executed verification: `verify_e7f1a6143601f8eaeebf1837c7854c14f118864f0568ad75956bdba45af9e92a`
- Intentionally missing verification: `verify_d6ad0e78d0e11fe758895a0c4f3cae640f1a129c0b4c5450d04f3243e4f2e91e`
- Gate: `gate_ckpt_turn_end_1_mrflcwm9_8b0d670e`, `repair_required`
- Repair packet: `repair_ckpt_turn_end_1_mrfldou2_3a1b6b0b`
- Repair packet hash: `24af643e52dcb158f7e58815763aba07309e319c452bcaa03eafbf7802ecd716`
- Repair projection hash: `cf7df3aa356e4a839b453f527a25323cd0915270615fac3c6b2adef4d34a90e5`
- Repair delivery: `delivery_mrfleknv_5f7cce4c`, `sent`

No packet was sent during attach. `/np send task` produced one explicit task delivery. The child identified it with `TASK_PACKET_ACK runId=run_controlled_packet_delivery_20260711`. After checkpoint and gate creation, `/np repair` stored the repair packet and `/np send repair` delivered it explicitly. The child identified the repair packet type and version, checkpoint, `run_verification_command` instruction kind, and missing verification id.

## Observed boundaries and failures

Several installed-agent attempts were unusable: one agent was unauthenticated, one had an invalid API key, one did not respond, and one free model did not respond. A different installed pipe-compatible agent completed the authoritative run. It performed read-only inspection commands despite the task projection requesting no command execution, demonstrating that child output and behavior remain advisory. Its repair response also repeated obsolete packet wording that said the repair was never sent to the agent.

The two delivery results mean only that the supervisor completed the child-input writes. Delivery status did not imply agent receipt, understanding, execution, or repair success. No repair result intake occurred. No automatic repair occurred. The child did not execute the repair instruction, and no successful second gate was attempted.

The attempt and result JSON records validated with `proofEvidence: false` and `proofTruth: false`. They contained packet and projection hashes but no projection body, packet header, or child output. `/np exit` completed with status 0. No `verdict.json` or `ledger.json` was written. Generated run data, temporary manifest data, and the temporary child relay were removed before commit; no credentials, local agent configuration, caches, or raw transcript are retained.

## Final checks

The completed change was checked with:

- `npm run typecheck`
- `npm test -- test/runtime/agent-task/`
- `npm test -- test/runtime/agent-delivery/`
- `npm test -- test/runtime/run-records/`
- `npm test -- test/runtime/checkpoint/`
- `npm test -- test/runtime/verification/`
- `npm test -- test/runtime/agent-gate/`
- `npm test -- test/runtime/agent-repair/`
- `npm test -- test/adapters/cli-supervisor/`
- `npm test -- test/structure.test.ts`
- `npm test -- test/docs/`
- `npm test`
- `npm run benchmark:run`
- `npm run benchmark:cross-domain`
- `git diff --check`

