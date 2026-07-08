import { mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import type { EvidencePointer } from "../../src/contracts/base/types.js";
import { buildProofLedger } from "../../src/core/proof-ledger.js";
import { evaluateCompiledRun } from "../../src/engine/proof/norm-engine.js";
import {
  buildSelfDevelopmentLocalProofPreviewRuntime,
  createSelfDevelopmentLocalProofPreviewReader,
  validateSelfDevelopmentLocalProofPreviewInput
} from "../../src/adapters/project-development-feedback/self-development-local-proof-preview/index.js";
import {
  baselineRunInputs,
  compiled,
  task
} from "../fixtures/project-development-feedback/self-development-workflow-command.js";

function pointer(path: string, byteSize = 2): EvidencePointer {
  return {
    id: "evidence_typecheck",
    path,
    present: true,
    byteSize,
    contentLoaded: false
  };
}

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function withLocalEvidence<T>(run: (baseDir: string) => Promise<T>): Promise<T> {
  const baseDir = await mkdtemp("normproof-local-preview-");
  try {
    return await run(baseDir);
  } finally {
    await rm(baseDir, { recursive: true, force: true });
  }
}

describe("project-development self-development local proof preview adapter", () => {
  it("validates explicit local preview input and exposes existing proof runtime helpers", async () => {
    await withLocalEvidence(async (baseDir) => {
      const input = validateSelfDevelopmentLocalProofPreviewInput({
        evidenceBaseDir: baseDir,
        compiledObligations: compiled(),
        task: task(),
        readerPolicy: {
          allowFileRead: true,
          maxFileBytes: 128,
          allowedRelativePaths: ["accepted.txt"]
        }
      });
      const runtime = buildSelfDevelopmentLocalProofPreviewRuntime(input);

      expect(input.evidenceBaseDir).toBe(baseDir);
      expect(runtime.evaluateProof).toBe(evaluateCompiledRun);
      expect(runtime.buildLedger).toBe(buildProofLedger);
      expect(typeof runtime.reader).toBe("function");
    });
  });

  it("reads only listed safe relative files under the evidence base path", async () => {
    await withLocalEvidence(async (baseDir) => {
      await writeFile(join(baseDir, "accepted.txt"), "ok", "utf8");
      const input = validateSelfDevelopmentLocalProofPreviewInput({
        evidenceBaseDir: baseDir,
        compiledObligations: compiled(),
        task: task(),
        readerPolicy: {
          allowFileRead: true,
          maxFileBytes: 128,
          allowedRelativePaths: ["accepted.txt"]
        }
      });
      const reader = createSelfDevelopmentLocalProofPreviewReader(input);

      await expect(reader(pointer("accepted.txt"))).resolves.toEqual({ content: "ok" });
    });
  });

  it("rejects absolute, parent traversal, unlisted, disabled, and oversized reads without leaking content", async () => {
    await withLocalEvidence(async (baseDir) => {
      await writeFile(join(baseDir, "accepted.txt"), "ok", "utf8");
      await writeFile(join(baseDir, "oversized.txt"), "12345", "utf8");
      const input = validateSelfDevelopmentLocalProofPreviewInput({
        evidenceBaseDir: baseDir,
        compiledObligations: compiled(),
        task: task(),
        readerPolicy: {
          allowFileRead: true,
          maxFileBytes: 4,
          allowedRelativePaths: ["accepted.txt", "oversized.txt"]
        }
      });
      const reader = createSelfDevelopmentLocalProofPreviewReader(input);
      const disabledReader = createSelfDevelopmentLocalProofPreviewReader({
        ...input,
        readerPolicy: {
          ...input.readerPolicy,
          allowFileRead: false
        }
      });

      await expect(reader(pointer(resolve(baseDir, "accepted.txt")))).resolves.toMatchObject({ content: null, error: "absolute_path_rejected" });
      await expect(reader(pointer("../accepted.txt"))).resolves.toMatchObject({ content: null, error: "parent_traversal_rejected" });
      await expect(reader(pointer("unlisted.txt"))).resolves.toMatchObject({ content: null, error: "path_not_allowed" });
      await expect(reader(pointer("oversized.txt", 5))).resolves.toMatchObject({ content: null, error: "file_too_large" });
      await expect(disabledReader(pointer("accepted.txt"))).resolves.toMatchObject({ content: null, error: "file_read_not_allowed" });
      await expect(readFile(join(baseDir, "oversized.txt"), "utf8")).resolves.toBe("12345");
    });
  });

  it("rejects symlink escape paths without returning outside content", async () => {
    await withLocalEvidence(async (baseDir) => {
      const outsidePath = `${baseDir}-outside-secret.txt`;
      try {
        await writeFile(outsidePath, "OUTSIDE_SECRET_SHOULD_NOT_LEAK", "utf8");
        await symlink(resolve(outsidePath), join(baseDir, "linked.txt"));
        const input = validateSelfDevelopmentLocalProofPreviewInput({
          evidenceBaseDir: baseDir,
          compiledObligations: compiled(),
          task: task(),
          readerPolicy: {
            allowFileRead: true,
            maxFileBytes: 128,
            allowedRelativePaths: ["linked.txt"]
          }
        });
        const reader = createSelfDevelopmentLocalProofPreviewReader(input);

        const result = await reader(pointer("linked.txt", 30));

        expect(result).toMatchObject({ content: null });
        expect(["path_outside_base", "file_unreadable"]).toContain(result.error);
        expect(JSON.stringify(result)).not.toContain("OUTSIDE_SECRET_SHOULD_NOT_LEAK");
      } finally {
        await rm(outsidePath, { force: true });
      }
    });
  });

  it("keeps RunInputs frozen while local runtime can evaluate admitted evidence", async () => {
    await withLocalEvidence(async (baseDir) => {
      await writeFile(join(baseDir, "verification-command.txt"), "npm run typecheck", "utf8");
      await writeFile(join(baseDir, "verification-output.txt"), "LOCAL_OUTPUT_SHOULD_NOT_LEAK", "utf8");
      await writeFile(join(baseDir, "verification-exit-code.txt"), "0", "utf8");
      const input = validateSelfDevelopmentLocalProofPreviewInput({
        evidenceBaseDir: baseDir,
        compiledObligations: {
          profile: { id: "project_development_preview", version: "0.1.0" },
          obligations: [{
            id: "verification_passed_if_required",
            templateId: "verification_passed_if_required",
            title: "Verification passed",
            source: "norm-profile",
            type: "verification",
            severity: "blocking",
            status: "missing",
            reason: "Not evaluated.",
            requiredWhen: "task.verification.commands.length > 0",
            requiredEvidence: ["verification_command", "verification_output", "verification_exit_code"],
            evidenceRefs: [],
            requiredAuthority: "A0",
            profile: { id: "project_development_preview", version: "0.1.0" },
            closureId: "verification_passed"
          }],
          sourceSummary: { "norm-profile": 1 }
        },
        task: {
          version: "0.5",
          taskId: "task_a",
          mode: "no-mutation",
          goal: "Run proof preview.",
          workspace: ".",
          allowsMutation: false,
          verification: { required: true, commands: [["npm", "run", "typecheck"]] }
        },
        readerPolicy: {
          allowFileRead: true,
          maxFileBytes: 128,
          allowedRelativePaths: [
            "verification-command.txt",
            "verification-output.txt",
            "verification-exit-code.txt"
          ]
        }
      });
      const runtime = buildSelfDevelopmentLocalProofPreviewRuntime(input);
      const baseline = baselineRunInputs();
      const baselineSnapshot = JSON.stringify(baseline);
      const integrated = {
        ...baseline,
        evidences: {
          verification_command: {
            id: "verification_command",
            path: "verification-command.txt",
            present: true,
            byteSize: 17,
            contentLoaded: false,
            hash: hash("npm run typecheck")
          },
          verification_output: {
            id: "verification_output",
            path: "verification-output.txt",
            present: true,
            byteSize: 28,
            contentLoaded: false,
            hash: hash("LOCAL_OUTPUT_SHOULD_NOT_LEAK")
          },
          verification_exit_code: {
            id: "verification_exit_code",
            path: "verification-exit-code.txt",
            present: true,
            byteSize: 1,
            contentLoaded: false,
            hash: hash("0")
          }
        }
      };

      const output = await runtime.evaluateProof(integrated, input.compiledObligations, input.task, runtime.reader);
      const serialized = JSON.stringify(output);

      expect(output.verdict.status).toBe("proven");
      expect(output.verdict.obligations[0]).toMatchObject({ id: "verification_passed", status: "satisfied" });
      expect(JSON.stringify(baseline)).toBe(baselineSnapshot);
      expect(serialized).not.toContain("LOCAL_OUTPUT_SHOULD_NOT_LEAK");
    });
  });

  it("keeps the local preview helper inside read-only adapter boundaries", async () => {
    const source = await readFile("src/adapters/project-development-feedback/self-development-local-proof-preview/index.ts", "utf8");
    const packageJson = JSON.parse(await readFile("package.json", "utf8")) as { scripts: Record<string, string> };
    const importTargets = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);

    expect(source).not.toMatch(/\bwriteFile\b|\bappendFile\b|createWriteStream/);
    expect(source).not.toMatch(/\bspawn\b|\bexec\b|child_process/);
    expect(source).not.toMatch(/verdict\.json|ledger\.json/);
    expect(importTargets.some((target) => /child_process|continuous-integration|ci-runner|github-actions|proof-artifact|ledger-patch/.test(target))).toBe(false);
    expect(Object.keys(packageJson.scripts).filter((scriptName) => scriptName.startsWith("project-development:")).sort()).toEqual([
      "project-development:guarded-loop",
      "project-development:self-dev"
    ]);
  });
});
