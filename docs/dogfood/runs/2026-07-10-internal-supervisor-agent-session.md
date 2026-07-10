# Internal Supervisor Coding-Agent Session

## Task summary

This session exercised the manifest-driven supervisor with a real installed coding agent. The child ran read-only and proposed one concrete paragraph for the internal supervisor runbook. The operator reviewed the proposal and accepted it as accurate input for the following documentation stage; the child did not edit files.

## Run identity

- Run id: `run_internal_agent_20260710`
- Manifest hash: `8c658d49ed72bb27f0c0af8e8ed0ea69c22a8263c806321728773d58a4249f53`
- Task packet hash: `d610a210d917c2606404c94cc080ace518a18073d2f4d52d5b69fd7f9974ac29`
- Child command category: installed coding-agent CLI in ephemeral, read-only, non-interactive mode, followed by a small pipe-compatible hold process so supervisor controls could be exercised after the one-shot agent response.
- Supervisor launch location: a temporary system directory outside the NormProof checkout.
- Confirmed child working directory: the physical NormProof git top-level declared by the manifest. The child reported that directory explicitly, and the coding-agent runtime independently reported the same workdir.

## Agent result review

The child proposed a runbook paragraph explaining that the current interface is line-oriented and pipe-based, `/np` lines are consumed by the supervisor, ordinary lines are forwarded to child stdin, stdout and stderr are relayed, full terminal control is not promised, and task and repair packets remain supervisor-side records. The proposal matches the inspected implementation and tests and is incorporated into the internal usage material.

The task was delivered as ordinary child command input. The task packet and repair packet were not injected or sent to the child.

## Command alias mapping

- Alias `1` → `verify_e7f1a6143601f8eaeebf1837c7854c14f118864f0568ad75956bdba45af9e92a` → `npm run typecheck`
- Alias `2` → `verify_3ce3a1f26901b447ebe90e5a04a24d54edadec48f62a79d52427d0da8fb78cf4` → `npm test -- test/adapters/cli-supervisor/`

Both numeric aliases were used during the session. Stored verification directories, packets, meta records, and session projection retained only the full deterministic command ids.

## Stored process outcome

- Checkpoint id: `ckpt_turn_end_1`
- Verification record ids:
  - `verification_verify_e7f1a6143601f8eaeebf1837c7854c14f118864f0568ad75956bdba45af9e92a_mrex0tzy_15c5754f`
  - `verification_verify_3ce3a1f26901b447ebe90e5a04a24d54edadec48f62a79d52427d0da8fb78cf4_mrex0xyc_7af887d7`
- Both verification commands exited `0` and remained bound to `ckpt_turn_end_1`.
- Gate id: `gate_ckpt_turn_end_1_mrex10co_ef6ecf59`
- Gate status: `continue_allowed`
- Repair packet: none.

## Restored session state

A second attach after controlled exit restored:

- `checkpointCount=1`
- `lastCheckpoint=ckpt_turn_end_1`
- `lastVerificationId=verify_3ce3a1f26901b447ebe90e5a04a24d54edadec48f62a79d52427d0da8fb78cf4`
- `lastGateStatus=continue_allowed`
- `lastRepairPacketId=none`
- `durableStateRestored=true`
- the same numeric alias mapping derived from stored task meta
- `proofArtifactsWritten=false`

The second attach exited through `/np exit` without modifying the stored process records.

## Concurrent ownership and shutdown

While the first session was active, a second attach for the same run failed before child spawn with `run_in_use`. After the first `/np exit`, no session lease remained and the later attach succeeded.

The first session exited through the supervisor control command. Child stdin closed first, the pipe-compatible hold process exited, the supervisor command returned status `0`, and no escalation was required.

## Controlled failures and compatibility findings

- Concurrent ownership was rejected with `run_in_use`.
- The selected coding agent was intentionally run through its non-interactive `exec` surface. This surface supports piped output, but it is one-shot; a small hold process was needed to keep the supervised child alive for post-response checkpoint and gate controls.
- The current supervisor remains line-oriented. It does not promise PTY behavior or full-screen terminal compatibility.
- The coding agent was sandboxed read-only and produced a proposed project change rather than editing the checkout.

## Usability and architecture findings

- Numeric aliases removed the need to type full SHA-256 command ids while preserving full ids in durable records.
- Launching outside the checkout still placed the child in the physical manifest workspace.
- The live lease cleanly separated exclusive process ownership from proof state.
- Reattach restoration accurately projected prior checkpoint, verification, and gate activity without reading command output bodies.
- The one-shot agent and the supervisor control lifecycle remain distinct: the agent performs or proposes host work, while NormProof stores and evaluates process records.

## Proof boundary confirmation

No `verdict.json` or `ledger.json` was written. No repair was automatically executed, no repair result was admitted, no completion claim was processed, and no final proof flow ran.

Agent output, the task record, checkpoint, observation, verification results, gate result, lease, restored session state, hashes, and this dogfood record were treated as process or diagnostic records only. They were not treated as proof evidence or proof truth.

## Checks executed after the session

The session itself executed these allowlisted checks successfully:

- `npm run typecheck`
- `npm test -- test/adapters/cli-supervisor/`

After the internal usage material was updated, the following checks passed:

- `npm run typecheck`
- `npm test -- test/runtime/agent-task/`: 2 files, 10 tests
- `npm test -- test/runtime/run-records/`: 3 files, 9 tests
- `npm test -- test/runtime/checkpoint/`: 4 files, 41 tests
- `npm test -- test/runtime/verification/`: 3 files, 35 tests
- `npm test -- test/runtime/agent-gate/`: 1 file, 24 tests
- `npm test -- test/runtime/agent-repair/`: 2 files, 16 tests
- `npm test -- test/adapters/cli-supervisor/`: 10 files, 52 tests
- `npm test -- test/structure.test.ts`: 1 file, 13 tests
- `npm test -- test/docs/`: 4 files, 24 tests
- `npm test`: 162 files, 1,928 tests
- `npm run benchmark:run`: 6 cases, 2 proven, 3 not proven, 1 failed
- `npm run benchmark:cross-domain`: 23 cases, 4 proven, 18 not proven, 1 failed
- `git diff --check`

Benchmark-generated tracked fixture residue was removed after the benchmark checks.
