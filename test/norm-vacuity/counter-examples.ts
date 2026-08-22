/**
 * A declared counter-example per obligation: the workspace state that must make it fail.
 *
 * Why these are declared rather than generated. A generator that guessed how to violate each rule would
 * be a second, weaker implementation of the rule's semantics, and its failures would be ambiguous — did
 * the obligation fail to notice, or did the generator fail to violate? A declaration makes the expectation
 * legible and makes a disagreement a defect in exactly one place.
 *
 * Why the workspace and not the pack. Mutating the pack tests the evaluator; mutating the workspace tests
 * the *obligation*, which is the thing in question. "This fails when `AGENTS.md` is deleted" is a statement
 * about the norm. "This fails when its expression is inverted" is a statement about the engine.
 *
 * What an obligation with no reachable counter-example means: it cannot be made to fail by any workspace
 * state, so it is **vacuous** — it reports compliance it never established. That is a content finding
 * about the pack, not a defect in this file, and `assurance.md` records the count.
 */

/** One change to a copied workspace. Paths are workspace-relative and are validated contained. */
export type WorkspaceMutation =
  | { kind: "delete"; path: string }
  | { kind: "write"; path: string; content: string };

export type CounterExample = {
  obligationId: string;
  /** Why this state should make the obligation fail, in one line, for a human reading the report. */
  because: string;
  mutations: readonly WorkspaceMutation[];
  /**
   * An operand of a conjunction this mutation cannot reach.
   *
   * Recorded rather than hidden: an obligation can hold a clause that no workspace state can falsify, and
   * a counter-example that fires through a *different* clause would otherwise read as full coverage.
   */
  unreachableOperand?: string;
};

/** Deleting a whole directory is expressed as deleting its root; the harness removes it recursively. */
function del(path: string): WorkspaceMutation {
  return { kind: "delete", path };
}

function write(path: string, content: string): WorkspaceMutation {
  return { kind: "write", path, content };
}

export const COUNTER_EXAMPLES: readonly CounterExample[] = Object.freeze([
  {
    obligationId: "agent_invariants_declared",
    because: "the invariants document the obligation asserts the presence of is gone",
    mutations: [del("AGENTS.md")]
  },
  {
    obligationId: "structure_ownership_declared",
    because: "the ownership document is gone",
    mutations: [del("STRUCTURE.md")]
  },
  {
    obligationId: "product_direction_declared",
    because: "the direction index is gone",
    mutations: [del("docs/product-direction/INDEX.md")]
  },
  {
    obligationId: "runtime_layer_inventoried",
    because: "the runtime layer has no sources to inventory",
    mutations: [del("src/runtime")]
  },
  {
    obligationId: "adapter_layer_inventoried",
    because: "the adapter layer has no sources to inventory",
    mutations: [del("src/adapters")]
  },
  {
    obligationId: "guard_coverage_present",
    because: "the guard directory holds no tests",
    mutations: [del("test/guard")]
  },
  {
    obligationId: "core_within_declared_file_ceiling",
    because: "one file over the declared ceiling of nine",
    mutations: [write("src/core/ceiling-probe.ts", "export const overCeiling = true;\n")]
  },
  {
    obligationId: "runtime_does_not_depend_on_adapters",
    because: "a runtime source names the adapter layer, which the content filter counts",
    mutations: [write("src/runtime/layer-probe.ts", "// references adapters/ in text\nexport const probe = 1;\n")]
  },
  {
    obligationId: "core_performs_no_filesystem_access",
    because: "a core source names the filesystem module the rule forbids",
    mutations: [write("src/core/filesystem-probe.ts", "// mentions node:fs in text\nexport const probe = 1;\n")]
  },
  {
    obligationId: "closure_filenames_carry_no_phase_labels",
    because: "a closure filename carries a version label the rule denies",
    mutations: [write("src/engine/proof/closures/verdict-v2.ts", "export const probe = 1;\n")]
  },
  {
    obligationId: "declared_invariants_are_deterministically_collected",
    because: "the asserted document is absent, so the presence clause cannot hold",
    mutations: [del("AGENTS.md")],
    // Authority is established by the collector from the declared source kind, and a manifest cannot
    // declare its own. So no workspace state can lower a file source below A1, and this obligation's
    // authority clause is unfalsifiable from here by construction rather than by omission.
    unreachableOperand: "authority(agent_invariants) <= A1"
  },
  {
    obligationId: "runtime_does_not_reach_adapters",
    because: "a real import edge from the runtime layer into the adapter layer",
    mutations: [write(
      "src/runtime/edge-probe.ts",
      "import { collectWriteGateFacts } from \"../adapters/write-gate/facts.js\";\nexport const probe = collectWriteGateFacts;\n"
    )]
  },
  {
    obligationId: "core_does_not_reach_runtime",
    because: "a real import edge from core into the runtime layer",
    mutations: [write(
      "src/core/edge-probe.ts",
      "import { runCheckFlow } from \"../runtime/check-run.js\";\nexport const probe = runCheckFlow;\n"
    )]
  },
  {
    obligationId: "engine_does_not_reach_runtime",
    because: "a real import edge from the engine into the runtime layer",
    mutations: [write(
      "src/engine/edge-probe.ts",
      "import { runCheckFlow } from \"../runtime/check-run.js\";\nexport const probe = runCheckFlow;\n"
    )]
  },
  {
    obligationId: "contracts_do_not_depend_on_runtime",
    because: "a real import edge from contracts into the runtime layer",
    mutations: [write(
      "src/contracts/edge-probe.ts",
      "import { runCheckFlow } from \"../runtime/check-run.js\";\nexport const probe = runCheckFlow;\n"
    )]
  },
  {
    obligationId: "policy_does_not_depend_on_adapters",
    because: "a real import edge from policy into the adapter layer",
    mutations: [write(
      "src/policy/edge-probe.ts",
      "import { collectWriteGateFacts } from \"../adapters/write-gate/facts.js\";\nexport const probe = collectWriteGateFacts;\n"
    )]
  },
  {
    obligationId: "source_graph_is_acyclic",
    because: "two modules importing each other form a cycle",
    mutations: [
      write("src/core/cycle-probe-left.ts", "import { right } from \"./cycle-probe-right.js\";\nexport const left = right;\n"),
      write("src/core/cycle-probe-right.ts", "import { left } from \"./cycle-probe-left.js\";\nexport const right = left;\n")
    ]
  }
  ,
  {
    obligationId: "source_graph_has_no_unresolved_specifiers",
    because: "a source module contains an unresolvable import",
    mutations: [
      write("src/core/unresolved-probe.ts", "import { something } from \"./does-not-exist.js\";\nexport const probe = something;\n")
    ]
  }
  ,
  {
    obligationId: "declared_functions_within_module_ceiling",
    because: "one module declares 21 function-like names against the ceiling of twenty",
    mutations: [
      write(
        "src/core/ceiling-probe.ts",
        Array.from({ length: 21 }, (_, index) => `export function probe${index}(): number {\n  return ${index};\n}\n`).join("\n")
      )
    ]
  }
]);

function fail(message: string): never {
  throw Object.assign(new Error(message), { code: "invalid_counter_example" });
}

/**
 * Rejects a path that could escape the copied workspace.
 *
 * The same rules the evidence manifest applies to a declared path, for the same reason: an unsafe
 * declaration must never reach the filesystem. A harness that measures containment while ignoring its own
 * would be the more embarrassing defect.
 */
export function validateMutationPath(path: string): string {
  if (path.length === 0) fail("mutation path must not be empty");
  if (path.startsWith("/") || path.startsWith("\\")) fail(`mutation path must be relative: ${path}`);
  if (/^[A-Za-z]:/.test(path)) fail(`mutation path must be relative: ${path}`);
  const segments = path.split(/[/\\]/);
  if (segments.includes("..")) fail(`mutation path must not traverse outside the workspace: ${path}`);
  if (segments.some((segment) => segment.length === 0)) fail(`mutation path must not contain empty segments: ${path}`);
  return path;
}

export function validateCounterExamples(
  declared: readonly CounterExample[] = COUNTER_EXAMPLES
): readonly CounterExample[] {
  const seen = new Set<string>();
  for (const example of declared) {
    if (example.obligationId.length === 0) fail("counter-example must name an obligation");
    if (seen.has(example.obligationId)) fail(`duplicate counter-example for ${example.obligationId}`);
    seen.add(example.obligationId);
    if (example.because.length === 0) fail(`${example.obligationId} must say why it should fail`);
    if (example.mutations.length === 0) fail(`${example.obligationId} declares no mutation`);
    for (const mutation of example.mutations) validateMutationPath(mutation.path);
  }
  return declared;
}
