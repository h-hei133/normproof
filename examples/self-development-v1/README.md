# Self-development v1 Examples

These examples show the v1.0-rc2 `project-development:self-dev` command surface with compact deterministic inputs. They are aligned with the dogfood fixture and keep command output, admission metadata, and controlled preview metadata outside proof evidence.

The command reads one JSON input file and writes deterministic JSON to stdout. The package-script invocation shape is `npm run project-development:self-dev -- <input.json>`; these recipes add `--silent` so redirected files contain JSON only.

## Stdout Recipe

Prepare agent work:

```bash
npm run --silent project-development:self-dev -- examples/self-development-v1/01-prepare-agent-work.input.json > examples/self-development-v1/out-01-prepared.json
```

Intake a structured result:

```bash
npm run --silent project-development:self-dev -- examples/self-development-v1/03-intake-agent-result.input.json > examples/self-development-v1/out-03-reconciled.json
```

Admit selected evidence pointers for controlled preview input:

```bash
npm run --silent project-development:self-dev -- examples/self-development-v1/04-admit-evidence.input.json > examples/self-development-v1/out-04-admitted.json
```

Try command-line proof re-evaluation:

```bash
npm run --silent project-development:self-dev -- examples/self-development-v1/05-reevaluate-proof.input.json > examples/self-development-v1/out-05-blocked.json
```

The blocked example is expected to return `blocked` because neither injected proof runtime helpers nor explicit local preview input are supplied.

Run controlled local proof preview from explicit safe local input:

```bash
npm run --silent project-development:self-dev -- examples/self-development-v1/06-reevaluate-proof-local-preview.input.json > examples/self-development-v1/out-06-proof-preview.json
```

## Files

- `01-prepare-agent-work.input.json`: command input for `prepare_agent_work`.
- `02-agent-result.example.json`: structured result shape returned after external agent work.
- `03-intake-agent-result.input.json`: command input for `intake_agent_result`.
- `04-admit-evidence.input.json`: command input for `admit_evidence`.
- `05-reevaluate-proof.input.json`: command input for blocked command-line `reevaluate_proof`.
- `06-reevaluate-proof-local-preview.input.json`: command input for local controlled preview with explicit `localPreviewInput`.
- `evidence/`: small local preview evidence files listed by the 06 reader policy.

## Fields that normally come from the prior step

- `03-intake-agent-result.input.json` normally uses the agent work packet and prompt projection from `out-01-prepared.json`, plus a structured result shaped like `02-agent-result.example.json`.
- `04-admit-evidence.input.json` normally uses the intake and reconciliation metadata from `out-03-reconciled.json`.
- `05-reevaluate-proof.input.json` normally uses the admission set from `out-04-admitted.json`.
- `06-reevaluate-proof-local-preview.input.json` shows the explicit local preview input shape for a command-line preview run.

Admission does not make evidence proof. Admission only makes selected evidence pointers eligible for controlled preview input. Local preview reads only listed safe evidence files under `evidenceBaseDir`; preview output is metadata and does not replace `verdict.json` or `ledger.json` proof truth surfaces.
