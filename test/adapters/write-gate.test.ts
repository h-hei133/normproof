import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { runWriteGate, runWriteGateHook } from "../../src/adapters/write-gate/hook.js";
import { collectWriteGateFacts } from "../../src/adapters/write-gate/facts.js";
import { validateWriteRuleSet } from "../../src/contracts/hooks/write-rule-contracts.js";

/**
 * The write gate as a host actually invokes it.
 *
 * The decision logic is covered in `test/runtime/write-gate.test.ts`; what these cases fix is the
 * adapter's behaviour against a real workspace and a real hook payload — including every way the
 * gate can fail, because a gate that denies on its own bug stops an agent for a reason unrelated to
 * the norms.
 */

const RULES = {
  version: "0.1.0",
  rules: [
    {
      kind: "forbiddenImport",
      id: "runtime_must_not_import_adapters",
      message: "Move the adapter call behind a runtime boundary.",
      from: "src/runtime/**",
      to: "src/adapters/**"
    },
    {
      kind: "directoryCeiling",
      id: "core_file_ceiling",
      message: "src/core holds at most 3 files in this fixture.",
      pattern: "src/core/*.ts",
      limit: 3
    },
    {
      kind: "moduleFunctionCeiling",
      id: "module_responsibility_ceiling",
      message: "A module declares at most 4 function-like names in this fixture.",
      limit: 4
    }
  ]
};

type Workspace = { root: string };

async function makeWorkspace(options: { configured?: boolean } = {}): Promise<Workspace> {
  const root = await mkdtemp(join(tmpdir(), "normproof-write-gate-"));
  await mkdir(join(root, "src", "runtime"), { recursive: true });
  await mkdir(join(root, "src", "core"), { recursive: true });
  await mkdir(join(root, "src", "adapters"), { recursive: true });
  if (options.configured !== false) {
    await mkdir(join(root, ".normproof"), { recursive: true });
    await writeFile(join(root, ".normproof", "write-rules.json"), JSON.stringify(RULES), "utf8");
  }
  return { root };
}

function hookIo(payload: unknown, cwd: string) {
  const out: string[] = [];
  const err: string[] = [];
  return {
    io: {
      stdin: Readable.from([JSON.stringify(payload)]) as unknown as NodeJS.ReadStream,
      stdout: { write: (text: string) => out.push(text) },
      stderr: { write: (text: string) => err.push(text) },
      cwd
    },
    out,
    err
  };
}

describe("write gate against a workspace", () => {
  it("emits explicit unsupported and malformed-input results without changing default silence", async () => {
    for (const [payload, reasonCode] of [
      [JSON.stringify({ tool_name: "Read", tool_input: {} }), "not_a_judged_write"],
      ["invalid json", "could_not_decide"]
    ]) {
      for (const emit of [false, true]) {
        const out: string[] = [];
        await runWriteGateHook({
          stdin: Readable.from([payload]) as unknown as NodeJS.ReadStream,
          stdout: { write: (text) => out.push(text) }, stderr: { write: () => {} },
          cwd: process.cwd(), emitResult: emit
        });
        if (emit) expect(JSON.parse(out.join(""))).toMatchObject({ decision: "allow", reasonCode });
        else expect(out).toEqual([]);
      }
    }
  });

  it("emits distinguishable allow reasons only when --emit-result is requested", async () => {
    const workspace = await makeWorkspace();
    const unconfigured = await makeWorkspace({ configured: false });
    try {
      for (const [cwd, path, reasonCode] of [
        [workspace.root, "src/runtime/ordinary.ts", "no_violation"],
        [unconfigured.root, "src/runtime/ordinary.ts", "not_configured"],
        [workspace.root, "../outside.ts", "could_not_decide"]
      ]) {
        const payload = JSON.stringify({ cwd, tool_name: "Write", tool_input: { file_path: path, content: "export const x = 1;" } });
        for (const emit of [false, true]) {
          const result = spawnSync(process.execPath, ["--import", "tsx", resolve("src/adapters/cli/normproof.ts"),
            "gate", "write", ...(emit ? ["--emit-result"] : [])
          ], { input: payload, encoding: "utf8", timeout: 15_000 });
          expect(result.status, result.stderr).toBe(0);
          if (emit) {
            expect(JSON.parse(result.stdout)).toEqual({ decision: "allow", reasonCode, reason: expect.any(String) });
          } else {
            expect(result.stdout).toBe("");
          }
        }
      }
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
      await rm(unconfigured.root, { recursive: true, force: true });
    }
  }, 30_000);

  it("emits an explicit block while preserving the default denial frame", async () => {
    const workspace = await makeWorkspace();
    try {
      const payload = JSON.stringify({ cwd: workspace.root, tool_name: "Write", tool_input: {
        file_path: "src/runtime/leak.ts", content: 'import { x } from "../adapters/x.js";'
      } });
      const invoke = (emit: boolean) => spawnSync(process.execPath, ["--import", "tsx",
        resolve("src/adapters/cli/normproof.ts"), "gate", "write", ...(emit ? ["--emit-result"] : [])
      ], { input: payload, encoding: "utf8", timeout: 15_000 });
      const before = invoke(false);
      const explicit = invoke(true);
      expect(before.status).toBe(0);
      expect(explicit.status).toBe(0);
      const normal = JSON.parse(before.stdout);
      expect(normal.hookSpecificOutput.permissionDecision).toBe("deny");
      expect(JSON.parse(explicit.stdout)).toEqual({ decision: "block", reasonCode: "violation",
        reason: normal.hookSpecificOutput.permissionDecisionReason });
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  }, 30_000);

  it("denies a forbidden import in a proposed write", async () => {
    const workspace = await makeWorkspace();
    try {
      const result = await runWriteGate({
        workspaceRoot: workspace.root,
        toolName: "Write",
        path: "src/runtime/leak.ts",
        content: 'import { thing } from "../adapters/thing.js";\nexport const leak = thing;\n'
      });

      expect(result.decision.decision).toBe("deny");
      if (result.decision.decision !== "deny") return;
      expect(result.decision.reason).toContain("runtime_must_not_import_adapters");
      expect(result.decision.reason).toContain("src/adapters/thing.ts");
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });

  it("judges type-only relative imports, while aliases stay outside the direct path scope", async () => {
    const workspace = await makeWorkspace();
    try {
      const result = await runWriteGate({
        workspaceRoot: workspace.root,
        toolName: "Write",
        path: "src/runtime/type-leak.ts",
        content: [
          'import type { Thing } from "../adapters/type-only.js";',
          'import { other } from "@/adapters/alias.js";',
          "export const value = [Thing, other];"
        ].join("\n")
      });

      expect(result.decision.decision).toBe("deny");
      if (result.decision.decision !== "deny") return;
      expect(result.decision.reason).toContain("src/adapters/type-only.ts");
      expect(result.decision.reason).not.toContain("alias");
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });

  it("allows an ordinary write", async () => {
    const workspace = await makeWorkspace();
    try {
      const result = await runWriteGate({
        workspaceRoot: workspace.root,
        toolName: "Write",
        path: "src/runtime/ordinary.ts",
        content: 'import { verdict } from "../core/verdict.js";\nexport const x = verdict;\n'
      });

      expect(result.decision).toEqual({ decision: "allow", reasonCode: "no_violation" });
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });

  /**
   * A `.js` specifier names different files in different projects: `x.ts` in TypeScript, `x.js` in
   * plain JavaScript. The gate asks the filesystem which candidate exists, so it denies the real
   * target in both worlds and does not fire on the one the project does not have. Testing only one
   * world is how the previous two attempts each shipped the opposite false negative.
   */
  const jsSpecifierQuadrants = [
    { name: "TypeScript project, rule names the real .ts", file: "legacy.ts", rule: "src/legacy.ts", expected: "deny" },
    { name: "TypeScript project, rule names an absent .js", file: "legacy.ts", rule: "src/legacy.js", expected: "allow" },
    { name: "JavaScript project, rule names the real .js", file: "legacy.js", rule: "src/legacy.js", expected: "deny" },
    { name: "JavaScript project, rule names an absent .ts", file: "legacy.js", rule: "src/legacy.ts", expected: "allow" },
    { name: "both exist, rule names the .ts the graph picks", file: "both", rule: "src/legacy.ts", expected: "deny" },
    { name: "both exist, rule names the .js the graph skips", file: "both", rule: "src/legacy.js", expected: "allow" }
  ] as const;

  for (const quadrant of jsSpecifierQuadrants) {
    it(`resolves a .js specifier against the workspace: ${quadrant.name}`, async () => {
      const workspace = await makeWorkspace();
      try {
        if (quadrant.file === "both") {
          await writeFile(join(workspace.root, "src", "legacy.ts"), "export const value = 1;\n", "utf8");
          await writeFile(join(workspace.root, "src", "legacy.js"), "export const value = 1;\n", "utf8");
        } else {
          await writeFile(join(workspace.root, "src", quadrant.file), "export const value = 1;\n", "utf8");
        }
        await writeFile(join(workspace.root, ".normproof", "write-rules.json"), JSON.stringify({
          version: "0.1.0",
          rules: [{
            kind: "forbiddenImport",
            id: "no_legacy",
            message: "Do not import the legacy module.",
            from: "src/main.ts",
            to: quadrant.rule
          }]
        }), "utf8");

        const result = await runWriteGate({
          workspaceRoot: workspace.root,
          toolName: "Write",
          path: "src/main.ts",
          content: 'import { value } from "./legacy.js";\nexport { value };\n'
        });

        expect(result.decision.decision, quadrant.name).toBe(quadrant.expected);
      } finally {
        await rm(workspace.root, { recursive: true, force: true });
      }
    });
  }

  /** The same ambiguity exists for `.mjs`, `.cjs` and `.jsx`; a `.js`-only fix would leave them broken. */
  it("resolves .mjs, .cjs and .jsx specifiers against the workspace too", async () => {
    const cases = [
      { file: "legacy.mjs", importer: "src/main.mts", specifier: "./legacy.mjs", rule: "src/legacy.mjs" },
      { file: "legacy.cjs", importer: "src/main.mts", specifier: "./legacy.cjs", rule: "src/legacy.cjs" },
      { file: "view.tsx", importer: "src/main.ts", specifier: "./view.jsx", rule: "src/view.tsx" }
    ];
    for (const item of cases) {
      const workspace = await makeWorkspace();
      try {
        await writeFile(join(workspace.root, "src", item.file), "export const value = 1;\n", "utf8");
        await writeFile(join(workspace.root, ".normproof", "write-rules.json"), JSON.stringify({
          version: "0.1.0",
          rules: [{
            kind: "forbiddenImport", id: "no_target", message: "Forbidden.",
            from: item.importer, to: item.rule
          }]
        }), "utf8");

        const result = await runWriteGate({
          workspaceRoot: workspace.root,
          toolName: "Write",
          path: item.importer,
          content: `import { value } from "${item.specifier}";\nexport { value };\n`
        });

        expect(result.decision.decision, `${item.specifier} -> ${item.rule}`).toBe("deny");
      } finally {
        await rm(workspace.root, { recursive: true, force: true });
      }
    }
  });

  it("counts the write's own directory for a ceiling rule", async () => {
    const workspace = await makeWorkspace();
    try {
      for (const name of ["a.ts", "b.ts", "c.ts"]) {
        await writeFile(join(workspace.root, "src", "core", name), "export const x = 1;\n", "utf8");
      }

      const denied = await runWriteGate({
        workspaceRoot: workspace.root,
        toolName: "Write",
        path: "src/core/d.ts",
        content: "export const d = 1;\n"
      });
      expect(denied.decision.decision).toBe("deny");

      // Replacing one of the three is not a fourth file.
      const allowed = await runWriteGate({
        workspaceRoot: workspace.root,
        toolName: "Write",
        path: "src/core/a.ts",
        content: "export const a = 2;\n"
      });
      expect(allowed.decision.decision).toBe("allow");
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });

  it("does not let a ceiling rule fire on an unrelated directory", async () => {
    const workspace = await makeWorkspace();
    try {
      for (const name of ["a.ts", "b.ts", "c.ts", "d.ts", "e.ts"]) {
        await writeFile(join(workspace.root, "src", "runtime", name), "export const x = 1;\n", "utf8");
      }

      const result = await runWriteGate({
        workspaceRoot: workspace.root,
        toolName: "Write",
        path: "src/runtime/f.ts",
        content: "export const f = 1;\n"
      });
      expect(result.decision.decision).toBe("allow");
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });
});

describe("write gate failure behaviour", () => {
  it("allows when the workspace declares no rules", async () => {
    const workspace = await makeWorkspace({ configured: false });
    try {
      const result = await runWriteGate({
        workspaceRoot: workspace.root,
        toolName: "Write",
        path: "src/runtime/leak.ts",
        content: 'import { thing } from "../adapters/thing.js";\n'
      });
      expect(result.decision).toEqual({ decision: "allow", reasonCode: "not_configured" });
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });

  it("allows when the rule file is malformed rather than denying every write", async () => {
    const workspace = await makeWorkspace();
    try {
      await writeFile(join(workspace.root, ".normproof", "write-rules.json"), "{ not json", "utf8");
      const result = await runWriteGate({
        workspaceRoot: workspace.root,
        toolName: "Write",
        path: "src/runtime/leak.ts",
        content: 'import { thing } from "../adapters/thing.js";\n'
      });
      expect(result.decision).toEqual({ decision: "allow", reasonCode: "not_configured" });
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });

  it("allows a write whose path escapes the workspace through a link", async () => {
    const workspace = await makeWorkspace();
    try {
      const outside = join(workspace.root, "..", `outside-${Date.now()}`);
      await mkdir(outside, { recursive: true });
      await symlink(outside, join(workspace.root, "src", "escape"));

      const result = await runWriteGate({
        workspaceRoot: workspace.root,
        toolName: "Write",
        path: "src/escape/thing.ts",
        content: "export const x = 1;\n"
      });

      // Outside the workspace is outside what these rules describe; the host's own permission flow
      // owns that question, and the gate stays silent rather than denying.
      expect(result.decision).toEqual({ decision: "allow", reasonCode: "could_not_decide" });
      await rm(outside, { recursive: true, force: true });
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });

  it("reports an unknown result when an applicable directory count cannot be read", async () => {
    const workspace = await makeWorkspace();
    try {
      await writeFile(join(workspace.root, ".normproof", "write-rules.json"), JSON.stringify({
        version: "0.1.0",
        rules: [{
          kind: "directoryCeiling",
          id: "missing_directory_ceiling",
          message: "The missing directory has a bounded file count.",
          pattern: "src/missing/*.ts",
          limit: 1
        }]
      }));

      const result = await runWriteGate({
        workspaceRoot: workspace.root,
        toolName: "Write",
        path: "src/missing/new.ts",
        content: "export const value = 1;\n"
      });

      expect(result.decision).toEqual({ decision: "allow", reasonCode: "could_not_decide" });
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });
});

describe("write gate hook", () => {
  it("writes the deny wire to stdout and nothing else", async () => {
    const workspace = await makeWorkspace();
    try {
      const { io, out, err } = hookIo({
        hook_event_name: "PreToolUse",
        cwd: workspace.root,
        tool_name: "Write",
        tool_input: {
          file_path: "src/runtime/leak.ts",
          content: 'import { thing } from "../adapters/thing.js";\n'
        }
      }, workspace.root);

      await runWriteGateHook(io);

      // Stdout must parse as JSON on its own: a host that cannot parse it falls through, which turns
      // a denial into an allow.
      const parsed = JSON.parse(out.join(""));
      expect(parsed.hookSpecificOutput.permissionDecision).toBe("deny");
      expect(parsed.hookSpecificOutput.hookEventName).toBe("PreToolUse");
      expect(parsed.hookSpecificOutput.permissionDecisionReason).toContain("runtime_must_not_import_adapters");
      expect(err).toEqual([]);
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });

  it("writes nothing at all when the write is allowed", async () => {
    const workspace = await makeWorkspace();
    try {
      const { io, out } = hookIo({
        hook_event_name: "PreToolUse",
        cwd: workspace.root,
        tool_name: "Write",
        tool_input: { file_path: "src/runtime/ok.ts", content: "export const ok = 1;\n" }
      }, workspace.root);

      await runWriteGateHook(io);
      expect(out).toEqual([]);
    } finally {
      await rm(workspace.root, { recursive: true, force: true });
    }
  });

  it("allows and reports when the payload is not JSON", async () => {
    const out: string[] = [];
    const err: string[] = [];
    await runWriteGateHook({
      stdin: Readable.from(["not json at all"]) as unknown as NodeJS.ReadStream,
      stdout: { write: (t: string) => out.push(t) },
      stderr: { write: (t: string) => err.push(t) },
      cwd: process.cwd()
    });

    expect(out).toEqual([]);
    expect(err.join("")).toContain("normproof write gate could not run");
  });

  it("allows a tool it does not judge without touching the workspace", async () => {
    const { io, out } = hookIo(
      { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "rm -rf /" } },
      process.cwd()
    );
    await runWriteGateHook(io);
    expect(out).toEqual([]);
  });
});

describe("write gate: counting a module's declarations from content alone", () => {
  /**
   * The only rule here that needs no workspace read: the proposed content carries everything the decision
   * needs. Parsing comes from the collector's own AST parser, so a name written in a comment or a string is not
   * a declaration on either side of the boundary — the gate counts what the judge counts.
   */

  it("preserves invalid syntax as failed facts instead of zero functions", async () => {
    const { root } = await makeWorkspace();
    try {
      const result = await collectWriteGateFacts({ toolName: "Write", path: "src/core/broken.ts", content: "function broken( {" }, root, validateWriteRuleSet(RULES));
      expect(result).toEqual({ failure: "invalid: source has parser diagnostics" });
      expect(result).not.toHaveProperty("facts");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("shares lexical path mapping with the graph without claiming graph candidates", async () => {
    const { root } = await makeWorkspace();
    try {
      const result = await collectWriteGateFacts({
        toolName: "Write",
        path: "src/runtime/new.ts",
        content: 'import "./component.js";\n'
      }, root, validateWriteRuleSet(RULES));

      expect(result).toEqual({
        facts: {
          relativePath: "src/runtime/new.ts",
          declaredImports: ["src/runtime/component.ts"],
          directoryCounts: {},
          isNewFile: true,
          declaredFunctionCount: 0
        }
      });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("keeps the existing mappings for other explicit and extensionless specifiers", async () => {
    const { root } = await makeWorkspace();
    try {
      const result = await collectWriteGateFacts({
        toolName: "Write",
        path: "src/runtime/new.ts",
        content: [
          'import "./explicit.ts";',
          'import "./explicit.tsx";',
          'import "./extensionless";',
          'import "./module.mjs";',
          'import "./module.cjs";',
          'import "./module.mts";',
          'import "./module.cts";'
        ].join("\n")
      }, root, validateWriteRuleSet(RULES));

      expect(result).toMatchObject({
        facts: {
          declaredImports: [
            "src/runtime/explicit.ts",
            "src/runtime/explicit.tsx",
            "src/runtime/extensionless.ts",
            "src/runtime/module.mts",
            "src/runtime/module.cts",
            "src/runtime/module.mts",
            "src/runtime/module.cts"
          ]
        }
      });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("denies content declaring more function-like names than the ceiling", async () => {
    const { root } = await makeWorkspace();
    try {
      const content = Array.from({ length: 5 }, (_, i) => `export function fn${i}(): void {}`).join("\n");
      const result = await runWriteGate({
        workspaceRoot: root,
        toolName: "Write",
        path: "src/core/wide.ts",
        content
      });

      expect(result.decision.decision).toBe("deny");
      if (result.decision.decision !== "deny") throw new Error("expected a denial");
      expect(result.decision.reason).toContain("declares 5 function-like names");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("does not count names that appear only in comments or strings", async () => {
    const { root } = await makeWorkspace();
    try {
      const content = [
        "// function ghostOne(): void {}",
        "/* const ghostTwo = () => {}; */",
        'const doc = "function ghostThree() {}";',
        "export function realOne(): void {}",
        "export const realTwo = (): void => {};",
        "export const used = [doc, realOne, realTwo];"
      ].join("\n");
      const result = await runWriteGate({
        workspaceRoot: root,
        toolName: "Write",
        path: "src/core/commented.ts",
        content
      });

      // Three real declarations against a ceiling of four. Unmasked it would count six and deny.
      expect(result.decision.decision).toBe("allow");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("stays silent when the host sends no content", async () => {
    const { root } = await makeWorkspace();
    try {
      const result = await runWriteGate({
        workspaceRoot: root,
        toolName: "Edit",
        path: "src/core/unknown.ts",
        content: undefined
      });

      // The host permission wire remains silent, but the explicit adapter result must retain that
      // the applicable import/function rules could not be judged from missing content.
      expect(result.decision).toEqual({ decision: "allow", reasonCode: "could_not_decide" });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
