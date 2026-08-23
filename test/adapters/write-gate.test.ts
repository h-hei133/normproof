import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { runWriteGate, runWriteGateHook } from "../../src/adapters/write-gate/hook.js";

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
   * needs. Masking comes from the collector's own masker, so a name written in a comment or a string is not
   * a declaration on either side of the boundary — the gate counts what the judge counts.
   */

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

      expect(result.decision.decision).toBe("allow");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
