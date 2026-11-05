# Configuration consumer corpus

The two `RuntimeConfig` members in each `runtime-config.ts` are verbatim field-line excerpts
from the operator-designated source contract at commit
`a5c600f78a800ca6517d6dc1a9ab3112125ef869`, `packages/ts-shell/src/config/runtimeConfig.ts`:
`readonly maxTurns: number;` and `readonly enableMcpTools: boolean;`. The enclosing interface is
retained; unrelated members and dependencies are omitted. These are tracked copies, not links.
The readers are synthetic mutations with a manually specified oracle; they do not claim to be a
copy of the production reader implementation or full source-tree conformance.

Every case is a complete independent capture root. `readers.spec.ts` provides a test-only read
even where the production reader is removed. It must never satisfy the obligation. No fixture
or harness reads the original repository. The malformed source is deliberately excluded from
the repository TypeScript compilation, just like the existing module-extraction corpus; the
collector compiles its captured bytes in the experiment.

The criteria were registered in `docs/architecture/config-consumer-experiment.md` before
implementation. `profile.json` is the fixed existing-grammar obligation used in every case.
