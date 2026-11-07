# Graph input research — conclusions only

Status: research complete, nothing implemented, nothing authorized. This page carries the
conclusions so they survive a fresh clone; the working paper lives in the git-ignored
`.wiki/features/graph-input-research.md`. No source, shipped pack, grammar, severity, baseline,
tgz, patch or Cheers file was changed by this work.

The reason for the split is the same as [maintenance-research](maintenance-research.md): `.wiki/`
is deliberately untracked, and this paper is *input to three implementation tasks*, not approved
policy. What is durable here is the finding and the verification plan; the per-case tables stay in
the working paper.

Base: normproof `716cfea`, cheers `5447a538`, Node 24.15.0.

## What was asked

S0 asked for first-hand sources on three unresolved areas — G2's `require` collection, G5's
explicit-path candidates, and G1/E1's resource admission — without redoing a general agent survey,
and without implementing or refreshing anything. Four requirements: classify the four-file,
eleven-call `require` population; consult TypeScript/Node/Bun and dependency-cruiser sources;
compare bounded acquisition designs against N4c; and record every source with version, URL,
location, owner, scope limit, counterexample and planned fixture.

## G2 — the four files and eleven calls

`rg` finds 22 textual candidates under `packages/ts-shell/src`; an AST pass leaves exactly four
files with eleven direct `require(...)` calls. Production 5+2, test 3+1.

| File | Calls | Kind |
| --- | ---: | --- |
| `presentation/themes/assets.ts` | 5 | production, JSON assets |
| `context/request/tokenizer.ts` | 2 | production, package subpath, lazy tables |
| `session/sessionEventCodec.test.ts` | 3 | test, builtins |
| `core/commands/reportCommand.test.ts` | 1 | test, builtin |

Call count and sentinel count are different numbers. The parser keeps one `<runtime-require>` per
file, so four files produce **four** unresolved rows from **eleven** calls. The same two production
files carry seven `nativeRequire` calls and two `createRequire(import.meta.url)` initializers that
the parser does not track at all — it records only the `node:module` import. "Handle calls named
`require`" is therefore not a complete replacement for G2.

## G2 — what the sources actually settle

A literal argument does not establish a binding. TypeScript's compiler API separates the AST from
`program.getTypeChecker().getSymbolAtLocation`; the checker resolves declarations, but a symbol
existing does not prove the function is Node's loader. `function require(x){return x}` and a
parameter named `require` remain ordinary calls. dependency-cruiser's TypeScript and Acorn
extractors compare callee *names* without scope analysis; its `exoticRequireStrings` option is a
configuration list, not a binding proof. Consuming that tool does not close G2 by reputation.

`createRequire` can be identified when the import chain is a confirmed `node:module` builtin.
Renamed imports from a fake module, mutable aliases, parameter shadowing, computed factory
filenames and cross-file re-exports cannot be accepted automatically.

## G5 — explicit path candidates

The current resolver mis-binds three cases, confirmed by running `buildModuleGraph` on in-memory
maps:

| Case | Current result | Contract intent |
| --- | --- | --- |
| `./dep.js` with only `dep/index.ts` | connects `dep/index.ts` | should be unresolved |
| `./dep.ts` with only `dep.tsx` | connects `dep.tsx` | should be unresolved |
| `./dep.ts` with only `dep/index.ts` | connects `dep/index.ts` | should be unresolved |

Negative controls that are already correct and must not be described as bugs: `./dep.js` with only
`dep.js.ts` is unresolved; `./dep.tsx` with only `dep.ts` is unresolved; `./dep.mjs` with only
`dep/index.mts` is unresolved. Extensionless-to-index, `.mjs`→`.mts` and `.cjs`→`.cts` all connect
today and must keep working.

The sources do not license a claim that "TypeScript says exact-only". TypeScript 5.9.3's
`moduleNameResolver` substitutes extensions for *type* resolution and even carries a TODO about
`.tsx` falling back to `.ts`. Node's ESM requires a full extension at runtime; Bun documents a
`js{x}`→`ts{x}` exception. N6's exact-only rule is a **local declared contract choice**, not a
restatement of any of them.

The graph path and the write-facts path share a resolver but not a scope: `facts.ts` resolves the
proposal path without checking the whole module set, while the graph checks candidates against
captured sources. The two must be measured separately and must not grow a second resolver to make
both green.

## G1/E1 — resource admission

Twelve dimensions were examined: directory entries, pending directories and depth, matched paths
and path bytes, file and aggregate source bytes, parser work and retained AST, specifier bytes,
resolved edges and nodes, holes, listing bytes and rows, evaluation traversal, timeout and
settlement, and provenance policy writes. Each has a current owner, a source citation, a
counterexample and a planned measurement.

Three facts worth carrying:

- The collector caps edges at 8192 before appending; the engine reader caps *all listing members*
  at 8192. They are not the same admission rule.
- The reader rejects 8192 edges + 1 hole and 0 edges + 8193 holes, but classifies both as
  `invalid`, not `oversized`. A mixed-hole input therefore fails a rule the collector's own comment
  says always succeeds.
- Directory enumeration reads the whole directory with `readdir` before sorting; matched-path and
  per-file caps do not bound a huge directory, an empty one, or non-regular entries.

No safe envelope was measured. The working paper's probe used in-memory listings and measured no
heap, RSS or latency. Every dimension without an approved budget is `unknown`/`refusal`. The
8192→16384 constant bump is not a resource design.

## The three options, and what each cannot prove

| Option | Cost | Cannot prove |
| --- | --- | --- |
| Keep refusing; retain G2 | fewest changes; existing typed failures stay | not that the old fork is complete, that a binding is a loader, or that capacity is safe |
| Extend the existing collector | reuses parser, capture, module-graph, reader and provenance | a declared graph is not a runtime graph, not type/value semantics, not asset existence |
| Consume a mature tool's evidence | avoids rewriting a general resolver; adds version, config, fs scope, containment and admission cost | not equivalence, not resource safety, not cheaper maintenance; the tool's defaults differ |

If any branch needs ambient `tsconfig`, executing sources, an unbounded checker or a severity
change, it stops and returns to the design choice.

## Handoff

The working paper carries 26 primary sources with pinned versions (TypeScript 5.9.3
`c63de15a`, Node 24.15.0 `84843067`, Bun 1.3.14 `0d9b296a`, dependency-cruiser 18.7.2
`f51bc48d`, enhanced-resolve 5.26.0 `c65e40ac`), a 28-case fixed-input script that runs to exit 0,
and per-case tables for N5, N6 and N7. Reproduced during review: all 28 before-results match.

Nothing here authorizes implementation. N5, N6 and N7 each stop at their own boundary — N5 at an
unconfirmed binding or a need to execute source, N6 at a general resolver or scope expansion, N7
at no measured envelope, OOM risk or grammar expansion. The 2026-11-20 return date triggers a
review, not a refresh.
