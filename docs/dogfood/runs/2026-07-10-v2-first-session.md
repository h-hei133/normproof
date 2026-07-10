# v2.6 First Internal Supervisor Session

## Task summary

This run exercised the v2.6 internal manifest-driven entry against the real NormProof workspace. The operator, not the child process, performed the source changes. The session validated task initialization, attach, checkpoint, real allowlisted verification, gate construction, and supervisor exit without adding final proof behavior.

## Run identity

- Run id: `run_v26_20260710_first`
- Manifest hash: `6e46624aa2d88ca1dcbf68608d9a3c592b3567dc9e4da7df953ff4f89950951e`
- Workspace: the real NormProof git checkout
- Child process: the local interactive `test/fixtures/cli-supervisor/echo-agent.ts` fixture executed through the installed `tsx` runtime. It echoed operator input and did not perform or claim source changes.

## Verification command mapping

- `verify_e7f1a6143601f8eaeebf1837c7854c14f118864f0568ad75956bdba45af9e92a` → `npm run typecheck`
- `verify_313752d586a805ded3c4c793f9f6da7fb0121fe5d90a4b53e87cbe02176103b3` → `npm test -- test/runtime/agent-task/ test/adapters/cli-supervisor/internal-attach.test.ts`

## Commands entered

The operator sent one normal line to confirm child passthrough, then used `/np checkpoint`, both `/np verify <command-id>` commands, `/np gate`, and `/np exit`. Earlier diagnostic attempts also used `/np status` while isolating the wrapper EOF and exit-disposal issues described below. The final authoritative run was recreated after the task packet hash binding was added, so its stored records match the committed task meta format.

No task packet or repair packet was sent to the child process.

## Stored process outcome

- Task packet hash: `93a54ebaf9a5d3230fc081cf38a482046d3233fb557ab15d0ede53eedbc1c368`
- Checkpoint: `ckpt_turn_end_1`
- Verification records:
  - `verification_verify_e7f1a6143601f8eaeebf1837c7854c14f118864f0568ad75956bdba45af9e92a_mreprt2l_d39bd0db`
  - `verification_verify_313752d586a805ded3c4c793f9f6da7fb0121fe5d90a4b53e87cbe02176103b3_mrepsoh3_e50e0412`
- Both verification records had exit code `0` and `stale: false`.
- Gate: `gate_ckpt_turn_end_1_mreptpw3_3add0be7`, status `continue_allowed`
- Repair packet: none. The real gate did not require repair, so no repair packet or repair meta was stored.

## Controlled failures encountered

1. The first launch through the `rtk npx` wrapper delivered immediate EOF to the child before control commands could be entered. Retrying through the installed local `tsx` binary preserved the interactive PTY.
2. The first `/np exit` closed the child but left the new CLI entry alive until terminal EOF because the attachment readline interface was not disposed. A focused regression reproduced this, and `runInternalAttach` was corrected to dispose the attachment in `finally`. The refreshed session then exited immediately through `/np exit` with process status `0` and no extra EOF input.

## Usability findings

- The startup summary made the derived command ids discoverable, but the full SHA-256 command ids are long to type manually.
- A wrapper that changes stdin semantics can break an otherwise interactive child; internal documentation should use the direct local runtime invocation until a stable external entry exists.
- Explicit checkpoint refresh after a source change is understandable and keeps verification binding deterministic.

## Architecture findings

- Task configuration reused the existing manifest parser and v2 task packet validator; no second task configuration system was needed.
- Runtime task records fit cleanly beside checkpoint, verification, gate, and repair stores while remaining non-proof.
- Adapter ownership stayed limited to manifest input, workspace validation, lifecycle, child process control, and presentation.
- The live exit issue was an adapter lifecycle defect, not a proof or runtime-store defect.

## Proof boundary confirmation

No proof artifacts were written. The run tree contains task, checkpoint, observation, verification, and gate process records, with no `verdict.json`, no `ledger.json`, and no repair directory. Raw diff content is stored only in observation pointer files; raw command output is stored only in bounded stdout and stderr pointer files. Compact packet and meta JSON contain pointers, hashes, sizes, ids, and false proof flags rather than raw bodies.

Agent output and all process records were treated as workflow diagnostics and process state only. Neither the child output, the gate status, nor this record was treated as proof or final completion.

## Exact post-session checks

After the session and active documentation alignment, the following commands completed successfully:

- `npm run typecheck`
- `npm test -- test/runtime/agent-task/`
- `npm test -- test/runtime/run-records/`
- `npm test -- test/runtime/checkpoint/`
- `npm test -- test/runtime/verification/`
- `npm test -- test/runtime/agent-gate/`
- `npm test -- test/runtime/agent-repair/`
- `npm test -- test/policy/v2-repair/`
- `npm test -- test/adapters/cli-supervisor/`
- `npm test -- test/structure.test.ts`
- `npm test -- test/docs/v2-planning-docs.test.ts`
- `npm test` — 158 test files and 1,905 tests passed.
- `npm run benchmark:run` — software totals remained `6/2/3/1`.
- `npm run benchmark:cross-domain` — cross-domain totals remained `23/4/18/1`.
- `git diff --check`

The same final gate was rerun after this result section was written so the recorded state and verification evidence refer to the same documentation revision.
