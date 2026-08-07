# NormProof Documentation Status

This page is the navigation contract for documentation. It distinguishes current guidance,
executable truth, compatibility material, research, and historical archives.

## Active hierarchy

Read these in order for current work:

1. `AGENTS.md` — long-lived invariants and ownership rules.
2. `docs/product-direction/` — where the project is going and why, including the keep, retire, and
   not-doing lists. States direction only; it grants no authority and overrides no invariant.
3. `GOAL.md` — task input only while it describes the current repository task and its change boundary.
4. `README.md` — current user-facing behavior and entry points.
5. `STRUCTURE.md` — source/test ownership and architecture locks.
6. `docs/architecture/NER_ARCHITECTURE.md` — durable Norm Engineering Runtime identity.
7. `docs/architecture/current-implementation-system-map.md` — implementation map.
8. `docs/architecture/normproof-v2-plan/` — the terminal supervisor plan. The capability it
   describes is implemented and frozen; read it as a record of what was built, not as the current
   target. `docs/product-direction/` supersedes it as direction.
9. `docs/runbooks/internal-supervisor.md` — the operator procedure for that frozen surface.

`docs/product-direction/INDEX.md` is the entry point when the question is "what should be built
next". The documents below it describe current implemented behavior and remain the reference when
the question is "what does the system do today".

Completed task files are historical records, not permanent implementation truth. Code and tests are executable truth. In particular, `src/contracts`, `src/core`, `src/engine`,
`src/runtime`, and `src/adapters` own behavior; focused tests lock contracts and boundaries.

## Compatibility maintenance

The following material remains addressable because tests, release records, or source comments
reference it. It is not active architecture:

- `docs/architecture/normproof_direction_docs_v049/` — historical direction paths retained for compatibility because executable tests and contract records address them.
- `docs/architecture/project-development-feedback-capability-map.md` — documentation-lock map retained at its established path for executable tests.
- `docs/compatibility/project-development/` — project-development module ownership and v1 self-development compatibility material.

These documents must not override the active hierarchy or executable truth.

## Durable research

`docs/research/` preserves long-term evidence-authority, host-neutral positioning, domain-profile,
safety/governance, norm-evolution, gate, evaluation, trace, replay, and context-cost research.
Research is historical context and does not define current implementation behavior.

## Archive

`docs/archive/` contains completed plans, obsolete planning packages, and historical records.
The obsolete v0.6 and detachable-harness packages are consolidated under
`docs/archive/obsolete-planning-2026-06/`; their manifests and indexes resolve within that
archive. Completed Superpowers plans and specs are under
`docs/archive/implementation-history/superpowers/`. Releases and
dogfood records are preserved as evidence of what happened, not as current requirements.

Archived documents do not define behavior, proof truth, storage layout, or milestone scope.

## Truth rule

`AGENTS.md` defines invariants. `GOAL.md` is authoritative only while it matches the current
repository task; otherwise it is historical task input. Current docs describe the implementation,
and code/tests decide executable behavior. `verdict.json` and `ledger.json` remain proof truth;
checkpoints, observations, verification results, gates, repair packets, session state, hashes, and
meta files remain process records.

## Current-capability synchronization

When a change moves a capability from planned to implemented, update the active hierarchy in the
same change. At minimum, check the current user surface, structure ownership, implementation map,
v2 plan summary, and operator procedure:

- `README.md`
- `STRUCTURE.md`
- `docs/architecture/current-implementation-system-map.md`
- `docs/architecture/normproof-v2-plan/INDEX.md`
- the affected documents under `docs/architecture/normproof-v2-plan/`
- `docs/runbooks/internal-supervisor.md`

Keep capability levels distinct. A stable local command, a private installable archive, automated
installed dogfood, registry publication, public release readiness, additional platform support,
and completed human usability acceptance are separate claims. Implementing an earlier level must
not be described as implementing a later one.

Transport documentation must keep implemented, planned, and unsupported transport capabilities in
separate groups. Synchronize data-plane ownership, local control, adapter capabilities, delivery versus
operator handoff, settlement, and transport-independent proof authority across the active hierarchy.
The operator runbook must describe planned terminal behavior as unavailable and must not list planned
controls as usable commands.

Do not mass-update compatibility, research, release, dogfood-run, or archive documents to make them
sound current. Preserve them as dated records and correct only active documents that claim to
describe the present implementation.
