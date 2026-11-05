# Maintenance research — five decisions, conclusions only

Status: research complete, nothing implemented, nothing authorized. This page carries the
conclusions so they survive a fresh clone; the full working papers live in the git-ignored
`.wiki/features/` directory and are named per section. No product document, obligation, severity,
grammar, constant, baseline or cheers file was changed by this work.

The reason for the split: `.wiki/` is deliberately untracked, and four of these five papers are
*drafts awaiting an operator decision*, not approved policy. Copying them into `docs/` would let a
later reader mistake a proposal for a decision. What is durable here is the finding and the
question; the draft text stays where it can be reviewed before anything is adopted.

Base: normproof `94d343f`, cheers `a5c600f7`.

## N4a — the vendored fork, classified hunk by hunk

Paper: `.wiki/features/fork-maintenance.md`. Patch: cheers `.normproof/patches/graph.patch`
(6 hunks across two compiled files).

The patch is not one undifferentiated adaptation. Classifying each hunk against upstream at
`d18beb4` gives three categories, and only one of them still needs to be carried:

| Class | Hunks | What it means for the next refresh |
| --- | --- | --- |
| **Upstream already has it** | G2, G4 (whole), and parts of G1, G5 | Drop. `d18beb4` replaced regex extraction with a pinned-TypeScript AST traversal, added TSX and literal-dynamic support, and aborts collection on syntax failure with a typed cause. Carrying the fork's version now would *regress* to looser behaviour. |
| **Upstream lacks it** | E1 (evaluator constant 8192→16384), part of G1 (collector constant), G3 (a stale source comment) | Do not port the constant bump — see N4c. G3 is a comment correction that belongs upstream as prose, not as a compiled patch. |
| **Narrowly scoped correction worth keeping** | part of G5: explicit `.js` may only resolve to its TS/TSX candidate, and explicit `.ts`/`.tsx` only to itself; plus the overflow advice wording | Keep only with positive extensionless/TSX cases and negative explicit-file-to-index cases. |

The practical consequence: **most of the patch is now obsolete**. A refresh should drop G2 and G4
outright and re-derive the rest, rather than replay the patch and hope it still applies. The one
thing that must not be dropped is the explicit-extension restriction in G5.

## N4b — dispositions: two ways out, neither applied

Paper: `.wiki/features/disposition-options.md`.

Reproduced independently: 125 rows, 21 of which name an obligation id no shipped pack defines, and
46 of which name a path absent from the frozen capture. The 46 is a **frozen-snapshot absence
count**, not evidence that those files are gone from today's disk — the paper says so explicitly,
and that correction matters because an earlier analysis (mine) read it as current deletions.

The two groups are disjoint: 21 unknown-id rows and 46 snapshot-absent rows. The remaining 58 are
candidates for revalidation, not confirmed findings.

Two options are written up with patch fragments, and **neither is applied**:

- repair in place — keep only ids the running pack defines, mark historical rows as historical;
- retire the file — if the baseline replaces it, as D20's direction implies.

The file is append-only by its own rule, so neither option may delete a historical row. Choosing
between them is an operator decision, and the paper asks for the deployed profile to be checked
first, because upstream pack membership is not deployed membership.

## N4c — capacity: refuse honestly, do not pick a bigger number

Paper: `.wiki/features/graph-capacity-design.md`. Executes P1-D4 and the P1-C2 correction.

**No grammar change is needed.** `oversized` is already in the failure vocabulary; resource
admission is a collector and engine-reader contract, not a new predicate. If a later implementation
finds it needs a new expression kind, the paper says to stop and return that finding rather than add
one.

The design's position: keep honest refusal as the behaviour available today. A derived resource
budget may only narrow an independently validated implementation envelope — it may not authorize a
larger allocation merely because a workspace accepted a quality baseline. **A quality ratchet and a
resource ceiling are two different controls** and must be reported separately.

It also rules out the tempting implementation: do not allocate a complete oversized graph in order
to discover that it is oversized. The bound has to be enforced before the allocation, not measured
after it.

Not ported: 8192 → 16384, or any other round number. The 9-day headroom figure in the paper is a
dated sample from the existing measurement artifact, not a forecast from this page's date.

## N4d — positioning: drafted, and blocked on a numbering collision

Paper: `.wiki/features/product-position-draft.md`.

The draft argues the product unit is the **norm pack** — a declarative, reviewable statement of
obligations over attributable evidence, compiled into both executable rules and prose — with one
host-neutral judgement path and one Proof Kernel behind it. It is written in the same
Decided / Why / Reversal form the decision file requires, and it is **not submitted**.

One finding is worth carrying here because it is a live collision: **`D21` is already taken.** It
was committed as "The accepted ceiling is per module, not one aggregate number" in `9a7d80e`. The
positioning draft cannot claim that identifier, must not overwrite it, and that existing D21 is not
approval of the positioning question. Whichever comes first, the operator picks the next free
number.

## N4e — acyclic: a narrower claim, drafted only

Paper: `.wiki/features/acyclic-scope-draft.md`.

`source_graph_is_acyclic` asserts one thing: the currently declared edge set has no cycle. It does
not distinguish runtime edges from type-only edges, and it does not carry a path-identity
regression record. The cheers gate `check-import-cycles` checks all three, which is why the two
must not be described as equivalent.

The correction is drafted as an applicable diff and **not applied**, because product prose is on
hold until the positioning decision is made. It adds no obligation and changes no severity; it only
narrows what the existing obligation is said to cover.

## What is still open

| Question | Blocks | Where the reasoning is |
| --- | --- | --- |
| Repair or retire the disposition file | nothing yet | N4b paper |
| Which capacity design to implement, and when | the 8192 constant | N4c paper |
| Whether to adopt the positioning draft, and under which number | any product prose change | N4d paper |
| Whether to apply the acyclic scope correction | the norm-language description | N4e paper |
| Whether the fork stays at all, or is replaced by a pinned release | the next bundle refresh | N4a paper |

None of these is answered by this page. It records that the questions were asked, what the evidence
says, and where the working papers are.
