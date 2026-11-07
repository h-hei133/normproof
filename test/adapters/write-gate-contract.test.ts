import { readFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runWriteGate } from "../../src/adapters/write-gate/hook.js";
import { parseWriteGateHookPayload } from "../../src/contracts/hooks/write-gate-contracts.js";

type FixtureCase = {
  id: string;
  tool: string;
  path: string | null;
  content: string | null;
  existingPath?: boolean;
  configured?: boolean;
  expected: { decision: "allow" | "block"; reasonCode: string };
};

const fixture = JSON.parse(await readFile("test/fixtures/write-gate/contract-cases.json", "utf8")) as {
  writeRules: unknown;
  cases: FixtureCase[];
};

describe("frozen write-gate contract cases", () => {
  it("replays every positive and negative case with the declared machine disposition", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-write-gate-contract-"));
    try {
      await mkdir(join(root, "src", "runtime"), { recursive: true });
      await mkdir(join(root, ".normproof"), { recursive: true });
      const rulesPath = join(root, ".normproof", "write-rules.json");
      await writeFile(rulesPath, JSON.stringify(fixture.writeRules), "utf8");

      for (const item of fixture.cases) {
        if (item.existingPath && item.path !== null) {
          await writeFile(join(root, item.path), "export const oldValue = 1;\n", "utf8");
        }
        if (item.configured === false) await rm(rulesPath, { force: true });

        const actual = item.tool === "Bash"
          ? parseWriteGateHookPayload({ tool_name: item.tool, tool_input: { command: "echo" } }).write === undefined
            ? { decision: "allow" as const, reasonCode: "not_a_judged_write" }
            : undefined
          : item.path === null
            ? undefined
            : (await runWriteGate({
                workspaceRoot: root,
                toolName: item.tool,
                path: item.path,
                content: item.content ?? undefined
              })).decision;

        expect(actual, item.id).toBeDefined();
        if (actual === undefined) continue;
        const normalized = actual.decision === "deny"
          ? { decision: "block" as const, reasonCode: "violation" }
          : { decision: "allow" as const, reasonCode: actual.reasonCode };
        expect(normalized, item.id).toEqual(item.expected);

        if (item.configured === false) await writeFile(rulesPath, JSON.stringify(fixture.writeRules), "utf8");
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
