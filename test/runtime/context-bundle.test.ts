import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildContextBundleFromSidecarResult,
  validateContextBundleOutput
} from "../../src/runtime/context-bundle.js";
import { runSidecarCheck } from "../../src/runtime/sidecar-check-run.js";
import { EventLogger } from "../../src/utils/event-logger.js";
import type { EvidenceContentReader } from "../../src/contracts/base/types.js";
import { SIDECAR_ARTIFACT_PATHS } from "../../src/contracts/sidecar/sidecar-contracts.js";
import type { SidecarCheckInput } from "../../src/contracts/sidecar/sidecar-contracts.js";
import {
  softwareBenchmarkCases,
  type SoftwareBenchmarkCase
} from "../benchmark/runners/software-sidecar-runner.js";

class SilentTestLogger extends EventLogger {
  override log(): void {}
}

async function runCase(
  benchmarkCase: SoftwareBenchmarkCase,
  bundleMode: "blocking-only" | "full-cards" = "blocking-only",
  sidecarInput: SidecarCheckInput = benchmarkCase.input
) {
  const reader: EvidenceContentReader = async (evidence) => {
    if (!evidence.present) {
      return { content: null, error: evidence.error ?? "missing" };
    }
    try {
      return { content: await readFile(join(benchmarkCase.caseDir, evidence.path), "utf8") };
    } catch (error) {
      return { content: null, error: error instanceof Error ? error.message : String(error) };
    }
  };

  const sidecar = await runSidecarCheck(sidecarInput, {
    reader,
    artifactWriter: async () => {},
    logger: new SilentTestLogger()
  });

  return buildContextBundleFromSidecarResult({
    sidecar,
    sidecarInput,
    bundleMode
  });
}

async function rawEvidenceContents(benchmarkCase: SoftwareBenchmarkCase): Promise<string[]> {
  const contents: string[] = [];
  for (const evidence of Object.values(benchmarkCase.input.evidences)) {
    if (!evidence.present) continue;
    contents.push(await readFile(join(benchmarkCase.caseDir, evidence.path), "utf8"));
  }
  return contents;
}

function validBundle() {
  return {
    contract: {
      name: "normproof.context-bundle",
      version: "0.26.0"
    },
    runId: "strict-bundle",
    taskSummary: "Fix the failing test.",
    terminalVerdictStatus: "not_proven",
    mode: "controlled_mutation",
    bundleMode: "blocking-only",
    terminalBlockingGapCount: 1,
    diagnosticGapCount: 1,
    openObligationCards: [
      {
        obligationId: "verification_passed",
        status: "missing",
        severity: "blocking",
        closureId: "verification",
        requiredEvidence: ["verification_output"],
        reason: "Verification proof is missing."
      }
    ],
    failedObligationCards: [],
    claimCards: [],
    proofGapCards: [
      {
        obligationId: "verification_passed",
        kind: "missing_verification_output",
        severityClass: "terminal-blocking",
        terminalBlocking: true,
        requiredEvidence: "verification_output",
        nextEvidenceText: "Provide passing verification output."
      }
    ],
    evidenceCards: [
      {
        evidenceId: "verification_output",
        path: "evidence/verification-output.txt",
        present: false,
        declaredContentBytes: 0,
        pointerMetadataBytes: 112,
        authority: "A0",
        error: "Evidence file is missing.",
        summary: "Pointer metadata only.",
        closesOrSupportsIds: ["verification_passed"]
      }
    ],
    nextActionRequest: {
      kind: "provide-evidence",
      message: "Provide deterministic evidence for: verification_output.",
      requestedEvidence: ["verification_output"],
      requestedClaimIds: []
    },
    omittedContextNotes: [
      {
        group: "full-ledger",
        reason: "The bundle includes compact cards instead of the full ledger artifact.",
        sourceArtifactPath: "ledger.json"
      }
    ],
    costTelemetrySummary: {
      taskTextBytes: 21,
      evidencePointerCount: 1,
      evidencePointerMetadataBytes: 112,
      declaredEvidenceContentBytes: 0,
      fullContextEstimatedBytes: 400,
      minimalContextEstimatedBytes: 120,
      omittedEstimatedBytes: 280,
      proofGapCount: 2
    },
    sourceArtifactPaths: {
      ...SIDECAR_ARTIFACT_PATHS,
      contextBundle: "context-bundle.json"
    }
  };
}

function contextBundleFromProofGaps(proofGaps: Array<Record<string, unknown>>) {
  return buildContextBundleFromSidecarResult({
    sidecar: {
      verdict: {
        runId: "proof-gap-identity",
        status: "not_proven",
        summary: "Blocking proof gaps remain.",
        evidence: [],
        obligations: []
      },
      ledger: {
        version: "0.8",
        runId: "proof-gap-identity",
        generatedAt: "2026-06-11T00:00:00.000Z",
        normProfile: { id: "software-completion-v0", version: "0" },
        manifest: {
          taskId: "proof-gap-identity",
          mode: "controlled_mutation",
          allowsMutation: true
        },
        schemaContracts: {} as never,
        evidenceRegistry: {
          version: "0.8",
          items: [
            {
              id: "claim_map",
              kind: "claim_map",
              path: "evidence/claim-map.json",
              authority: "A0",
              present: false,
              createdBy: "harness",
              summary: "Missing claim map pointer.",
              error: "missing"
            },
            {
              id: "analysis_steps",
              kind: "analysis_steps",
              path: "evidence/analysis-steps.txt",
              authority: "A0",
              present: false,
              createdBy: "harness",
              summary: "Unreadable analysis steps pointer.",
              error: "Access denied by containment policy."
            }
          ],
          summary: { presentCount: 0, missingCount: 2, byAuthority: {} }
        },
        obligations: [
          {
            id: "claims_trace_to_data",
            title: "Claims trace to data",
            status: "open",
            blocking: true,
            requiredAuthority: "A0",
            providedAuthorities: [],
            evidenceIds: [],
            reason: "Claim support evidence is missing."
          }
        ],
        evidenceBindings: [],
        claimBindings: [],
        proofGaps,
        summary: {
          statusCounts: { open: 1, satisfied: 0, failed: 0, not_proven: 0, waived: 0 },
          openCount: 1,
          failedCount: 0,
          proofGapCount: proofGaps.length
        },
        derivation: {
          verdictStatus: "not_proven",
          ledgerStatus: "not_proven",
          inputVerdictStatus: "not_proven",
          reason: "Blocking proof gaps remain.",
          blockingObligationCount: 1,
          missingBlockingObligationCount: 1,
          failedBlockingObligationCount: 0,
          blockingProofGapCount: proofGaps.length,
          failedBlockingProofGapCount: 0
        }
      },
      enforcement: undefined,
      openObligationsSummary: {
        nextEvidenceNeeded: []
      },
      report: "",
      contextCostTelemetry: {
        taskTextBytes: 22,
        evidencePointerCount: 2,
        evidencePointerMetadataBytes: 220,
        declaredEvidenceContentBytes: 0,
        presentEvidenceCount: 0,
        missingEvidenceCount: 2,
        ledgerArtifactBytes: 600,
        reportArtifactBytes: 0,
        contextBundleArtifactBytes: 0,
        fullContextEstimatedBytes: 600,
        minimalContextEstimatedBytes: 220,
        omittedEstimatedBytes: 380,
        proofGapCount: proofGaps.length,
        openObligationCount: 1,
        failedObligationCount: 0
      },
      artifactPaths: {
        ...SIDECAR_ARTIFACT_PATHS,
        contextBundle: "context-bundle.json"
      }
    } as any,
    sidecarInput: {
      runId: "proof-gap-identity",
      taskText: "Verify proof gap identity.",
      taskAllowsMutation: true,
      evidences: {
        claim_map: {
          id: "claim_map",
          path: "evidence/claim-map.json",
          present: false,
          byteSize: 0,
          contentLoaded: false,
          error: "missing"
        },
        analysis_steps: {
          id: "analysis_steps",
          path: "evidence/analysis-steps.txt",
          present: false,
          byteSize: 0,
          contentLoaded: false,
          error: "Access denied by containment policy."
        }
      }
    },
    bundleMode: "blocking-only"
  });
}

describe("context bundle", () => {
  it("validates a compact context bundle generated from sidecar artifacts", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "read-only-sufficient-evidence");
    expect(benchmarkCase).toBeDefined();

    const bundle = await runCase(benchmarkCase!);
    const validated = validateContextBundleOutput(bundle);

    expect(validated.contract).toEqual({
      name: "normproof.context-bundle",
      version: "0.26.0"
    });
    expect(validated.runId).toBe("read-only-sufficient-evidence");
    expect(validated.bundleMode).toBe("blocking-only");
    expect(validated.terminalVerdictStatus).toBe("proven");
    expect(validated.normProfileId).toBe("software-completion-v0");
    expect(validated.mode).toBe("read_only");
    expect(validated.terminalBlockingGapCount).toBe(0);
    expect(validated.diagnosticGapCount).toBeGreaterThan(0);
    expect(validated.proofGapCards).toHaveLength(0);
    expect(validated.nextActionRequest.kind).toBe("none");
    expect(validated.nextActionRequest.message).toContain("no blocking proof repair is required");
    expect(validated.sourceArtifactPaths.ledger).toBe("ledger.json");
    expect(validated.sourceArtifactPaths.contextBundle).toBe("context-bundle.json");
    expect(validated.costTelemetrySummary.fullContextEstimatedBytes).toBeGreaterThan(0);
  });

  it("keeps older context bundles valid when claim card fields are absent", () => {
    const bundle = validBundle();
    const { claimCards: _claimCards, ...withoutClaimCards } = bundle;
    const nextActionRequest = {
      kind: withoutClaimCards.nextActionRequest.kind,
      message: withoutClaimCards.nextActionRequest.message,
      requestedEvidence: withoutClaimCards.nextActionRequest.requestedEvidence
    };

    const validated = validateContextBundleOutput({
      ...withoutClaimCards,
      nextActionRequest
    });

    expect(validated.claimCards).toEqual([]);
    expect(validated.nextActionRequest.requestedClaimIds).toEqual([]);
  });

  it("rejects stale context bundle contract versions after claim metadata fields became current", () => {
    const bundle = validBundle();

    expect(() =>
      validateContextBundleOutput({
        ...bundle,
        contract: {
          ...bundle.contract,
          version: "0.21.1"
        }
      })
    ).toThrow("contract.version must be 0.26.0");
  });

  it("keeps full card mode available for existing context bundle consumers", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "read-only-sufficient-evidence");
    expect(benchmarkCase).toBeDefined();

    const blockingOnly = await runCase(benchmarkCase!);
    const fullCards = await runCase(benchmarkCase!, "full-cards");

    expect(blockingOnly.bundleMode).toBe("blocking-only");
    expect(fullCards.bundleMode).toBe("full-cards");
    expect(blockingOnly.diagnosticGapCount).toBeGreaterThan(0);
    expect(blockingOnly.proofGapCards).toHaveLength(0);
    expect(fullCards.proofGapCards.some((gap) => !gap.terminalBlocking)).toBe(true);
    expect(fullCards.evidenceCards.length).toBeGreaterThanOrEqual(blockingOnly.evidenceCards.length);
  });

  it("does not include raw evidence content or omitted large artifacts", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "controlled-mutation-valid-verification");
    expect(benchmarkCase).toBeDefined();

    const bundle = await runCase(benchmarkCase!);
    const serialized = JSON.stringify(bundle);

    for (const rawContent of (await rawEvidenceContents(benchmarkCase!)).filter((content) => content.trim().length > 5)) {
      expect(serialized).not.toContain(rawContent.trim());
    }
    expect(serialized).not.toContain("tests passed");
    expect(serialized).not.toContain("Changed src/add.ts and ran npm test.");
    expect(bundle.omittedContextNotes.map((note) => note.group)).toEqual(
      expect.arrayContaining([
        "full-ledger",
        "full-report",
        "full-trace",
        "full-diff",
        "full-verification-output",
        "full-norm-profile",
        "full-host-final-answer"
      ])
    );
  });

  it("projects the safe profile selector as the omitted source path", async () => {
    const benchmarkCase = softwareBenchmarkCases.find(
      (entry) => entry.id === "controlled-mutation-valid-verification"
    );
    expect(benchmarkCase?.input.taskManifest).toBeDefined();
    if (!benchmarkCase?.input.taskManifest) return;
    const sidecarInput: SidecarCheckInput = {
      ...benchmarkCase.input,
      taskManifest: {
        ...benchmarkCase.input.taskManifest,
        normProfile: "data-analysis-v0"
      }
    };

    const bundle = await runCase(benchmarkCase, "blocking-only", sidecarInput);
    const note = bundle.omittedContextNotes.find(({ group }) => group === "full-norm-profile");

    expect(note?.sourceArtifactPath).toBe("norm-packs/data-analysis-v0/profile.json");
  });

  it("generates a valid metadata-only bundle for every benchmark case", async () => {
    for (const benchmarkCase of softwareBenchmarkCases) {
      const bundle = validateContextBundleOutput(await runCase(benchmarkCase));
      const serialized = JSON.stringify(bundle);

      expect(bundle.runId).toBe(benchmarkCase.id);
      if (bundle.terminalBlockingGapCount > 0) {
        expect(bundle.evidenceCards.length).toBeGreaterThan(0);
      }
      expect(bundle.omittedContextNotes.length).toBeGreaterThan(0);
      for (const rawContent of (await rawEvidenceContents(benchmarkCase)).filter((content) => {
        const trimmed = content.trim();
        return trimmed.length > 5 && !benchmarkCase.input.taskText.includes(trimmed);
      })) {
        expect(serialized).not.toContain(rawContent.trim());
      }
    }
  });

  it("keeps host final answer as non-proof and requests specific missing evidence", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "host-claim-only-final-answer");
    expect(benchmarkCase).toBeDefined();

    const bundle = await runCase(benchmarkCase!);

    expect(bundle.terminalVerdictStatus).toBe("not_proven");
    expect(bundle.terminalBlockingGapCount).toBeGreaterThan(0);
    expect(bundle.nextActionRequest.kind).toBe("provide-evidence");
    expect(bundle.nextActionRequest.message).not.toContain("host claim");
    expect(bundle.nextActionRequest.requestedEvidence).toEqual(
      expect.arrayContaining(["changed_files", "verification_command", "verification_exit_code"])
    );
  });

  it("uses requiredEvidenceId proof gap identity for cards and next action requests", () => {
    const bundle = contextBundleFromProofGaps([
      {
        obligationId: "claims_trace_to_data",
        kind: "missing_evidence",
        reason: "Claim support evidence is missing.",
        requiredEvidenceId: "claim_map"
      }
    ]);

    expect(bundle.proofGapCards).toContainEqual(
      expect.objectContaining({
        obligationId: "claims_trace_to_data",
        requiredEvidence: "claim_map",
        nextEvidenceText: "Provide claim_map evidence."
      })
    );
    expect(bundle.nextActionRequest.requestedEvidence).toContain("claim_map");
  });

  it("preserves denied and unreadable requiredEvidenceId names in context bundle cards", () => {
    const bundle = contextBundleFromProofGaps([
      {
        obligationId: "claims_trace_to_data",
        kind: "unreadable_file",
        reason: "Access denied to evidence file analysis_steps.",
        requiredEvidenceId: "analysis_steps"
      },
      {
        obligationId: "claims_trace_to_data",
        kind: "missing_file",
        reason: "Required evidence file claim_map is missing.",
        requiredEvidenceId: "claim_map"
      }
    ]);

    expect(bundle.proofGapCards.map((card) => card.requiredEvidence)).toEqual(
      expect.arrayContaining(["analysis_steps", "claim_map"])
    );
    expect(bundle.nextActionRequest.requestedEvidence).toEqual(
      expect.arrayContaining(["analysis_steps", "claim_map"])
    );
  });

  it("expands requiredEvidenceIds proof gaps into cards for every concrete evidence name", () => {
    const bundle = contextBundleFromProofGaps([
      {
        obligationId: "claims_trace_to_data",
        kind: "missing_evidence",
        reason: "Claim support evidence is missing.",
        requiredEvidenceIds: ["analysis_steps", "claim_map"]
      }
    ]);

    expect(bundle.proofGapCards.map((card) => card.requiredEvidence)).toEqual(
      expect.arrayContaining(["analysis_steps", "claim_map"])
    );
    expect(bundle.nextActionRequest.requestedEvidence).toEqual(
      expect.arrayContaining(["analysis_steps", "claim_map"])
    );
  });

  it("preserves claim ids in proof gap cards, claim cards, and next action requests", () => {
    const bundle = buildContextBundleFromSidecarResult({
      sidecar: {
        verdict: {
          runId: "claim-card-run",
          status: "not_proven",
          summary: "Claim evidence is missing.",
          evidence: [],
          obligations: []
        },
        ledger: {
          version: "0.8",
          runId: "claim-card-run",
          generatedAt: "2026-06-11T00:00:00.000Z",
          normProfile: { id: "data-analysis-review-v0", version: "0" },
          manifest: {
            taskId: "claim-card-run",
            mode: "read_only",
            allowsMutation: false
          },
          schemaContracts: {} as never,
          evidenceRegistry: {
            version: "0.8",
            items: [],
            summary: { presentCount: 0, missingCount: 0, byAuthority: {} }
          },
          obligations: [
            {
              id: "claims_trace_to_data",
              title: "Claims trace to data",
              status: "open",
              blocking: true,
              requiredAuthority: "A0",
              providedAuthorities: [],
              evidenceIds: ["claim_map"],
              reason: "Claim support evidence is missing."
            }
          ],
          evidenceBindings: [],
          claimBindings: [
            {
              claimId: "claim_revenue_change",
              claimType: "numeric",
              domain: "data-analysis-review",
              supportStatus: "unsupported",
              requiredEvidenceIds: ["calculation_artifact"],
              providedEvidenceIds: [],
              missingEvidenceIds: ["calculation_artifact"],
              bindingStatus: "missing",
              linkedObligationIds: ["claims_trace_to_data"]
            }
          ],
          proofGaps: [
            {
              obligationId: "claims_trace_to_data",
              claimId: "claim_revenue_change",
              kind: "missing_evidence",
              reason: "Claim support evidence is missing.",
              requiredEvidenceId: "calculation_artifact"
            }
          ],
          summary: {
            statusCounts: { open: 1, satisfied: 0, failed: 0, not_proven: 0, waived: 0 },
            openCount: 1,
            failedCount: 0,
            proofGapCount: 1
          },
          derivation: {
            verdictStatus: "not_proven",
            ledgerStatus: "not_proven",
            inputVerdictStatus: "not_proven",
            reason: "Claim evidence is missing.",
            blockingObligationCount: 1,
            missingBlockingObligationCount: 1,
            failedBlockingObligationCount: 0,
            blockingProofGapCount: 1,
            failedBlockingProofGapCount: 0
          }
        },
        enforcement: undefined,
        openObligationsSummary: {
          nextEvidenceNeeded: ["calculation_artifact"]
        },
        report: "",
        contextCostTelemetry: {
          taskTextBytes: 22,
          evidencePointerCount: 1,
          evidencePointerMetadataBytes: 100,
          declaredEvidenceContentBytes: 0,
          presentEvidenceCount: 0,
          missingEvidenceCount: 1,
          ledgerArtifactBytes: 600,
          reportArtifactBytes: 0,
          contextBundleArtifactBytes: 0,
          fullContextEstimatedBytes: 600,
          minimalContextEstimatedBytes: 220,
          omittedEstimatedBytes: 380,
          proofGapCount: 1,
          openObligationCount: 1,
          failedObligationCount: 0
        },
        artifactPaths: {
          ...SIDECAR_ARTIFACT_PATHS,
          contextBundle: "context-bundle.json"
        }
      } as any,
      sidecarInput: {
        runId: "claim-card-run",
        taskText: "Review claim support.",
        taskAllowsMutation: false,
        evidences: {}
      },
      bundleMode: "blocking-only"
    });

    expect(bundle.claimCards).toContainEqual(
      expect.objectContaining({
        claimId: "claim_revenue_change",
        missingEvidence: ["calculation_artifact"],
        terminalBlocking: true
      })
    );
    expect(bundle.proofGapCards).toContainEqual(
      expect.objectContaining({
        claimId: "claim_revenue_change",
        requiredEvidence: "calculation_artifact"
      })
    );
    expect(bundle.nextActionRequest.requestedClaimIds).toEqual(["claim_revenue_change"]);
  });

  it("produces a verification-focused next action for failed verification", async () => {
    const benchmarkCase = softwareBenchmarkCases.find((entry) => entry.id === "controlled-mutation-failed-verification");
    expect(benchmarkCase).toBeDefined();

    const bundle = await runCase(benchmarkCase!);

    expect(bundle.terminalVerdictStatus).toBe("failed");
    expect(bundle.terminalBlockingGapCount).toBeGreaterThan(0);
    expect(bundle.nextActionRequest.kind).toBe("rerun-verification");
    expect(bundle.nextActionRequest.message).toContain("verification");
    expect(bundle.proofGapCards.some((gap) => gap.kind === "verification_failed" && gap.terminalBlocking)).toBe(true);
  });

  it("rejects unknown fields throughout the context bundle contract", () => {
    const cases = [
      { label: "top level", mutate: (bundle: ReturnType<typeof validBundle>) => ({ ...bundle, extra: true }) },
      {
        label: "obligation card",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          openObligationCards: [{ ...bundle.openObligationCards[0], extra: true }]
        })
      },
      {
        label: "proof gap card",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          proofGapCards: [{ ...bundle.proofGapCards[0], extra: true }]
        })
      },
      {
        label: "claim card",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          claimCards: [
            {
              claimId: "claim_revenue_change",
              claimType: "numeric",
              domain: "data-analysis-review",
              supportStatus: "unsupported",
              requiredEvidence: ["calculation_artifact"],
              missingEvidence: ["calculation_artifact"],
              linkedObligationIds: ["claims_trace_to_data"],
              terminalBlocking: true,
              extra: true
            }
          ]
        })
      },
      {
        label: "evidence card",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          evidenceCards: [{ ...bundle.evidenceCards[0], extra: true }]
        })
      },
      {
        label: "next action request",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          nextActionRequest: { ...bundle.nextActionRequest, extra: true }
        })
      },
      {
        label: "omitted context note",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          omittedContextNotes: [{ ...bundle.omittedContextNotes[0], extra: true }]
        })
      },
      {
        label: "telemetry summary",
        mutate: (bundle: ReturnType<typeof validBundle>) => ({
          ...bundle,
          costTelemetrySummary: { ...bundle.costTelemetrySummary, extra: true }
        })
      }
    ];

    for (const entry of cases) {
      expect(() => validateContextBundleOutput(entry.mutate(validBundle())), entry.label).toThrow("unknown field");
    }
  });

  it("rejects raw content carrier fields anywhere in context bundle validation", () => {
    const carrierFields = ["content", "text", "output", "command", "finalAnswer", "raw", "body", "value"];

    expect(() => validateContextBundleOutput({ ...validBundle(), raw: "raw bundle body" })).toThrow(
      "raw content carrier field"
    );

    for (const field of carrierFields) {
      const bundle = validBundle();
      bundle.evidenceCards = [{ ...bundle.evidenceCards[0], [field]: "raw evidence body" }];
      expect(() => validateContextBundleOutput(bundle), field).toThrow("raw content carrier field");
    }
  });

  it("sanitizes and caps compact text fields during validation", () => {
    const bundle = validBundle();
    const rawText =
      "Final answer: Changed a secret file.\nverification output: stack trace secret\n" +
      "diff --git a/src/private.ts b/src/private.ts\nnpm run private-check " +
      "x".repeat(600);
    bundle.taskSummary = rawText;
    bundle.openObligationCards[0].reason = rawText;
    bundle.proofGapCards[0].nextEvidenceText = rawText;
    bundle.evidenceCards[0].error = rawText;
    bundle.evidenceCards[0].summary = rawText;
    bundle.nextActionRequest.message = rawText;
    bundle.omittedContextNotes[0].reason = rawText;

    const validated = validateContextBundleOutput(bundle);
    const compactTexts = [
      validated.taskSummary,
      validated.openObligationCards[0].reason,
      validated.proofGapCards[0].nextEvidenceText,
      validated.evidenceCards[0].error,
      validated.evidenceCards[0].summary,
      validated.nextActionRequest.message,
      validated.omittedContextNotes[0].reason
    ].filter((value): value is string => typeof value === "string");

    for (const compactText of compactTexts) {
      expect(compactText.length).toBeLessThanOrEqual(220);
      expect(compactText).not.toMatch(/\s{2,}|\n/);
      expect(compactText).not.toContain("Changed a secret file");
      expect(compactText).not.toContain("stack trace secret");
      expect(compactText).not.toContain("diff --git");
      expect(compactText).not.toContain("npm run private-check");
    }
  });
});
