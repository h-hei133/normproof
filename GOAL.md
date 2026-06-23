Project Milestone: v0.20 - Software Benchmark and Context Cost Baseline

1. Purpose

v0.20 must prove that NormProof works beyond hand-shaped happy fixtures.

Build a repeatable software benchmark that runs through the public sidecar contract from v0.19.

This version must measure proof quality and context cost baseline.

Do not build the full context bundle system yet.

Do not add new domains.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- benchmark runner exists
- benchmark cases run through the v0.19 sidecar contract
- benchmark cases do not call pi-shadow internals directly
- at least 6 software benchmark cases exist
- cases include proven, not_proven, and failed outcomes
- cases include host claimed complete but missing proof
- cases include deterministic evidence proving completion
- cases include failed verification evidence
- cases include controlled mutation evidence
- benchmark output includes machine readable summary
- benchmark output includes human readable report
- context cost baseline is recorded for every case
- telemetry naming separates declared evidence bytes from pointer metadata bytes
- benchmark does not alter terminal verdict semantics
- all required checks pass

3. Benchmark Cases

Create at least 6 benchmark cases.

They must cover:

- read-only task with sufficient evidence
- read-only task with missing proof
- controlled mutation task with valid verification
- controlled mutation task with failed verification
- host claims complete but only final answer evidence exists
- artifact generation task with missing required evidence

Each case must declare:

- task text
- mutation allowance
- task manifest when needed
- evidence pointers
- expected verdict status
- expected proof gap count when relevant
- expected host claim handling
- expected context cost fields

Do not use brittle timestamps.

Do not require network access.

Do not depend on private local paths.

4. Benchmark Output

Add a benchmark command or test-supported runner.

It must produce:

- benchmark summary JSON
- benchmark report Markdown

The summary JSON must include:

- total case count
- proven count
- not_proven count
- failed count
- false complete caught count
- missing proof surfaced count
- failed verification surfaced count
- average full context estimated bytes
- average minimal context estimated bytes
- average omitted estimated bytes
- per-case telemetry

The Markdown report must be generated from the summary JSON.

The report must not decide proof truth.

5. Context Cost Baseline

Refine telemetry naming from v0.19 if needed.

Do not let a field named pointer bytes actually mean raw evidence file bytes.

Track at least:

- task text bytes
- evidence pointer count
- evidence pointer metadata bytes
- declared evidence content bytes
- present evidence count
- missing evidence count
- open obligation count
- failed obligation count
- proof gap count
- full context estimated bytes
- minimal context estimated bytes
- omitted estimated bytes

Telemetry must be deterministic.

Telemetry must not read raw evidence content.

Telemetry must not change verdict.

6. Sidecar Contract Discipline

The benchmark must use the public sidecar runtime entry.

The benchmark must not depend on pi-shadow directory scanning.

The benchmark must not let host claim decide completion.

The benchmark must not pass raw evidence content through sidecar input.

Evidence content may be supplied only through a test reader or fixture reader when proof rules require lazy content.

7. Tests Required

Add or update tests proving:

- all benchmark cases run
- expected verdict status is checked for every case
- expected proof gap behavior is checked when relevant
- host claim alone does not prove completion
- deterministic evidence can prove completion
- failed verification becomes failed or not_proven as appropriate
- telemetry is present for every case
- telemetry does not read raw evidence content for cost calculation
- telemetry field names match their actual meaning
- summary JSON and Markdown report are generated
- existing sidecar and pi-shadow tests still pass

8. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not build the full context bundle system.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

Do not add files or content containing the user specified banned terms.

9. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

All three must pass.

If any command fails, the milestone is not complete.

10. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.20 software benchmark and context cost baseline.
