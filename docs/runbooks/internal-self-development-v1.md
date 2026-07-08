# Internal Self-development v1 Runbook

This runbook is for recurring single-maintainer internal use of `project-development:self-dev`.

## Loop

1. Create a run directory under `.normproof/self-dev/<run-id>`.
2. Copy or create task-specific input JSON files in that run directory.
3. Run `prepare_agent_work` and save stdout as `01-prepared.json`.
4. Give the `promptProjection` text to the external agent.
5. Save the structured agent result as `02-agent-result.json`.
6. Produce post-work inventory metadata through the existing read-only inventory flow.
7. Produce post-work selected-read metadata through the existing selected evidence reader flow.
8. Run `intake_agent_result` and save stdout as `03-reconciled.json`.
9. Run `admit_evidence` and save stdout as `04-admitted.json`.
10. Run `reevaluate_proof` with explicit `localPreviewInput` and save stdout as `06-proof-preview.json`.
11. Use the preview delta before final sidecar proof review.

## Operator Notes

Post-work observation remains a manual explicit input step in v1.0-internal. The command does not perform the task, execute external work, execute host verification, write proof artifacts, patch ledger, or close obligations.

`01-prepared.json`, `02-agent-result.json`, `03-reconciled.json`, `04-admitted.json`, and `06-proof-preview.json` are internal workflow records. They are metadata and do not replace `verdict.json` or `ledger.json`.

The final sidecar proof review remains the proof-owned check over explicit evidence. Admission and preview output help decide whether more evidence is needed before that review.
