# Salvaged Obligations

Extracted from the v1 `project-development-feedback` subsystem before removal — 78 test files, 32,727
lines, 707 assertion titles. Each entry is a candidate obligation for Blocks 3 and 4.

**Status: candidates, not commitments.** This file is an input to norm-pack authoring and to the norm
language requirements list. It is not a specification and it does not obligate anything.

## Correction to the salvage premise

An earlier revision of `scope-control.md` claimed the 32,727 lines of v1 tests were the subsystem's
real asset because they encode failure modes. **That was partly wrong**, and measuring it changed what
is worth taking.

Keyword density across v1 test files versus all other test files:

| Concept | v1 | non-v1 |
| --- | --- | --- |
| `stale` | **0** | 189 |
| `uncertain` | **0** | 314 |
| `ownership` | 7 | 416 |
| `canonical` | 13 | 398 |
| `conflict` / `supersed` | 3 | 134 |
| `no-replace` | **0** | 3 |
| `metadata` | **717** | 260 |
| `replay` | **197** | 63 |
| `denied` | **234** | 101 |

Staleness, uncertainty, ownership retention, and canonical identity are **v2 inventions that already
live in the retained code**. Salvaging them from v1 would be copying a weaker earlier draft.

What v1 uniquely concentrated on is narrower and more useful: **metadata must not become evidence**,
**read failures must stay attributed**, and **admission requires a complete pointer**. Those three
families are what follows.

---

## Family A — Metadata cannot become evidence

The largest and most distinctive v1 contribution (717 metadata references against 260 elsewhere). It
is the concrete, testable form of the `AGENTS.md` authority model.

Representative assertions, verbatim:

- `audit fails unsafe boundary flags without making metadata proof evidence`
- `audits unsafe result boundary flags as failed without treating metadata as proof`
- `does not report obligation closure from projected metadata when proof results do not change`
- `keeps admitted pointers metadata-only for later RunInputs projection`
- `keeps read-only inventory metadata out of proof evidence surfaces`
- `returns guarded_failed output for unsafe metadata without proof success or raw content`
- `verifies a passed compact metadata chain without allowing finalization`
- `reevaluate_proof uses explicit local preview input and keeps output metadata-only`
- `builds ready, partial, blocked, and failed projections from v0.77 metadata only`

**Obligation candidates**

| Candidate | Statement |
| --- | --- |
| `metadata.no-closure-from-projection` | A projection derived from metadata may not close an obligation. |
| `metadata.no-finalization-from-chain` | A validated metadata chain may not authorize finalization. |
| `metadata.pointer-stays-metadata` | An admitted pointer remains metadata until an explicit reader loads it under a closure rule. |
| `metadata.no-raw-content-in-output` | Metadata-classified output may not carry raw evidence content. |
| `metadata.unsafe-flag-fails-closed` | An unsafe boundary flag fails the audit rather than downgrading to a warning. |

**Language requirement.** These assert over the *authority class* of a fact, not its value. The norm
language must let an obligation reference the authority level of the evidence it reads and reject
blocking severity over A3/A4 — already listed as a hard constraint in
[`norm-language.md`](norm-language.md), and this family is the evidence that it is load-bearing rather
than theoretical.

---

## Family B — Read failures stay attributed

234 `denied` references against 101 elsewhere. Directly implements the `AGENTS.md` rule that a failed
read must never be coerced into empty content.

Representative assertions, verbatim:

- `rejects absolute, parent traversal, unlisted, disabled, and oversized reads without leaking content`
- `returns missing, denied path, directory denied, and oversized without raw content`
- `returns blocked for denied selected evidence`
- `returns guarded_repair for missing selected evidence`
- `requires stronger evidence for missing, oversized, or hash-missing selected evidence`
- `rejects unknown modes, missing payloads, unknown payload keys, and raw content carriers`
- `audits dry-run inventory as passed, partial, denied, and failed without reading workspace state`

**Obligation candidates**

| Candidate | Statement |
| --- | --- |
| `read.failure-cause-preserved` | A failed read reports its distinct cause — missing, unreadable, denied, oversized, invalid, stale — and never an empty value. |
| `read.denial-does-not-leak` | A denial reports the identity of what was denied without any of its content. |
| `read.escalates-authority-on-failure` | Evidence that failed to read requires stronger evidence to close the same obligation, not weaker. |
| `read.containment-enforced` | Absolute paths, parent traversal, and unlisted paths are denied before reading. |

**Language requirement.** A failure is a **typed value with a cause**, not a boolean. An obligation
must be able to branch on the cause. This is not in the current seven-literal `requiredWhen` design
and should be added to the requirements list.

---

## Family C — Admission requires a complete pointer

Representative assertions, verbatim:

- `rejects admitted pointer payloads without usable hash metadata`
- `rejects projection when required pointer metadata is missing or unsafe`
- `accepts only ready candidates with continue feedback, hash metadata, clean links, and A0 or A1 authority`
- `requires final proof summary pointers to verdict.json and ledger.json`
- `requires verification command pointers to reference accepted evidence returns`
- `requires repair packet checkpoint and workspace revision binding`
- `rejects policy blocks and source or target link mismatches for binding`
- `projects admitted pointers into controlled evidence inputs without mutating baseline RunInputs`

**Obligation candidates**

| Candidate | Statement |
| --- | --- |
| `admission.pointer-completeness` | A pointer without hash, size, and resolvable path is not admissible. |
| `admission.authority-floor` | Admission of a blocking-obligation candidate requires A0 or A1 authority. |
| `admission.link-integrity` | Source and target links must both resolve; a mismatch fails closed. |
| `admission.no-baseline-mutation` | Projecting admitted evidence must not mutate baseline `RunInputs`. |

**Note on overlap.** v2 reimplemented admission as `supervisor-admission` and retains it. Before
adopting any candidate here, compare against the retained implementation and keep the stronger. v1's
distinctive contribution is the **audit that independently recomputes** the admission result rather
than trusting it.

---

## Family D — Replay and determinism

197 `replay` references against 63 elsewhere, but this overlaps heavily with retained v2 code.

Representative assertions, verbatim:

- `rejects invalid upstream metadata before emitting artifact text`
- `validates and parses metadata-only session, submission, result, retry, and evidence pointer envelopes`
- `rejects invalid readiness version`

**Assessment.** Weaker salvage. The v2 replay discipline is stricter and already retained. Take the
*shape* of the envelope validation — that every stage validates before emitting — and drop the rest.

---

## Cross-cutting: 115 negative invariants

Of 630 `it` assertions, 115 are phrased negatively: *cannot*, *must not*, *never*, *rejects*,
*refuses*, *does not*, *denies*, *blocks*, *prevents*.

**This ratio is itself the finding.** The v1 subsystem's tests are predominantly about what must *not*
be allowed to happen, which is precisely the shape of a gate obligation. The salvage that matters is
less any individual rule and more the confirmation that **the invariants this project cares about are
naturally expressed as denials with a stated reason** — which is exactly the
`permissionDecision: "deny"` plus `permissionDecisionReason` shape in
[`checkpoint-architecture.md`](checkpoint-architecture.md).

---

## What this adds to the norm language requirements

Beyond the items already in [`norm-language.md`](norm-language.md):

12. **Authority-class predicates.** An obligation must reference the authority level of a fact and be
    validated against it — a blocking obligation over A3/A4 evidence is a format error.
13. **Typed failure causes.** A read failure is a value with a distinguishable cause that an obligation
    can branch on, not a boolean.
14. **Escalation on failure.** An obligation must be able to state that failed evidence requires
    stronger, not weaker, substitute evidence.
15. **Independent audit recomputation.** An obligation result should be recomputable from its inputs by
    a separate path, so a verdict can be checked rather than trusted.

Item 15 is the most interesting and the least covered by existing fitness-function prior art.

---

## What was deliberately not salvaged

- **Staleness, uncertainty, ownership retention, canonical identity** — v2's versions are stricter and
  are retained. See the density table above.
- **The four-mode command workflow** — `prepare_agent_work`, `intake_agent_result`, `admit_evidence`,
  `reevaluate_proof`. This is v1's evidence-acquisition model, superseded by checkpoint acquisition.
- **The contract shapes themselves** — 29,555 lines at a 7.6:1 contract-to-adapter ratio, encoding one
  workflow's shapes rather than reusable primitives.
- **Both preview implementations** — v2's is retained.

Git history holds all of it if a specific shape is needed later.
