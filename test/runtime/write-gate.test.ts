import { describe, expect, it } from "vitest";
import { validateWriteRuleSet, type WriteRuleSet } from "../../src/contracts/hooks/write-rule-contracts.js";
import { decideWriteGate, type WriteGateFacts } from "../../src/runtime/write-gate/decision.js";
import {
  buildWriteGateHookOutput,
  parseWriteGateHookPayload
} from "../../src/contracts/hooks/write-gate-contracts.js";

/**
 * The write gate's decision.
 *
 * Two properties carry this block. A rule that fires must name what tripped it, or the agent retries
 * the same write. And a write that violates nothing must be allowed — `product-line.md` requires the
 * false-rejection cost of every tightening to be reported, so the benign corpus below is an assertion
 * rather than a note.
 */

const RULES: WriteRuleSet = validateWriteRuleSet({
  version: "0.1.0",
  rules: [
    {
      kind: "forbiddenImport",
      id: "runtime_must_not_import_adapters",
      message: "Runtime composes lower layers; move the adapter call behind a runtime boundary.",
      from: "src/runtime/**",
      to: "src/adapters/**"
    },
    {
      kind: "directoryCeiling",
      id: "core_file_ceiling",
      message: "src/core holds at most 9 files; group the new responsibility into an existing owner.",
      pattern: "src/core/*.ts",
      limit: 9
    },
    {
      kind: "pathBoundary",
      id: "no_writes_outside_source",
      message: "Writes are confined to src and test.",
      allow: ["src/**", "test/**"],
      deny: ["**/node_modules/**"]
    },
    {
      kind: "filenameTokens",
      id: "no_phase_labels_in_filenames",
      message: "Filenames must not carry version or phase labels.",
      tokens: ["-v2", "-mvp", "-temp", "-phase"]
    },
    {
      kind: "moduleFunctionCeiling",
      id: "module_responsibility_ceiling",
      message: "A module declares at most 20 function-like names; split it rather than accumulating behaviour.",
      limit: 20
    }
  ]
});

function facts(overrides: Partial<WriteGateFacts> & { relativePath: string }): WriteGateFacts {
  return {
    declaredImports: [],
    directoryCounts: {},
    declaredFunctionCount: 0,
    isNewFile: true,
    ...overrides
  };
}

function decide(f: WriteGateFacts) {
  return decideWriteGate({
    write: { toolName: "Write", path: f.relativePath, content: undefined },
    facts: f,
    rules: RULES
  });
}

describe("forbidden import rule", () => {
  it("denies a runtime module importing an adapter, naming the import", () => {
    const result = decide(facts({
      relativePath: "src/runtime/thing.ts",
      declaredImports: ["src/adapters/sidecar-file/cli.ts"]
    }));

    expect(result.decision).toBe("deny");
    if (result.decision !== "deny") return;
    expect(result.reason).toContain("runtime_must_not_import_adapters");
    expect(result.reason).toContain("src/adapters/sidecar-file/cli.ts");
    // The repair, not only the refusal.
    expect(result.reason).toContain("move the adapter call behind a runtime boundary");
  });

  it("allows the same import from a layer the rule does not name", () => {
    const result = decide(facts({
      relativePath: "src/adapters/other/thing.ts",
      declaredImports: ["src/adapters/sidecar-file/cli.ts"]
    }));
    expect(result.decision).toBe("allow");
  });

  it("allows a runtime module importing a permitted layer", () => {
    const result = decide(facts({
      relativePath: "src/runtime/thing.ts",
      declaredImports: ["src/core/verdict.ts", "src/contracts/base/types.ts"]
    }));
    expect(result.decision).toBe("allow");
  });

  it("allows a known empty import projection", () => {
    // The pure decision consumes collected facts; missing host content is handled by the adapter.
    const result = decide(facts({ relativePath: "src/runtime/thing.ts", declaredImports: [] }));
    expect(result).toEqual({ decision: "allow", reasonCode: "no_violation" });
  });
});

describe("directory ceiling rule", () => {
  it("allows the write that reaches the limit exactly", () => {
    const result = decide(facts({
      relativePath: "src/core/new-thing.ts",
      directoryCounts: { core_file_ceiling: 8 }
    }));
    expect(result.decision).toBe("allow");
  });

  it("denies the write that would exceed the limit", () => {
    const result = decide(facts({
      relativePath: "src/core/new-thing.ts",
      directoryCounts: { core_file_ceiling: 9 }
    }));

    expect(result.decision).toBe("deny");
    if (result.decision !== "deny") return;
    expect(result.reason).toContain("core_file_ceiling");
    expect(result.reason).toContain("over the declared limit of 9");
  });

  it("allows replacing an existing file at the limit", () => {
    // Replacing a file that already counts toward the ceiling changes nothing. Denying it would
    // block ordinary edits to a directory that is merely full.
    const result = decide(facts({
      relativePath: "src/core/existing.ts",
      directoryCounts: { core_file_ceiling: 9 },
      isNewFile: false
    }));
    expect(result.decision).toBe("allow");
  });

  it("keeps the result unknown when the count is unknown", () => {
    // An unknown count is not a count of zero or a known non-violation.
    const result = decide(facts({ relativePath: "src/core/new-thing.ts", directoryCounts: {} }));
    expect(result).toEqual({ decision: "allow", reasonCode: "could_not_decide" });
  });
});

describe("path boundary rule", () => {
  it("denies a write outside every allowed boundary", () => {
    const result = decide(facts({ relativePath: "docs/notes.md" }));
    expect(result.decision).toBe("deny");
    if (result.decision !== "deny") return;
    expect(result.reason).toContain("no_writes_outside_source");
    expect(result.reason).toContain("outside every allowed boundary");
  });

  it("denies a write inside a denied boundary even when allowed elsewhere", () => {
    const result = decide(facts({ relativePath: "src/node_modules/thing.ts" }));
    expect(result.decision).toBe("deny");
    if (result.decision !== "deny") return;
    expect(result.reason).toContain("denied boundary");
  });

  it("allows a write inside the boundary", () => {
    expect(decide(facts({ relativePath: "src/runtime/ok.ts" })).decision).toBe("allow");
    expect(decide(facts({ relativePath: "test/guard/ok.test.ts" })).decision).toBe("allow");
  });
});

describe("filename discipline rule", () => {
  it("denies a new filename carrying a forbidden token", () => {
    const result = decide(facts({ relativePath: "src/runtime/thing-v2.ts" }));
    expect(result.decision).toBe("deny");
    if (result.decision !== "deny") return;
    expect(result.reason).toContain("no_phase_labels_in_filenames");
    expect(result.reason).toContain("-v2");
  });

  it("matches case-insensitively", () => {
    // A naming rule that `-V2` evades while `-v2` trips is a rule that does not hold.
    expect(decide(facts({ relativePath: "src/runtime/Thing-V2.ts" })).decision).toBe("deny");
  });

  it("does not judge an existing file's name", () => {
    // Renaming discipline cannot apply retroactively; denying every edit would make it unfixable.
    const result = decide(facts({ relativePath: "src/runtime/legacy-v2.ts", isNewFile: false }));
    expect(result.decision).toBe("allow");
  });

  it("matches the filename, not the directory", () => {
    expect(decide(facts({ relativePath: "src/runtime/-temp/ok.ts" })).decision).toBe("allow");
  });
});

describe("false rejection", () => {
  it("allows every write in a benign corpus", () => {
    // The measurement `product-line.md` requires: a tightening that raises this count fails here
    // rather than being discovered as a complaint about the gate.
    const benign: WriteGateFacts[] = [
      facts({ relativePath: "src/runtime/ordinary.ts", declaredImports: ["src/core/verdict.ts"] }),
      facts({ relativePath: "src/core/helper.ts", directoryCounts: { core_file_ceiling: 4 } }),
      facts({ relativePath: "test/guard/new-check.test.ts" }),
      facts({ relativePath: "src/adapters/write-gate/hook.ts", declaredImports: ["src/runtime/write-gate/decision.ts"] }),
      facts({ relativePath: "src/contracts/hooks/thing.ts" }),
      facts({ relativePath: "test/engine/proof/expression/case.test.ts" }),
      facts({ relativePath: "src/runtime/existing.ts", isNewFile: false }),
      facts({ relativePath: "src/engine/proof/closures/presence.ts", declaredImports: ["src/contracts/base/types.ts"] })
    ];

    expect(benign.map(f => decide(f))).toEqual(benign.map(() => ({ decision: "allow", reasonCode: "no_violation" })));
  });
});

describe("multiple violations", () => {
  it("reports every rule that fired, not only the first", () => {
    const result = decide(facts({
      relativePath: "docs/thing-mvp.ts",
      declaredImports: []
    }));

    expect(result.decision).toBe("deny");
    if (result.decision !== "deny") return;
    expect(result.reason).toContain("no_writes_outside_source");
    expect(result.reason).toContain("no_phase_labels_in_filenames");
  });
});

describe("hook wire", () => {
  it("emits the shared PreToolUse subset on deny", () => {
    const output = buildWriteGateHookOutput({ decision: "deny", reason: "because" });
    expect(output).toEqual({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: "because"
      }
    });
    // Codex rejects `continue: false` on this event with an explicit error, so emitting it would
    // make the gate silently host-specific.
    expect(JSON.stringify(output)).not.toContain("continue");
  });

  it("emits nothing on allow, so silence falls through to the host", () => {
    expect(buildWriteGateHookOutput({ decision: "allow", reasonCode: "no_violation" })).toBeUndefined();
  });

  it("reads a write from a host payload", () => {
    const parsed = parseWriteGateHookPayload({
      hook_event_name: "PreToolUse",
      cwd: "/workspace",
      tool_name: "Write",
      tool_input: { file_path: "src/a.ts", content: "export const a = 1;" }
    });

    expect(parsed.cwd).toBe("/workspace");
    expect(parsed.write).toEqual({ toolName: "Write", path: "src/a.ts", content: "export const a = 1;" });
  });

  it("keeps an explicitly empty content string as known input", () => {
    const parsed = parseWriteGateHookPayload({
      tool_name: "Write",
      tool_input: { file_path: "src/empty.ts", content: "" }
    });

    expect(parsed.write).toEqual({ toolName: "Write", path: "src/empty.ts", content: "" });
  });

  it.each(["Write", "Edit"])("preserves %s explicit full replacement content", toolName => {
    expect(parseWriteGateHookPayload({ tool_name: toolName, tool_input: { path: "src/a.ts", content: "export const a = 1;" } }).write)
      .toEqual({ toolName, path: "src/a.ts", content: "export const a = 1;" });
  });

  it.each([
    { old_string: "old", new_string: "export const next = 1;" },
    { oldText: "old", newText: "export const next = 1;" },
    { edits: [{ oldText: "old", newText: "next" }] },
    { new_source: "export const next = 1;" },
    { text: "export const next = 1;" }
  ])("does not project partial content as a complete replacement: %j", operation => {
    const partial = { tool_name: "Edit", tool_input: { path: "src/a.ts", ...operation } };
    expect(parseWriteGateHookPayload(partial).write).toEqual({ toolName: "Edit", path: "src/a.ts", content: undefined });
    expect(parseWriteGateHookPayload({ ...partial, tool_input: { ...partial.tool_input, content: "decoy" } }).write?.content)
      .toBeUndefined();
  });

  it.each(["NotebookEdit", "MultiEdit", "apply_patch"])("leaves %s outside single-file replacement coverage", toolName => {
    expect(parseWriteGateHookPayload({ tool_name: toolName, tool_input: { path: "src/a.ts", content: "decoy", new_source: "next" } }).write)
      .toBeUndefined();
  });

  it.each([
    { files: [{ path: "src/b.ts", content: "next" }] },
    { targets: ["src/a.ts", "src/b.ts"] },
    { operations: [{ path: "src/b.ts", content: "next" }] },
    { edits: [{ path: "src/a.ts", oldText: "old", newText: "next" }, { path: "src/b.ts", oldText: "old", newText: "next" }] },
    { edits: [{ file_path: "src/b.ts", old_string: "old", new_string: "next" }] },
    { edits: [{ path: "src/a.ts", file_path: "src/b.ts", oldText: "old", newText: "next" }] }
  ])("does not project a multiple-target payload as one write: %j", operation => {
    for (const toolName of ["Write", "Edit"]) {
      expect(parseWriteGateHookPayload({ tool_name: toolName,
        tool_input: { path: "src/a.ts", content: "decoy", ...operation } }).write).toBeUndefined();
    }
  });

  it("preserves single-target partial edits with pathless or matching target entries", () => {
    for (const edits of [
      [{ oldText: "old", newText: "next" }],
      [{ path: "src/a.ts", oldText: "old", newText: "next" }, { file_path: "src/a.ts", oldText: "other", newText: "next" }]
    ]) {
      expect(parseWriteGateHookPayload({ tool_name: "Edit", tool_input: { path: "src/a.ts", content: "decoy", edits } }).write)
        .toEqual({ toolName: "Edit", path: "src/a.ts", content: undefined });
    }
  });

  it("names no write for a tool the gate does not judge", () => {
    // Guessing which argument of an unknown tool is a path would deny writes the author never made.
    expect(parseWriteGateHookPayload({ tool_name: "Bash", tool_input: { command: "ls" } }).write).toBeUndefined();
    expect(parseWriteGateHookPayload({ tool_name: "Read", tool_input: { file_path: "src/a.ts" } }).write).toBeUndefined();
  });

  it("names no write for a malformed payload", () => {
    expect(parseWriteGateHookPayload(null).write).toBeUndefined();
    expect(parseWriteGateHookPayload("nonsense").write).toBeUndefined();
    expect(parseWriteGateHookPayload({ tool_name: "Write" }).write).toBeUndefined();
    expect(parseWriteGateHookPayload({ tool_name: "Write", tool_input: {} }).write).toBeUndefined();
  });
});

describe("write rule validation", () => {
  it("rejects a regular expression where a bounded glob is required", () => {
    expect(() => validateWriteRuleSet({
      version: "0.1.0",
      rules: [{ kind: "forbiddenImport", id: "a", message: "m", from: "(src|test)/**", to: "x/**" }]
    })).toThrow(/bounded glob, not a regular expression/);
  });

  it("rejects unknown fields, unknown kinds, and duplicate ids", () => {
    expect(() => validateWriteRuleSet({
      version: "0.1.0",
      rules: [{ kind: "filenameTokens", id: "a", message: "m", tokens: ["x"], extra: 1 }]
    })).toThrow(/unknown field: extra/);

    expect(() => validateWriteRuleSet({
      version: "0.1.0",
      rules: [{ kind: "runCommand", id: "a", message: "m" }]
    })).toThrow(/not a supported write rule/);

    expect(() => validateWriteRuleSet({
      version: "0.1.0",
      rules: [
        { kind: "filenameTokens", id: "dup", message: "m", tokens: ["x"] },
        { kind: "filenameTokens", id: "dup", message: "m", tokens: ["y"] }
      ]
    })).toThrow(/id is duplicated/);
  });

  it("has no rule that can read a file or run a command", () => {
    // The same structural property the obligation grammar has: a rule cannot reach for data, because
    // there is no term to write.
    for (const attempt of [
      { kind: "readFile", id: "a", message: "m", path: "/etc/passwd" },
      { kind: "shell", id: "a", message: "m", command: "ls" },
      { kind: "fileContent", id: "a", message: "m", matches: "secret" }
    ]) {
      expect(() => validateWriteRuleSet({ version: "0.1.0", rules: [attempt] }), JSON.stringify(attempt))
        .toThrow(/not a supported write rule/);
    }
  });

  it("requires a boundary rule to declare something", () => {
    expect(() => validateWriteRuleSet({
      version: "0.1.0",
      rules: [{ kind: "pathBoundary", id: "a", message: "m" }]
    })).toThrow(/must declare allow, deny, or both/);
  });
});

describe("write gate: the responsibility ceiling", () => {
  /**
   * The class the calibration measured. One generated module went from 39 declared names to 61 across two
   * increments while its file count never moved, so the rule that prevents it has to judge **edits** and
   * not only new files — which is the opposite of what the directory ceiling and the filename rule do.
   */

  it("denies a write that declares more names than the ceiling allows", () => {
    const decision = decide(facts({ relativePath: "src/core/service.ts", declaredFunctionCount: 21 }));

    expect(decision.decision).toBe("deny");
    if (decision.decision !== "deny") throw new Error("expected a denial");
    expect(decision.reason).toContain("module_responsibility_ceiling");
    expect(decision.reason).toContain("declares 21 function-like names");
    expect(decision.reason).toContain("limit of 20");
  });

  it("allows a write exactly at the ceiling", () => {
    expect(decide(facts({ relativePath: "src/core/service.ts", declaredFunctionCount: 20, isNewFile: false })))
      .toEqual({ decision: "allow", reasonCode: "no_violation" });
  });

  it("judges an edit to an existing module, not only a new file", () => {
    // The measured failure grows by editing. A rule skipping existing files would miss all of it.
    const decision = decide(
      facts({ relativePath: "src/core/service.ts", declaredFunctionCount: 40, isNewFile: false })
    );

    expect(decision.decision).toBe("deny");
  });

  it("keeps the result unknown with no content to count", () => {
    // Absent is not zero. A tool that edits without reporting full content leaves the gate unable to
    // decide, and reading absence as compliance would pass exactly the writes it cannot see.
    expect(decide(facts({ relativePath: "src/core/service.ts", declaredFunctionCount: undefined })))
      .toEqual({ decision: "allow", reasonCode: "could_not_decide" });
  });

  it("judges only its own span when scoped", () => {
    const scoped = validateWriteRuleSet({
      version: "0.1.0",
      rules: [
        {
          kind: "moduleFunctionCeiling",
          id: "core_only",
          message: "Core modules declare at most 5 names.",
          limit: 5,
          pattern: "src/core/**"
        }
      ]
    });
    const outside = decideWriteGate({
      write: { toolName: "Write", path: "src/runtime/other.ts", content: undefined },
      facts: facts({ relativePath: "src/runtime/other.ts", declaredFunctionCount: 99 }),
      rules: scoped
    });
    const inside = decideWriteGate({
      write: { toolName: "Write", path: "src/core/thing.ts", content: undefined },
      facts: facts({ relativePath: "src/core/thing.ts", declaredFunctionCount: 6 }),
      rules: scoped
    });

    expect(outside.decision).toBe("allow");
    expect(inside.decision).toBe("deny");
  });

  it("refuses a ceiling of zero at validation time", () => {
    // A ceiling of zero denies every module that declares anything, which no workspace can satisfy.
    expect(() =>
      validateWriteRuleSet({
        version: "0.1.0",
        rules: [{ kind: "moduleFunctionCeiling", id: "impossible", message: "m", limit: 0 }]
      })
    ).toThrow(/positive integer/);
  });
});

describe("write gate: required numeric facts", () => {
  const scoped = validateWriteRuleSet({ version: "0.1.0", rules: [
    { kind: "directoryCeiling", id: "core", message: "Keep it small.", pattern: "src/core/*.ts", limit: 2 },
    { kind: "moduleFunctionCeiling", id: "functions", message: "Keep it small.", pattern: "src/core/*.ts", limit: 2 }
  ] });
  const check = (f: WriteGateFacts) => decideWriteGate({
    write: { toolName: "Write", path: f.relativePath, content: undefined }, facts: f, rules: scoped
  });
  const missingFacts: Partial<WriteGateFacts>[] = [
    { directoryCounts: { core: 0 }, declaredFunctionCount: undefined },
    { directoryCounts: {}, declaredFunctionCount: 0 },
    { directoryCounts: {}, declaredFunctionCount: undefined }
  ];

  it.each(missingFacts)("keeps absent applicable numeric facts unknown: %j", supplied => {
    expect(check(facts({ relativePath: "src/core/main.ts", ...supplied })))
      .toEqual({ decision: "allow", reasonCode: "could_not_decide" });
  });

  it("allows known zero and exact ceilings, inapplicable rules and directory replacements", () => {
    for (const f of [
      facts({ relativePath: "src/core/main.ts", directoryCounts: { core: 0 }, declaredFunctionCount: 0 }),
      facts({ relativePath: "src/core/main.ts", directoryCounts: { core: 1 }, declaredFunctionCount: 2 }),
      facts({ relativePath: "docs/notes.md", declaredFunctionCount: undefined }),
      facts({ relativePath: "src/core/main.ts", isNewFile: false, declaredFunctionCount: 2 })
    ]) expect(check(f)).toEqual({ decision: "allow", reasonCode: "no_violation" });
  });

  it("preserves a known violation with another rule's numeric fact unknown", () => {
    expect(check(facts({ relativePath: "src/core/main.ts", declaredFunctionCount: 3 })))
      .toMatchObject({ decision: "deny", reason: expect.stringContaining("functions") });
    expect(check(facts({ relativePath: "src/core/main.ts", directoryCounts: { core: 2 }, declaredFunctionCount: undefined })))
      .toMatchObject({ decision: "deny", reason: expect.stringContaining("core") });
  });
});
