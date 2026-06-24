import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runSidecarCli } from "../../src/adapters/sidecar-file/cli.js";
import { runSidecarCheck } from "../../src/runtime/sidecar-check-run.js";

const manifest = {
  version: "0.5" as const,
  taskId: "sidecar-cli-run",
  normProfile: "software-completion-v0",
  mode: "controlled_mutation" as const,
  goal: "Fix the failing test.",
  workspace: ".",
  allowsMutation: true,
  verification: { required: true, commands: [["npm", "test"]] }
};

const requiredArtifacts = [
  "verdict.json",
  "ledger.json",
  "enforcement.json",
  "open-obligations-summary.json",
  "report.md",
  "context-bundle.json",
  "evidence/run-trace.jsonl",
  "sidecar-result.json"
] as const;

type Fixture = {
  rootDir: string;
  inputDir: string;
  outputDir: string;
  inputPath: string;
};

function pointer(id: string, content: string | undefined, present = content !== undefined) {
  return {
    id,
    path: `evidence/${id}.txt`,
    present,
    byteSize: content === undefined ? 0 : Buffer.byteLength(content, "utf8"),
    contentLoaded: false
  };
}

async function makeFixture(): Promise<Fixture> {
  const rootDir = await mkdtemp(join(tmpdir(), "normproof-sidecar-cli-"));
  const inputDir = join(rootDir, "input");
  const outputDir = join(rootDir, "output");
  await mkdir(join(inputDir, "evidence"), { recursive: true });
  await mkdir(outputDir, { recursive: true });
  return {
    rootDir,
    inputDir,
    outputDir,
    inputPath: join(inputDir, "sidecar-input.json")
  };
}

async function writeInput(fixture: Fixture, params: {
  runId: string;
  contentByEvidenceId: Record<string, string>;
  missingEvidenceIds?: string[];
  enforcementMode?: "shadow" | "advisory" | "blocking";
}) {
  for (const [id, content] of Object.entries(params.contentByEvidenceId)) {
    await writeFile(join(fixture.inputDir, "evidence", `${id}.txt`), content, "utf8");
  }

  const evidences = Object.fromEntries([
    ...Object.entries(params.contentByEvidenceId).map(([id, content]) => [id, pointer(id, content)]),
    ...(params.missingEvidenceIds ?? []).map((id) => [id, pointer(id, undefined, false)])
  ]);

  await writeFile(
    fixture.inputPath,
    JSON.stringify(
      {
        runId: params.runId,
        taskText: "Fix the failing test.",
        taskAllowsMutation: true,
        completionClaimed: true,
        taskManifest: { ...manifest, taskId: params.runId },
        ...(params.enforcementMode ? { enforcementMode: params.enforcementMode } : {}),
        evidences
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
}

async function readJson(path: string) {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

describe("public sidecar CLI", () => {
  it("reads a valid sidecar input file and writes the full artifact set plus sidecar-result.json for a proven verdict", async () => {
    const fixture = await makeFixture();
    try {
      const rawContents = {
        host_final_answer: "Changed src/add.ts and ran npm test.",
        changed_files: "src/add.ts\n",
        verification_command: "npm test\n",
        verification_exit_code: "0\n",
        verification_output: "tests passed\n"
      };
      await writeInput(fixture, {
        runId: "sidecar-cli-proven",
        contentByEvidenceId: rawContents
      });

      const cliResult = await runSidecarCli({ inputPath: fixture.inputPath, outputDir: fixture.outputDir });

      expect(cliResult.exitCode).toBe(0);
      for (const artifact of requiredArtifacts) {
        await expect(readFile(join(fixture.outputDir, artifact), "utf8"), artifact).resolves.toEqual(expect.any(String));
      }

      const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
      expect(result).toMatchObject({
        contract: {
          name: "normproof.sidecar.check-run",
          version: "0.21.2"
        },
        verdictStatus: "proven",
        artifactPaths: {
          verdict: "verdict.json",
          ledger: "ledger.json",
          enforcement: "enforcement.json",
          openObligationsSummary: "open-obligations-summary.json",
          report: "report.md",
          runTrace: "evidence/run-trace.jsonl",
          contextBundle: "context-bundle.json",
          sidecarResult: "sidecar-result.json"
        },
        hostClaim: {
          completionClaimed: true,
          acceptedAsProof: false
        },
        errors: []
      });
      expect(result.contextCostTelemetry).toEqual(expect.objectContaining({
        contextBundleArtifactBytes: expect.any(Number)
      }));
      const serialized = JSON.stringify(result);
      expect(serialized).not.toContain(rawContents.host_final_answer);
      expect(serialized).not.toContain(rawContents.verification_output);
      expect(serialized).not.toContain(rawContents.changed_files);
      expect(serialized).not.toContain("Verdict:");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("returns exit 0 for not_proven and keeps a host claim from proving completion", async () => {
    const fixture = await makeFixture();
    try {
      await writeInput(fixture, {
        runId: "sidecar-cli-not-proven",
        contentByEvidenceId: {
          host_final_answer: "Completed the task."
        }
      });

      const cliResult = await runSidecarCli({ inputPath: fixture.inputPath, outputDir: fixture.outputDir });

      expect(cliResult.exitCode).toBe(0);
      const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
      expect(result.verdictStatus).toBe("not_proven");
      expect(result.hostClaim).toEqual({ completionClaimed: true, acceptedAsProof: false });
      expect(JSON.stringify(result)).not.toContain("Completed the task.");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("returns exit 2 only when blocking enforcement explicitly blocks", async () => {
    const fixture = await makeFixture();
    try {
      await writeInput(fixture, {
        runId: "sidecar-cli-blocking",
        enforcementMode: "blocking",
        contentByEvidenceId: {
          host_final_answer: "Completed the task."
        }
      });

      const cliResult = await runSidecarCli({ inputPath: fixture.inputPath, outputDir: fixture.outputDir });

      expect(cliResult.exitCode).toBe(2);
      const enforcement = await readJson(join(fixture.outputDir, "enforcement.json"));
      expect(enforcement.didBlock).toBe(true);
      const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
      expect(result.verdictStatus).toBe("not_proven");
      expect(result.errors).toEqual([]);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("returns exit 1 and writes command errors separately for invalid input JSON", async () => {
    const fixture = await makeFixture();
    try {
      await writeFile(fixture.inputPath, "{ invalid json\n", "utf8");

      const cliResult = await runSidecarCli({ inputPath: fixture.inputPath, outputDir: fixture.outputDir });

      expect(cliResult.exitCode).toBe(1);
      const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
      expect(result.verdictStatus).toBeNull();
      expect(result.contextCostTelemetry).toBeNull();
      expect(result.hostClaim).toBeNull();
      expect(result.errors).toEqual([
        expect.objectContaining({
          code: "invalid_input_json"
        })
      ]);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("returns exit 1 when generated sidecar output fails current output validation", async () => {
    const fixture = await makeFixture();
    try {
      await writeInput(fixture, {
        runId: "sidecar-cli-stale-output",
        contentByEvidenceId: {
          host_final_answer: "Changed src/add.ts and ran npm test.",
          changed_files: "src/add.ts\n",
          verification_command: "npm test\n",
          verification_exit_code: "0\n",
          verification_output: "tests passed\n"
        }
      });

      const cliResult = await runSidecarCli({
        inputPath: fixture.inputPath,
        outputDir: fixture.outputDir,
        sidecarRunner: async (input, services) => {
          const output = await runSidecarCheck(input, services);
          return ({
            ...output,
            contract: {
              ...output.contract,
              version: "0.19"
            }
          } as unknown) as typeof output;
        }
      });

      expect(cliResult.exitCode).toBe(1);
      const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
      expect(result.verdictStatus).toBeNull();
      expect(result.errors).toEqual([
        expect.objectContaining({
          code: "sidecar_cli_error",
          message: "contract.version must be 0.21.2"
        })
      ]);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });
});
