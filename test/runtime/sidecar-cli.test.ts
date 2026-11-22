import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { main, runSidecarCli } from "../../src/adapters/sidecar-file/cli.js";
import { formatDiagnostics } from "../../src/adapters/sidecar-file/diagnostics.js";
import { runSidecarCheck } from "../../src/runtime/sidecar-check-run.js";
import { validateFeedbackToNormProposal } from "../../src/contracts/advisory/feedback-to-norm-proposal-contracts.js";
import { validateNormReviewResult } from "../../src/contracts/artifacts/norm-review-result-contracts.js";
import { parseTraceStoreRecords } from "../../src/contracts/artifacts/trace-store-contracts.js";
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import type { SarifLog } from "../../src/engine/artifacts/sarif-report-builder.js";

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

const coreArtifacts = [
  "verdict.json",
  "ledger.json",
  "enforcement.json",
  "open-obligations-summary.json",
  "report.md",
  // Written by the check flow as a diagnostic trace. The audit path overwrites it with trace store
  // records, so the path is always present but its shape depends on the mode.
  "evidence/run-trace.jsonl",
  "sidecar-result.json"
] as const;

const auditArtifacts = [
  "context-bundle.json",
  "norm-review-result.json",
  "feedback-to-norm-proposal.json"
] as const;

const requiredArtifacts = [...coreArtifacts, ...auditArtifacts] as const;

type Fixture = {
  rootDir: string;
  inputDir: string;
  outputDir: string;
  inputPath: string;
};

function pointer(
  id: string,
  content: string | undefined,
  present = content !== undefined,
  path = `evidence/${id}.txt`,
  byteSize = content === undefined ? 0 : Buffer.byteLength(content, "utf8")
) {
  return {
    id,
    path,
    present,
    byteSize,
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
  extraPointers?: Record<string, ReturnType<typeof pointer>>;
  enforcementMode?: "shadow" | "advisory" | "blocking";
}) {
  for (const [id, content] of Object.entries(params.contentByEvidenceId)) {
    await writeFile(join(fixture.inputDir, "evidence", `${id}.txt`), content, "utf8");
  }

  const evidences = Object.fromEntries([
    ...Object.entries(params.contentByEvidenceId).map(([id, content]) => [id, pointer(id, content)]),
    ...(params.missingEvidenceIds ?? []).map((id) => [id, pointer(id, undefined, false)]),
    ...Object.entries(params.extraPointers ?? {})
  ]) as Record<string, ReturnType<typeof pointer>>;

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

function findById(entries: unknown, id: string) {
  expect(Array.isArray(entries)).toBe(true);
  return (entries as Array<Record<string, unknown>>).find((entry) => entry.id === id || entry.evidenceId === id);
}

function obligationById(ledger: Record<string, unknown>, id: string) {
  const obligations = (ledger.compiledObligations as Record<string, unknown>).obligations;
  expect(Array.isArray(obligations)).toBe(true);
  return (obligations as Array<Record<string, unknown>>).find((obligation) => obligation.id === id);
}

function ledgerProofGapEvidence(ledger: Record<string, unknown>) {
  expect(Array.isArray(ledger.proofGaps)).toBe(true);
  return [...new Set((ledger.proofGaps as Array<Record<string, unknown>>).map((gap) =>
    gap.requiredEvidenceKind ?? gap.evidenceId
  ).filter((value): value is string => typeof value === "string"))].sort();
}

function contextBundleProofGapEvidence(bundle: Record<string, unknown>) {
  expect(Array.isArray(bundle.proofGapCards)).toBe(true);
  return [...new Set((bundle.proofGapCards as Array<Record<string, unknown>>).map((gap) =>
    gap.requiredEvidence
  ).filter((value): value is string => typeof value === "string"))].sort();
}

function expectNoArtifactContains(artifacts: Array<Record<string, unknown> | string>, forbidden: string[]) {
  for (const artifact of artifacts) {
    const serialized = typeof artifact === "string" ? artifact : JSON.stringify(artifact);
    for (const value of forbidden) {
      expect(serialized).not.toContain(value);
    }
  }
}

describe("public sidecar CLI", () => {
  it("reads a valid sidecar input file and writes the full artifact set plus sidecar-result.json for a proven verdict", async () => {
    const fixture = await makeFixture();
    try {
      const rawContents = {
        host_final_answer: "HOST_FINAL_ANSWER_SENTINEL: Changed src/add.ts and ran npm test.",
        changed_files: "src/add.ts\n",
        git_diff: "DIFF_CONTENT_SENTINEL: diff --git a/src/add.ts b/src/add.ts\n",
        verification_command: "npm test\n",
        verification_exit_code: "0\n",
        verification_output: "COMMAND_OUTPUT_SENTINEL: tests passed\n"
      };
      await writeInput(fixture, {
        runId: "sidecar-cli-proven",
        contentByEvidenceId: rawContents
      });

      const cliResult = await runSidecarCli({
        inputPath: fixture.inputPath,
        outputDir: fixture.outputDir,
        includeAuditArtifacts: true
      });

      expect(cliResult.exitCode).toBe(0);
      for (const artifact of requiredArtifacts) {
        await expect(readFile(join(fixture.outputDir, artifact), "utf8"), artifact).resolves.toEqual(expect.any(String));
      }

      const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
      expect(result).toMatchObject({
        contract: {
          name: "normproof.sidecar.check-run",
          version: "0.22.0"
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
          normReviewResult: "norm-review-result.json",
          feedbackToNormProposal: "feedback-to-norm-proposal.json",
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
      expect(result).not.toHaveProperty("contextBundle");
      expectNoArtifactContains([result], [
        rawContents.host_final_answer,
        rawContents.verification_output,
        rawContents.git_diff,
        "Verdict:",
        "normproof.context-bundle",
        "openObligationCards"
      ]);

      // Validate norm-review-result.json contract and metadata-only safety
      const nrrText = await readFile(join(fixture.outputDir, "norm-review-result.json"), "utf8");
      const nrr = JSON.parse(nrrText);
      validateNormReviewResult(nrr);

      // Validate feedback-to-norm-proposal.json contract
      const ftnpText = await readFile(join(fixture.outputDir, "feedback-to-norm-proposal.json"), "utf8");
      validateFeedbackToNormProposal(JSON.parse(ftnpText));

      // Sidecar-result exposes artifactPaths.normReviewResult, never inlines body
      const sidecarResult = result as { artifactPaths: Record<string, string> };
      expect(sidecarResult.artifactPaths.normReviewResult).toBe("norm-review-result.json");
      const resultJson = JSON.stringify(result);
      expect(resultJson).not.toContain("taskIrSummary");
      expect(resultJson).not.toContain("artifactRequirementSummary");
      expect(resultJson).not.toContain("gateSummary");
      expect(resultJson).not.toContain("proofSummary");
      expect(resultJson).not.toContain("traceEventIds");

      // Read runTrace, parse it, validate records
      const traceText = await readFile(join(fixture.outputDir, "evidence/run-trace.jsonl"), "utf8");
      const traceRecords = parseTraceStoreRecords(traceText);
      expect(traceRecords.length).toBeGreaterThan(0);

      // Prove NormReviewResult traceEventIds equals Trace Store event ids
      const traceEventIds = traceRecords.map((r) => r.eventId);
      expect(nrr.traceEventIds).toEqual(traceEventIds);

      // Prove review_result_built reason contains actual NormReviewResult status
      const reviewBuiltEvent = traceRecords.find((r) => r.eventType === "review_result_built");
      expect(reviewBuiltEvent).toBeDefined();
      expect(reviewBuiltEvent!.reason).toContain(nrr.status);

      // Sidecar-result does not inline Trace Store record body markers
      expect(resultJson).not.toContain("eventId");
      expect(resultJson).not.toContain("relatedTaskId");
      expect(resultJson).not.toContain("relatedReviewId");
      expect(resultJson).not.toContain("eventType");
      expect(resultJson).not.toContain("\"sequence\"");
      expect(resultJson).not.toContain("relatedGateId");
      expect(resultJson).not.toContain("relatedArtifactId");
      expect(resultJson).not.toContain("relatedObligationId");
      expect(resultJson).not.toContain("review_result_built");
      expect(resultJson).not.toContain("proof_summary_attached");
      expect(resultJson).not.toContain("task_ir_built");
      expect(resultJson).not.toContain("artifact_requirement_compiled");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("returns exit 2 for not_proven and keeps a host claim from proving completion", async () => {
    const fixture = await makeFixture();
    try {
      await writeInput(fixture, {
        runId: "sidecar-cli-not-proven",
        contentByEvidenceId: {
          host_final_answer: "Completed the task."
        }
      });

      const cliResult = await runSidecarCli({ inputPath: fixture.inputPath, outputDir: fixture.outputDir });

      expect(cliResult.exitCode).toBe(2);
      const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
      expect(result.verdictStatus).toBe("not_proven");
      expect(result.hostClaim).toEqual({ completionClaimed: true, acceptedAsProof: false });
      expect(JSON.stringify(result)).not.toContain("Completed the task.");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("denies sidecar evidence paths outside the input directory and keeps denied content non-proof", async () => {
    const variants = [
      {
        name: "relative outside path",
        runId: "relative-outside",
        exitCodePath: "../outside/verification_exit_code.txt",
        outputPath: "../outside/verification_output.txt"
      },
      {
        name: "absolute outside path",
        runId: "absolute-outside",
        exitCodePath: (fixture: Fixture) => join(fixture.rootDir, "outside", "verification_exit_code.txt"),
        outputPath: (fixture: Fixture) => join(fixture.rootDir, "outside", "verification_output.txt")
      },
      {
        name: "parent traversal path",
        runId: "parent-traversal",
        exitCodePath: "evidence/../../outside/verification_exit_code.txt",
        outputPath: "evidence/../../outside/verification_output.txt"
      }
    ] as const;

    for (const variant of variants) {
      const fixture = await makeFixture();
      try {
        const outsideDir = join(fixture.rootDir, "outside");
        await mkdir(outsideDir, { recursive: true });
        const deniedExitCodeContent = "0\n";
        const deniedOutputContent = `DENIED_OUTPUT_SENTINEL_${variant.runId}: tests passed\n`;
        await writeFile(join(outsideDir, "verification_exit_code.txt"), deniedExitCodeContent, "utf8");
        await writeFile(join(outsideDir, "verification_output.txt"), deniedOutputContent, "utf8");

        const exitCodePath = typeof variant.exitCodePath === "function"
          ? variant.exitCodePath(fixture)
          : variant.exitCodePath;
        const outputPath = typeof variant.outputPath === "function"
          ? variant.outputPath(fixture)
          : variant.outputPath;

        await writeInput(fixture, {
          runId: `sidecar-cli-denied-${variant.runId}`,
          contentByEvidenceId: {
            host_final_answer: "Changed src/add.ts and ran npm test.",
            changed_files: "src/add.ts\n",
            verification_command: "npm test\n"
          },
          extraPointers: {
            verification_exit_code: pointer(
              "verification_exit_code",
              deniedExitCodeContent,
              true,
              exitCodePath,
              Buffer.byteLength(deniedExitCodeContent, "utf8")
            ),
            verification_output: pointer(
              "verification_output",
              deniedOutputContent,
              true,
              outputPath,
              Buffer.byteLength(deniedOutputContent, "utf8")
            )
          }
        });

        const cliResult = await runSidecarCli({
          inputPath: fixture.inputPath,
          outputDir: fixture.outputDir,
          includeAuditArtifacts: true
        });

        expect(cliResult.exitCode, variant.name).toBe(2);
        expect(cliResult.result.verdictStatus, variant.name).toBe("not_proven");

        const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
        const ledger = await readJson(join(fixture.outputDir, "ledger.json"));
        const bundle = await readJson(join(fixture.outputDir, "context-bundle.json"));

        expect(result.verdictStatus, variant.name).toBe("not_proven");
        expect(obligationById(ledger, "verification_passed_if_required")?.status, variant.name).not.toBe("satisfied");
        expect(
          obligationById(ledger, "manifest_verification_executed_when_manifest_declares_commands")?.status,
          variant.name
        ).not.toBe("satisfied");

        const obligations = (ledger.compiledObligations as Record<string, unknown>).obligations as Array<Record<string, unknown>>;
        for (const obligation of obligations) {
          const requiredEvidence = obligation.requiredEvidence as string[] | undefined;
          const usesDeniedEvidence = requiredEvidence?.some((id) =>
            id === "verification_exit_code" || id === "verification_output"
          );
          if (obligation.severity === "blocking" && usesDeniedEvidence) {
            expect(obligation.status, `${variant.name}: ${String(obligation.id)}`).not.toBe("satisfied");
          }
        }

        const registryItems = (ledger.evidenceRegistry as Record<string, unknown>).items;
        for (const id of ["verification_exit_code", "verification_output"]) {
          expect(findById(registryItems, id)?.error, `${variant.name}: ledger ${id}`).toEqual(
            expect.stringContaining("Access denied")
          );
          expect(findById(bundle.evidenceCards, id)?.error, `${variant.name}: context bundle ${id}`).toEqual(
            expect.stringContaining("Access denied")
          );
        }
        expect(ledgerProofGapEvidence(ledger), `${variant.name}: ledger proof gap evidence`).toEqual(
          expect.arrayContaining(["verification_exit_code", "verification_output"])
        );
        expect(contextBundleProofGapEvidence(bundle), `${variant.name}: context bundle proof gap evidence`).toEqual(
          expect.arrayContaining(["verification_exit_code", "verification_output"])
        );

        expectNoArtifactContains([result, bundle], [deniedOutputContent]);
      } finally {
        await rm(fixture.rootDir, { recursive: true, force: true });
      }
    }
  });

  it("keeps missing and unreadable sidecar evidence as proof gaps instead of empty proof content", async () => {
    const cases = [
      {
        name: "missing file",
        runId: "missing-file",
        setup: async (_fixture: Fixture) => undefined,
        expectedError: "ENOENT"
      },
      {
        name: "directory read failure",
        runId: "directory-read-failure",
        setup: async (fixture: Fixture) => {
          await mkdir(join(fixture.inputDir, "evidence", "verification_exit_code.txt"));
        },
        expectedError: "EISDIR"
      }
    ] as const;

    for (const testCase of cases) {
      const fixture = await makeFixture();
      try {
        await testCase.setup(fixture);
        await writeInput(fixture, {
          runId: `sidecar-cli-unreadable-${testCase.runId}`,
          contentByEvidenceId: {
            host_final_answer: "Changed src/add.ts and ran npm test.",
            changed_files: "src/add.ts\n",
            verification_command: "npm test\n",
            verification_output: "tests passed\n"
          },
          extraPointers: {
            verification_exit_code: pointer("verification_exit_code", "0\n", true)
          }
        });

        const cliResult = await runSidecarCli({
          inputPath: fixture.inputPath,
          outputDir: fixture.outputDir,
          includeAuditArtifacts: true
        });

        expect(cliResult.exitCode, testCase.name).toBe(2);
        expect(cliResult.result.verdictStatus, testCase.name).toBe("not_proven");

        const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
        const ledger = await readJson(join(fixture.outputDir, "ledger.json"));
        const bundle = await readJson(join(fixture.outputDir, "context-bundle.json"));
        const verificationObligation = obligationById(ledger, "verification_passed_if_required");

        expect(result.verdictStatus, testCase.name).toBe("not_proven");
        expect(verificationObligation?.status, testCase.name).not.toBe("satisfied");
        expect(verificationObligation?.proofGap, testCase.name).toEqual(
          expect.objectContaining({
            kind: "unreadable_file",
            requiredEvidenceId: "verification_exit_code"
          })
        );

        const registryItems = (ledger.evidenceRegistry as Record<string, unknown>).items;
        const registryItem = findById(registryItems, "verification_exit_code");
        const bundleCard = findById(bundle.evidenceCards, "verification_exit_code");
        expect(registryItem?.error, `${testCase.name}: ledger error`).toEqual(
          expect.stringContaining(testCase.expectedError)
        );
        expect(bundleCard?.error, `${testCase.name}: context bundle error`).toEqual(
          expect.stringContaining(testCase.expectedError)
        );
        expect(ledgerProofGapEvidence(ledger), `${testCase.name}: ledger proof gap evidence`).toContain(
          "verification_exit_code"
        );
        expect(contextBundleProofGapEvidence(bundle), `${testCase.name}: context bundle proof gap evidence`).toContain(
          "verification_exit_code"
        );
        expectNoArtifactContains([result, bundle], ["verification_exit_code\":\"\"", "The captured verification exit code is ."]);
      } finally {
        await rm(fixture.rootDir, { recursive: true, force: true });
      }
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

  it("writes only the core proof artifacts by default and adds audit artifacts on request", async () => {
    const fixture = await makeFixture();
    try {
      await writeInput(fixture, {
        runId: "sidecar-cli-default-artifacts",
        contentByEvidenceId: { host_final_answer: "Completed the task." }
      });

      await runSidecarCli({ inputPath: fixture.inputPath, outputDir: fixture.outputDir });

      for (const artifact of coreArtifacts) {
        await expect(
          readFile(join(fixture.outputDir, artifact), "utf8"),
          `core artifact ${artifact}`
        ).resolves.toEqual(expect.any(String));
      }
      for (const artifact of auditArtifacts) {
        await expect(
          readFile(join(fixture.outputDir, artifact), "utf8"),
          `audit artifact ${artifact} must not be written by default`
        ).rejects.toBeDefined();
      }
      const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
      expect(result.artifactPaths).not.toHaveProperty("contextBundle");
      expect(result.artifactPaths).not.toHaveProperty("normReviewResult");
      expect(result.artifactPaths).not.toHaveProperty("feedbackToNormProposal");
      for (const artifact of Object.values(result.artifactPaths as Record<string, string>)) {
        await expect(readFile(join(fixture.outputDir, artifact), "utf8"), artifact)
          .resolves.toEqual(expect.any(String));
      }

      const auditFixture = await makeFixture();
      try {
        await writeInput(auditFixture, {
          runId: "sidecar-cli-audit-artifacts",
          contentByEvidenceId: { host_final_answer: "Completed the task." }
        });

        await runSidecarCli({
          inputPath: auditFixture.inputPath,
          outputDir: auditFixture.outputDir,
          includeAuditArtifacts: true
        });

        for (const artifact of auditArtifacts) {
          await expect(
            readFile(join(auditFixture.outputDir, artifact), "utf8"),
            `audit artifact ${artifact}`
          ).resolves.toEqual(expect.any(String));
        }
        const auditResult = await readJson(join(auditFixture.outputDir, "sidecar-result.json"));
        for (const artifact of Object.values(auditResult.artifactPaths as Record<string, string>)) {
          await expect(readFile(join(auditFixture.outputDir, artifact), "utf8"), artifact)
            .resolves.toEqual(expect.any(String));
        }
      } finally {
        await rm(auditFixture.rootDir, { recursive: true, force: true });
      }
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("reports a handwritten advisory-only failure without blocking enforcement or default exit", async () => {
    const fixture = await makeFixture();
    try {
      const profileDir = join(fixture.rootDir, "norm-packs", "advisory-contract");
      await mkdir(profileDir, { recursive: true });
      await writeFile(join(profileDir, "profile.json"), JSON.stringify({
        id: "advisory-contract", version: "1", name: "Advisory reporting contract",
        description: "A handwritten pack with one refuted advisory expression.",
        obligationTemplates: [{
          id: "advisory_sample_limit", title: "The sample set is empty", severity: "advisory",
          requiredWhen: { kind: "always" }, requiredEvidence: ["sample"], requiredAuthority: "A0",
          expression: { kind: "compare", left: { kind: "count", evidenceId: "sample" },
            operator: "<=", right: { kind: "literal", value: 0 } }
        }]
      }));
      await writeFile(join(fixture.inputDir, "sample.txt"), "one observed file\n");
      await writeFile(join(fixture.inputDir, "manifest.json"), JSON.stringify({
        version: "0.1.0", workspace: ".",
        entries: [{ id: "sample", source: { kind: "file-set", pattern: "sample.txt" } }]
      }));
      await writeFile(fixture.inputPath, JSON.stringify({
        runId: "advisory-report", taskText: "Judge the advisory sample.", taskAllowsMutation: false,
        evidences: {}, enforcementMode: "blocking",
        taskManifest: { ...manifest, taskId: "advisory-report", normProfile: "advisory-contract",
          mode: "read_only", allowsMutation: false, verification: { required: false, commands: [] } }
      }));

      const options = { inputPath: fixture.inputPath, outputDir: fixture.outputDir,
        evidenceManifestPath: join(fixture.inputDir, "manifest.json"), profileRootDir: fixture.rootDir };
      const result = await runSidecarCli(options);
      expect(result.result.errors).toEqual([]);
      expect(result.result.verdictStatus).toBe("partial");
      expect(result.exitCode).toBe(0);
      const summary = await readJson(join(fixture.outputDir, "open-obligations-summary.json"));
      expect(summary.openBlockingObligations).toEqual([]);
      const enforcement = await readJson(join(fixture.outputDir, "enforcement.json"));
      expect(enforcement).toMatchObject({ wouldBlock: false, didBlock: false,
        openBlockingObligationCount: 0, openBlockingObligations: [] });
      const report = await readFile(join(fixture.outputDir, "report.md"), "utf8");
      expect(report).toContain("Failed obligations: 1");
      const allOpenSection = report.split("## Missing Or Failed Obligations (All Severities)\n")[1]
        ?.split("\n## Suggested Next Action")[0];
      expect(allOpenSection).toContain("advisory_sample_limit: failed");
      expect(allOpenSection).not.toContain("- none");
      expect(report).toContain("Fix the failed obligations");
      const strict = await runSidecarCli({ ...options, outputDir: join(fixture.rootDir, "strict"), failOn: "advisory" });
      expect(strict.exitCode).toBe(2);
      expect(strict.result.verdictStatus).toBe("partial");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it.each(["--include-audit-artifacts", "--with-audit-artifacts"])(
    "accepts %s and declares the audit files it emits", async (flag) => {
      const fixture = await makeFixture();
      const previousExitCode = process.exitCode;
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        await writeInput(fixture, { runId: "audit-flag", contentByEvidenceId: { host_final_answer: "Answered." } });
        await main([fixture.inputPath, fixture.outputDir, flag]);
        expect(error.mock.calls.flat().join("\n")).not.toContain("Usage:");
        expect(process.exitCode).toBe(2);
        const output = JSON.parse(log.mock.calls[0]?.[0] as string) as { artifactPaths: Record<string, string> };
        expect(output.artifactPaths.contextBundle).toBe("context-bundle.json");
        for (const artifact of Object.values(output.artifactPaths)) {
          await expect(readFile(join(fixture.outputDir, artifact), "utf8"), artifact)
            .resolves.toEqual(expect.any(String));
        }
      } finally {
        log.mockRestore();
        error.mockRestore();
        process.exitCode = previousExitCode;
        await rm(fixture.rootDir, { recursive: true, force: true });
      }
    }
  );

  it("refuses to judge without a task manifest instead of falling back to a second evaluation path", async () => {
    const fixture = await makeFixture();
    try {
      await writeFile(
        fixture.inputPath,
        JSON.stringify(
          {
            runId: "sidecar-cli-no-manifest",
            taskText: "Fix the failing test.",
            taskAllowsMutation: true,
            evidences: {}
          },
          null,
          2
        ) + "\n",
        "utf8"
      );

      const cliResult = await runSidecarCli({ inputPath: fixture.inputPath, outputDir: fixture.outputDir });

      // Could not judge, which must stay distinct from a not-proven verdict.
      expect(cliResult.exitCode).toBe(1);
      const result = await readJson(join(fixture.outputDir, "sidecar-result.json"));
      expect(result.verdictStatus).toBeNull();
      expect(result.errors).toEqual([
        expect.objectContaining({ code: "norm_profile_required" })
      ]);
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
      expect(result.artifactPaths).toEqual({ sidecarResult: "sidecar-result.json" });
      expect(result.errors).toEqual([
        expect.objectContaining({
          code: "invalid_input_json"
        })
      ]);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("declares no path when the error result file cannot be written", async () => {
    const fixture = await makeFixture();
    try {
      await writeFile(fixture.inputPath, "invalid json");
      const occupied = join(fixture.rootDir, "occupied");
      await writeFile(occupied, "not a directory");
      const result = await runSidecarCli({ inputPath: fixture.inputPath, outputDir: occupied });
      expect(result.exitCode).toBe(1);
      expect(result.result.verdictStatus).toBeNull();
      expect(result.result.artifactPaths).toEqual({});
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
          message: "contract.version must be 0.22.0"
        })
      ]);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("emits valid sarif.json when --format sarif is requested", async () => {
    const fixture = await makeFixture();
    try {
      await writeInput(fixture, {
        runId: "run-sarif-test",
        contentByEvidenceId: {
          final_answer: "I fixed everything."
        }
      });

      const cliResult = await runSidecarCli({
        inputPath: fixture.inputPath,
        outputDir: fixture.outputDir,
        format: "sarif"
      });

      expect(cliResult.exitCode).toBe(2);
      const sarif = JSON.parse(await readFile(join(fixture.outputDir, "sarif.json"), "utf8")) as SarifLog;
      expect(sarif["$schema"]).toBe("https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json");
      expect(sarif["version"]).toBe("2.1.0");
      const run = sarif.runs[0];
      expect(run.tool.driver.name).toBe("NormProof");
      expect(run.results.map(result => result.ruleId)).not.toContain("verification_passed_if_required");
      const ledger = JSON.parse(await readFile(join(fixture.outputDir, "ledger.json"), "utf8")) as ProofObligationLedger;
      const verificationGaps = ledger.proofGaps.filter(gap => gap.obligationId === "verification_passed");
      expect(verificationGaps.length).toBeGreaterThan(0);
      expect(run.results.filter(result => result.ruleId === "verification_passed")).toEqual(
        verificationGaps.map(() => expect.objectContaining({ level: "error" }))
      );
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("projects text and annotations on stdout with the same result artifact and exit code", async () => {
    const fixture = await makeFixture();
    const previousExitCode = process.exitCode;
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      await writeInput(fixture, { runId: "stdout-formats", contentByEvidenceId: { final_answer: "Done." } });
      const argv = [fixture.inputPath, fixture.outputDir];
      await main(argv);
      const defaultOutput = log.mock.calls.at(-1)?.[0];
      expect(process.exitCode).toBe(2);
      expect(await readFile(join(fixture.outputDir, "sidecar-result.json"), "utf8")).toBe(defaultOutput + "\n");
      for (const [format, prefix] of [["text", "NormProof judgement: not_proven"], ["github", "::error title="]]) {
        await main([...argv, "--format", format!]);
        expect(process.exitCode).toBe(2);
        expect(String(log.mock.calls.at(-1)?.[0]).startsWith(prefix!)).toBe(true);
        expect(await readFile(join(fixture.outputDir, "sidecar-result.json"), "utf8")).toBe(defaultOutput + "\n");
      }
    } finally {
      process.exitCode = previousExitCode;
      log.mockRestore();
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("escapes annotation data and property delimiters and keeps source coordinates", () => {
    const projected = formatDiagnostics("github", { verdict: "partial", findings: [{
      ruleId: "unusual:rule,id%", title: "Unusual rule", severity: "warning",
      reason: "25%\r\n::error::injected", paths: ["packages/lib/src/a,b:c.ts"],
      position: { line: 4, column: 3 }
    }] });
    expect(projected).toBe("::warning title=unusual%3Arule%2Cid%25,file=packages/lib/src/a%2Cb%3Ac.ts,line=4,col=3::25%25%0D%0A::error::injected");
  });

  it("keeps every standard artifact byte-identical when a pipeline format is requested", async () => {
    /**
     * The earlier version of this test was named for byte identity and could not have measured it: the two
     * fixtures carried different run identifiers, so full-text equality was impossible by construction, and the
     * assertion compared one parsed field. `GOAL.md` asked for byte identity because a pipeline format is only
     * additive if it changes nothing an existing consumer reads — a shape comparison over one field does not
     * establish that.
     *
     * The same input runs three times into three output directories. Only `createdAt` may differ, because it
     * is a wall-clock stamp; every other byte of every standard artifact must match.
     */
    const baseline = await makeFixture();
    const withSarif = await makeFixture();
    const withJUnit = await makeFixture();
    try {
      for (const fixture of [baseline, withSarif, withJUnit]) {
        await writeInput(fixture, {
          runId: "run-format-additivity",
          contentByEvidenceId: { final_answer: "Done." }
        });
      }

      await runSidecarCli({ inputPath: baseline.inputPath, outputDir: baseline.outputDir });
      await runSidecarCli({ inputPath: withSarif.inputPath, outputDir: withSarif.outputDir, format: "sarif" });
      await runSidecarCli({ inputPath: withJUnit.inputPath, outputDir: withJUnit.outputDir, format: "junit" });

      // Timestamps are the one permitted difference; nothing else may move.
      const stableBytes = async (dir: string, name: string): Promise<string> =>
        (await readFile(join(dir, name), "utf8"))
          .replace(/"createdAt":\s*"[^"]*"/g, '"createdAt":"<stamped>"')
          .replace(/"generatedAt":\s*"[^"]*"/g, '"generatedAt":"<stamped>"');

      const standardArtifacts = ["open-obligations-summary.json", "verdict.json", "ledger.json", "enforcement.json"];
      for (const artifact of standardArtifacts) {
        const expected = await stableBytes(baseline.outputDir, artifact);
        for (const [label, fixture] of [["sarif", withSarif], ["junit", withJUnit]] as const) {
          expect(await stableBytes(fixture.outputDir, artifact), `${artifact} moved under --format ${label}`)
            .toBe(expected);
        }
      }

      // And the extra artifact appears only where it was asked for.
      const exists = async (dir: string, name: string): Promise<boolean> =>
        readFile(join(dir, name)).then(() => true, () => false);
      expect(await exists(baseline.outputDir, "sarif.json")).toBe(false);
      expect(await exists(baseline.outputDir, "junit.xml")).toBe(false);
      expect(await exists(withSarif.outputDir, "sarif.json")).toBe(true);
      expect(await exists(withSarif.outputDir, "junit.xml")).toBe(false);
      expect(await exists(withJUnit.outputDir, "junit.xml")).toBe(true);
      expect(await exists(withJUnit.outputDir, "sarif.json")).toBe(false);
    } finally {
      await rm(baseline.rootDir, { recursive: true, force: true });
      await rm(withSarif.rootDir, { recursive: true, force: true });
      await rm(withJUnit.rootDir, { recursive: true, force: true });
    }
  });

  it("emits valid junit.xml when --format junit is requested", async () => {
    const fixture = await makeFixture();
    try {
      await writeInput(fixture, {
        runId: "run-junit-test",
        contentByEvidenceId: {
          final_answer: "I fixed everything."
        }
      });

      const cliResult = await runSidecarCli({
        inputPath: fixture.inputPath,
        outputDir: fixture.outputDir,
        format: "junit"
      });

      expect(cliResult.exitCode).toBe(2);
      const junit = await readFile(join(fixture.outputDir, "junit.xml"), "utf8");
      expect(junit.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
      expect(junit).toContain("<testsuite");
      expect(junit).toContain("<failure");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("exits 0 on partial by default, but exits 2 when failOn is 'advisory'", async () => {
    const fixture = await makeFixture();
    try {
      await writeInput(fixture, {
        runId: "run-fail-on-test",
        contentByEvidenceId: {
          host_final_answer: "HOST_FINAL_ANSWER_SENTINEL: done",
          changed_files: "src/a.ts\n",
          git_diff: "DIFF_CONTENT_SENTINEL: diff\n",
          verification_command: "npm test\n",
          verification_exit_code: "0\n",
          verification_output: "COMMAND_OUTPUT_SENTINEL: tests passed\n"
        }
      });

      const mockPartialRunner = async (input: Parameters<typeof runSidecarCheck>[0], services: Parameters<typeof runSidecarCheck>[1]) => {
        const output = await runSidecarCheck(input, services);
        return {
          ...output,
          verdict: {
            ...output.verdict,
            status: "partial" as const
          }
        };
      };

      // Default (blocking threshold) exits 0 when status is partial
      const defaultRun = await runSidecarCli({
        inputPath: fixture.inputPath,
        outputDir: join(fixture.outputDir, "default"),
        sidecarRunner: mockPartialRunner
      });
      expect(defaultRun.exitCode).toBe(0);

      // Explicit failOn: "blocking" also exits 0
      const blockingRun = await runSidecarCli({
        inputPath: fixture.inputPath,
        outputDir: join(fixture.outputDir, "blocking"),
        failOn: "blocking",
        sidecarRunner: mockPartialRunner
      });
      expect(blockingRun.exitCode).toBe(0);

      // failOn: "advisory" escalates partial to non-zero exit (2)
      const advisoryRun = await runSidecarCli({
        inputPath: fixture.inputPath,
        outputDir: join(fixture.outputDir, "advisory"),
        failOn: "advisory",
        sidecarRunner: mockPartialRunner
      });
      expect(advisoryRun.exitCode).toBe(2);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });
});

describe("v0.35.4 - feedback-to-norm-proposal generatedAt determinism", () => {
  it("same runId with no generatedAt produces identical proposal across two runs", async () => {
    const fixture = await makeFixture();
    try {
      await writeInput(fixture, {
        runId: "sidecar-cli-genat",
        contentByEvidenceId: {
          host_final_answer: "HOST_FINAL_ANSWER_SENTINEL: done",
          changed_files: "src/a.ts\n",
          git_diff: "DIFF_CONTENT_SENTINEL: diff\n",
          verification_command: "npm test\n"
        }
      });

      const out1 = join(fixture.rootDir, "run1");
      const out2 = join(fixture.rootDir, "run2");
      await mkdir(out1, { recursive: true });
      await mkdir(out2, { recursive: true });

      await runSidecarCli({ inputPath: fixture.inputPath, outputDir: out1, includeAuditArtifacts: true });
      await runSidecarCli({ inputPath: fixture.inputPath, outputDir: out2, includeAuditArtifacts: true });

      const p1 = JSON.parse(await readFile(join(out1, "feedback-to-norm-proposal.json"), "utf8"));
      const p2 = JSON.parse(await readFile(join(out2, "feedback-to-norm-proposal.json"), "utf8"));
      validateFeedbackToNormProposal(p1);
      validateFeedbackToNormProposal(p2);

      expect(p1.generatedAt).toBe("generated-from-sidecar-cli-genat");
      expect(p2.generatedAt).toBe("generated-from-sidecar-cli-genat");
      expect(p1.generatedAt).toBe(p2.generatedAt);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });
});
