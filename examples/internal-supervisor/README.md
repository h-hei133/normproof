# Internal Supervisor Example

This example uses only manifest semantics implemented by the internal terminal supervisor. Review `task.json` and replace its task id, goal, verification commands, and path constraints for the intended work.

From the NormProof repository root, run:

```bash
tsx src/adapters/cli-supervisor/cli.ts --manifest examples/internal-supervisor/task.json -- agent-command agent-arg
```

Replace `agent-command agent-arg` with an installed pipe-compatible coding-agent command. The child starts at the physical NormProof git top-level because `workspace` is resolved relative to `task.json`. Everything after the first `--` is child argv.

Use `/np status`, `/np checkpoint`, `/np verify 1`, `/np gate`, and `/np exit` during the session. See `docs/runbooks/internal-supervisor.md` for supported and rejected manifest fields, session ownership, restoration, shutdown, terminal limits, and proof boundaries.

This flow writes process records under `.normproof/runs/internal-supervisor-example/`. Remove generated run data when the example is no longer needed. These records are not proof; `verdict.json` and `ledger.json` remain proof-owned truth artifacts and are not written by this supervisor flow.
