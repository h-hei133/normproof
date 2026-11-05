# Frozen module extraction corpus

`manifest.json` owns the independently authored expected edges, unresolved records, function names,
collection status and verdict for every case. `profile.json` copies the three existing module
obligations without changing expressions or severity. Expectations are never regenerated from the
collector. Change them only for an explicit contract change, with the reason recorded.

Source samples in this directory are inputs, including intentionally invalid TypeScript. They are
excluded from project type checking and copied byte-for-byte by `test/adapters/module-corpus.test.ts`.
JSON imports are excluded from source nodes by an explicit source pattern; this does not verify asset
existence. Unknown source extensions are rejected by the parser boundary.

Symlinks and resource stress fixtures are generated under a unique repository `.tmp/` directory and
removed in `afterEach`; only their recipes and expected outcomes are tracked. The edge stress recipe
has 94 nodes and 8,742 edges against the unchanged 8,192 limit. The path stress recipe has 4,097 paths
against the unchanged 4,096 limit. No machine-specific symlink or large generated graph is stored here.

The supported function metric is unique identifier names per source file: function declarations,
methods/getters/setters and variables directly initialized with functions or arrows. Overloads and
get/set pairs deduplicate by name. Anonymous callbacks, constructors, fields, property assignments,
computed/string/private method names, and alias assignments are outside this metric. This scope
matches the historical AST comparison instrument, not all possible callable values.

`npm test -- --maxWorkers=1 --reporter=verbose test/adapters/module-corpus.test.ts` checks exact
content, soundness, completeness, failed-capture non-emptiness, existing proof outcomes and replay.
Raw capture metadata is identical on replay; ledger/verdict bytes are identical after replacing only
`generatedAt`. A clean empty function list produces the existing advisory `partial`, not a parser
failure. See `docs/validation/module-extraction.md` for measured results and the mutation check.
