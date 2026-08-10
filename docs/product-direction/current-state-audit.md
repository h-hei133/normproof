# Current State Audit

Measured against the repository at commit `9d3e530` (2026-08-04). Every number below came from
counting the tree or reading git history, not from documentation claims.

**This is a dated measurement, not a description of the present.** It is kept unrevised because it is
the evidence the direction was decided on; revising it would destroy the record. Blocks 1–3 have since
changed several of the things it measures — most directly the obligation format below, whose ceiling
Block 3 removed. Read [`norm-language.md`](norm-language.md) for current state.

## Method

Module liveness was determined by import graph, not by documentation. A module is "alive" if some
file under `src/` outside its own subtree imports it. Test-only importers do not count as callers,
because a module reachable only from tests is not part of any product surface.

## Finding: six of the seven architecture concepts have no callers

`docs/architecture/NER_ARCHITECTURE.md` defines seven capabilities as the Norm Engineering Runtime.
Their actual import counts from `src/`:

| Architecture concept | Location | Callers in `src/` |
| --- | --- | --- |
| Gate Engine | `engine/gates/` | **0** — referenced only by tests |
| Audit | `engine/audit/` | **0** |
| Evaluation | `engine/evaluation/` | **0** |
| Task IR | `engine/task/` | 1, and only from the older sidecar path |
| Artifact Requirement Compiler | `engine/artifacts/` | 1, same |
| Feedback-to-Norm Proposal | `engine/advisory/` | 1, same |
| Proof Kernel | `engine/proof/` | **14** |

The terminal supervisor's `/np gate` does not use `engine/gates/`. It uses a separate, simpler
implementation in `runtime/agent-gate/`.

The consequence is that the document describing the project's identity describes a system that, on
the current product surface, consists of one component. The other six are either dead or reachable
only through the older file-based sidecar path.

## Finding: one third of the repository serves an abandoned line

The `project-development-feedback` subsystem — the self-development workflow line — has this
footprint:

| Location | Files | Lines |
| --- | --- | --- |
| `src/contracts/proof/project-development-feedback` | 101 | 29,555 |
| `src/adapters/project-development-feedback` | 31 | 3,872 |
| `src/runtime/project-development-feedback` | 3 | 489 |
| `src/policy/project-development-feedback` | 1 | 238 |
| tests referencing it | 78 | 32,727 |
| **Total** | **214** | **66,881** |

That is **72% of `src/contracts`**, 34% of all source, 30% of all test code, and **32% of the
repository**.

The terminal supervisor does not import it. Outside its own subtrees its only consumers in `src/`
are the central contracts barrel and its own policy module. It is a self-contained island, which is
also the good news: it can be removed by disconnecting a small number of references rather than by
refactoring.

## Finding: engineering weight sits almost entirely in orchestration

| Area | Source lines | Test lines |
| --- | --- | --- |
| `contracts` + `runtime` + `adapters` | 93,349 | 87,879 |
| `core` + `engine` | 5,493 | 8,398 |
| benchmark | — | 1,880 |

The proof semantics — the part the product thesis says is the mechanism of the whole thing — is
5.5% of source.

But orchestration is not uniformly waste, and an earlier revision of this directory got that wrong by
recommending the supervisor be frozen wholesale. Measured by subdomain, the supervisor splits roughly
32% checkpoint semantics — publication, repair control, preview, evaluation, admission, completion
claim — against roughly 46% terminal transport and operator mediation. The first group is the product
and is retained; the second is retired. `scope-control.md` carries the per-subdomain split.

The corrected statement: roughly 46% of the repository serves an abandoned product line, and a further
46% of the supervisor serves a transport that the hook surface replaces. The checkpoint semantics
built inside it are salvage, not waste.

## Finding: the norm pack format cannot express a norm

An obligation template is exactly these fields:

```json
{
  "id": "final_answer_exists",
  "title": "Host produced a final answer",
  "type": "final-answer",
  "severity": "blocking",
  "requiredWhen": "always",
  "requiredEvidence": ["final_answer"],
  "closureId": "final_answer_exists",
  "requiredAuthority": "A4"
}
```

`type` and `closureId` select among closure rules hardcoded in TypeScript. `requiredWhen` is not an
expression — it is a fixed enumeration of seven string literals matched in
`src/engine/proof/norm-engine.ts`:

```
always
task.allowsMutation == true
task.allowsMutation == false
task.verification.commands.length > 0
task.mode == read_only
task.mode == controlled_mutation
task.goal includes package.json scripts
```

The last entry is a single software scenario compiled into the evaluation core.

The two non-software packs are structurally empty:

| Pack | Obligations | Distinct `type` | `requiredWhen` | Authority |
| --- | --- | --- | --- | --- |
| `data-analysis-review-v0` | 6 | 1 | all `always` | all `A0` |
| `paper-writing-review-v0` | 7 | 1 | all `always` | all `A0` |

They carry no domain semantics. They are the same evidence-presence check with different evidence
identifiers. None of the cross-domain norm content described in `docs/research/` — claim-to-evidence
binding, citation verification, causal-claim restriction, reporting-guideline selection — is
expressible in this format.

**This is the mechanism behind the fear that additional domains will stall the project.** They will,
because under the current format every domain is an engineering project rather than an authoring
task. See [`norm-language.md`](norm-language.md).

## Finding: five entry points exist, one is being developed

| Adapter | Files | Lines | Last substantive change |
| --- | --- | --- | --- |
| `cli-supervisor` | 65 | 19,018 | 2026-08-04 |
| `project-development-feedback` | 31 | 3,872 | 2026-07-18 |
| `pi-shadow` | 10 | 1,266 | 2026-07-01 — structure lock only |
| `virtual-host` | 1 | 289 | 2026-07-01 — grouping cleanup only |
| `sidecar-file` | 1 | 165 | 2026-06-30 — grouping cleanup only |

The bottom three have been touched in the last five weeks only by mechanical structure and grouping
changes. They are not evolving; they are being maintained, and each still occupies guard entries in
`test/structure.test.ts`.

`sidecar-file` deserves separate note: at 165 lines it is a pure file-in, file-out judge with no
session, socket, lease, or terminal. It is already the primitive the product thesis calls for, and
it has been idle since 2026-06-30.

## Finding: norm capability stopped evolving five weeks before the audit

| Path | Last substantive change |
| --- | --- |
| `norm-packs/` | 2026-07-03 |
| `src/engine/` | 2026-07-19 |
| `src/core/` | 2026-07-19 |

Across the most recent thirty commits, `norm-packs/` was touched in two files.

## Finding: the goal cadence shows a closure loop, not a direction

Goal statements between 2026-07-19 and 2026-08-04 — seventeen days, twenty-six goal revisions:

- eleven consecutive goals on proof publication: candidate, atomic store, lifecycle closure,
  invariant closure, ownership closure, durability recovery closure, commit authorization closure,
  platform boundary, preflight boundary, mutation reporting, real-process acceptance;
- three on stable attach and packaging;
- ten on terminal transport, local control, and operator handoff.

**None touched norm expressiveness, obligation semantics, evidence authority, or domain coverage.**

The revision pattern is diagnostic: each capability spawned two to three follow-on "closure" goals
before it settled. Eleven goal revisions were spent on writing one JSON file to disk atomically.

Commit types corroborate. Across all history the ratio is 91 `feat` to 56 `fix`. Across the most
recent sixty commits it inverts to 4 `feat` to 9 `fix`, concentrated entirely in terminal, local
control, and handoff.

## Finding: the repository's own norms are already implemented, as regular expressions

`test/guard/` and `test/docs/` enforce the invariants of `AGENTS.md` and `STRUCTURE.md` by reading
source files and asserting against them:

```ts
expect(observe).not.toMatch(/from ["'][^"']*(?:evidence-admission|proof-ledger|check-run|publication)/);
expect(observe).not.toMatch(/verdict\.json|ledger\.json|evaluateCompiledRun/);
expect(handler).not.toMatch(/node:fs|readFile|writeFile/);
```

These are norm obligations — authority boundaries, layering rules, containment requirements — written
as brittle pattern assertions with no evidence trail, no obligation identity, no gap report, and no
repair guidance. The project has been hand-implementing its own norm pack in the test suite.

## Meta-finding: the previous self-diagnosis operated at the wrong altitude

`docs/archive/implementation-history/project-architecture-cleanup-diagnosis.md` examined the
29,555-line contract subtree identified above. It correctly named it as the largest architecture
pressure point and rated it high risk. Its remedy:

> **Fix direction:** Continue the existing split pattern. Keep public export names stable, but split
> large contract modules internally into `types.ts`, `constants.ts`, `validators.ts`, `parsers.ts`,
> `builders.ts`, and `audits.ts`

It proposed dividing the files into smaller files. It did not ask whether the subsystem should
exist.

This is the drift mechanism in a single artifact. The project's self-diagnosis has been running at
the altitude of "this file is too large" while the actionable problem was at the altitude of "this
product line is finished." Analysis at the first altitude generates unbounded, locally-correct work
and never terminates.

## What the audit implies

1. The first action the repository needs is **separation** — checkpoint semantics from transport —
   followed by subtraction, not construction.
2. The judge entry point the product thesis requires **already exists** and is 165 lines.
3. The **checkpoint instinct in v2 was right**; the terminal transport it was delivered on was wrong.
   Roughly 6,140 lines of checkpoint semantics are salvage, not waste.
4. The blocking technical constraint is the **norm pack format**, not the proof kernel.
5. Any process that does not include an explicit altitude check will reproduce this outcome.
