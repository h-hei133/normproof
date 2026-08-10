import type { RunInputs, EvidencePointer, EvidenceContentReader } from "../../src/contracts/base/types.js";

const mockDatabase = new Map<string, Record<string, any>>();

const dummyReader: EvidenceContentReader = async (pointer) => {
  let matchedFlat: Record<string, any> | undefined;
  for (const [runId, flat] of mockDatabase.entries()) {
    if (pointer.path.includes(runId)) {
      matchedFlat = flat;
      break;
    }
  }
  if (!matchedFlat) {
    const nextVal = mockDatabase.values().next().value;
    if (nextVal) {
      matchedFlat = nextVal;
    }
  }
  if (!matchedFlat) {
    return { content: null };
  }
  let key = pointer.id;
  if (key === "host_final_answer" || key === "final_answer") {
    key = "finalAnswer";
  } else if (key === "git_status") {
    key = "gitStatus";
  } else if (key === "git_diff") {
    key = "gitDiff";
  } else if (key === "git_status_before") {
    key = "gitStatusBeforePorcelain";
  } else if (key === "git_status_after") {
    key = "gitStatusAfterPorcelain";
  } else if (key === "git_diff_before") {
    key = "gitDiffBefore";
  } else if (key === "git_diff_after") {
    key = "gitDiffAfter";
  } else if (key === "changed_files") {
    key = "changedFilesText";
  } else if (key === "verification_command") {
    key = "verificationCommand";
  } else if (key === "verification_output") {
    key = "verificationOutput";
  } else if (key === "verification_exit_code") {
    key = "verificationExitCode";
  } else if (key === "verification_runs") {
    key = "verificationRunsJson";
  } else if (key === "package_scripts") {
    key = "packageScriptsJson";
  } else if (key === "data_analysis_assertions") {
    key = "dataAnalysisAssertionsJson";
  } else if (key === "claim_map") {
    key = "claimMapJson";
  } else if (key === "task_manifest") {
    key = "taskManifestText";
  } else if (key === "run_metadata") {
    key = "runMetadataJson";
  }
  const content = matchedFlat[key];
  return { content: typeof content === "string" ? content : null };
};

function mockInputs(flat: Record<string, any>): RunInputs {
  const runId = typeof flat.runId === "string" ? flat.runId : "mock-run";
  mockDatabase.set(runId, flat);

  const evidences: Record<string, EvidencePointer> = {};
  const add = (key: string, content: unknown, extension: string) => {
    if (typeof content === "string") {
      evidences[key] = {
        id: key,
        path: `evidence/${runId}/${key.replace(/_/g, "-")}.${extension}`,
        present: true,
        byteSize: Buffer.byteLength(content, "utf8"),
        contentLoaded: false
      };
    }
  };
  add("host_final_answer", flat.finalAnswer, "md");
  add("git_status", flat.gitStatus, "txt");
  add("git_diff", flat.gitDiff, "patch");
  add("git_status_before", flat.gitStatusBeforePorcelain, "porcelain");
  add("git_status_after", flat.gitStatusAfterPorcelain, "porcelain");
  add("git_diff_before", flat.gitDiffBefore, "patch");
  add("git_diff_after", flat.gitDiffAfter, "patch");
  add("changed_files", flat.changedFilesText, "txt");
  add("verification_command", flat.verificationCommand, "txt");
  add("verification_output", flat.verificationOutput, "txt");
  add("verification_exit_code", flat.verificationExitCode, "txt");
  add("verification_runs", flat.verificationRunsJson, "json");
  add("package_scripts", flat.packageScriptsJson, "json");
  add("data_analysis_assertions", flat.dataAnalysisAssertionsJson, "json");
  add("claim_map", flat.claimMapJson, "json");
  add("task_manifest", flat.taskManifestText, "json");
  add("run_metadata", flat.runMetadataJson, "json");

  return {
    runId,
    taskText: typeof flat.taskText === "string" ? flat.taskText : "mock task",
    taskAllowsMutation: typeof flat.taskAllowsMutation === "boolean" ? flat.taskAllowsMutation : undefined,
    evidences
  };
}

import { describe, expect, it } from "vitest";
import { bindEvidenceToCompiledObligations } from "../../src/core/evidence-binding.js";
import { buildEvidenceRegistry } from "../../src/core/evidence-registry.js";
import type { CompiledObligation, VerificationCommandMatch } from "../../src/engine/proof/compiled-obligations.js";
;

function compiled(overrides: Partial<CompiledObligation> = {}): CompiledObligation {
  return {
    id: "verification_passed_if_required",
    templateId: "verification_passed_if_required",
    title: "Required verification passed",
    source: "norm-profile",
    severity: "blocking",
    status: "satisfied",
    reason: "The captured verification exit code is 0.",
    requiredWhen: { kind: "compare", left: { kind: "task", fact: "allowsMutation" }, operator: "==", right: { kind: "literal", value: true } },
    requiredEvidence: ["verification_exit_code", "verification_output"],
    evidenceRefs: ["verification_exit_code", "verification_output"],
    requiredAuthority: "A0",
    profile: { id: "software-completion-v0", version: "0" },
    closureId: "verification_passed",
    ...overrides
  };
}

function inputs(overrides: Partial<Record<string, unknown>> = {}): RunInputs {
  const raw = {
    runId: "binding-run",
    taskText: "Fix a bug.",
    finalAnswer: "Changed src/fix.ts and ran npm test.",
    gitStatus: " M src/fix.ts\n",
    gitDiff: "diff --git a/src/fix.ts b/src/fix.ts\n",
    changedFilesText: "src/fix.ts\n",
    verificationCommand: "npm test\n",
    verificationOutput: "All tests passed\n",
    verificationExitCode: "0\n",
    taskAllowsMutation: true,
    ...overrides
  };
  return mockInputs(raw);
}

describe("evidence binding", () => {
  it("binds required evidence with sufficient authority", async () => {
    const registry = await buildEvidenceRegistry(inputs());
    const result = bindEvidenceToCompiledObligations([compiled()], registry);

    expect(result.bindings).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed_if_required",
        requiredEvidenceKind: "verification_exit_code",
        evidenceId: "verification_exit_code",
        bindingStatus: "bound",
        authority: "A0",
        requiredAuthority: "A0"
      })
    );
    expect(result.proofGaps).toEqual([]);
  });

  it("records a missing binding and proof gap when required evidence is absent", async () => {
    const registry = await buildEvidenceRegistry(inputs({ verificationExitCode: undefined }));
    const result = bindEvidenceToCompiledObligations([compiled()], registry);

    expect(result.bindings).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed_if_required",
        requiredEvidenceKind: "verification_exit_code",
        bindingStatus: "missing",
        proofGap: expect.objectContaining({
          kind: "missing_evidence"
        })
      })
    );
    expect(result.proofGaps).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed_if_required",
        kind: "missing_evidence",
        requiredEvidenceId: "verification_exit_code"
      })
    );
  });

  it("records untrusted evidence and does not treat it as a valid blocking proof", async () => {
    const registry = await buildEvidenceRegistry(inputs());
    const verificationExitCode = registry.items.find((item) => item.id === "verification_exit_code");

    if (!verificationExitCode) {
      throw new Error("test setup failed");
    }

    verificationExitCode.authority = "A4";

    const result = bindEvidenceToCompiledObligations([compiled()], registry);

    expect(result.bindings).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed_if_required",
        requiredEvidenceKind: "verification_exit_code",
        evidenceId: "verification_exit_code",
        bindingStatus: "untrusted",
        authority: "A4",
        proofGap: expect.objectContaining({
          kind: "untrusted_evidence"
        })
      })
    );
    expect(result.proofGaps).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed_if_required",
        kind: "untrusted_evidence"
      })
    );
  });

  it("command binding requiredAuthority comes from the compiled manifest verification obligation", async () => {
    const registry = await buildEvidenceRegistry(inputs());
    const manifestVerifOb = compiled({
      id: "manifest_verification_executed_when_manifest_declares_commands",
      templateId: "manifest_verification_executed_when_manifest_declares_commands",
      closureId: "manifest_verification_executed",
      requiredAuthority: "A2",
      requiredEvidence: ["verification_command", "verification_exit_code"]
    });

    const mockMatch: VerificationCommandMatch = {
      declaredCommands: ["npm test"],
      matched: true,
      allDeclaredCommandsPassed: true,
      commandBindings: [
        {
          declaredCommand: "npm test",
          evidenceId: "verification_command",
          matched: true,
          bindingStatus: "bound",
          reason: "Matched command successfully",
          outputCaptured: false
        }
      ]
    };

    const result = bindEvidenceToCompiledObligations([manifestVerifOb], registry, {
      verificationCommandMatch: mockMatch
    });

    const record = result.bindings.find((b) => b.obligationId === "manifest_verification_executed_when_manifest_declares_commands" && b.declaredCommand !== undefined);
    expect(record).toBeDefined();
    expect(record!.requiredAuthority).toBe("A2");
  });

  it("evidence binding does not match git_status proof gaps to git_diff through prefix logic", async () => {
    const registry = await buildEvidenceRegistry(inputs());

    const ob = compiled({
      id: "mutation_policy_respected",
      requiredEvidence: ["git_status", "git_diff"],
      requiredAuthority: "A0",
      proofGap: {
        kind: "unexpected_mutation",
        reason: "Git status has modifications",
        requiredEvidenceId: "git_status"
      }
    });

    const result = bindEvidenceToCompiledObligations([ob], registry);

    const gitStatusBinding = result.bindings.find((b) => b.requiredEvidenceKind === "git_status");
    const gitDiffBinding = result.bindings.find((b) => b.requiredEvidenceKind === "git_diff");

    expect(gitStatusBinding?.proofGap).toBeDefined();
    expect(gitDiffBinding?.proofGap).toBeUndefined();
  });

  it("a proof gap that applies to several evidence ids uses explicit requiredEvidenceIds", async () => {
    const registry = await buildEvidenceRegistry(inputs());

    const ob = compiled({
      id: "mutation_policy_respected",
      requiredEvidence: ["git_status", "git_diff"],
      requiredAuthority: "A0",
      proofGap: {
        kind: "unexpected_mutation",
        reason: "Git modifications detected",
        requiredEvidenceIds: ["git_status", "git_diff"]
      }
    });

    const result = bindEvidenceToCompiledObligations([ob], registry);

    const gitStatusBinding = result.bindings.find((b) => b.requiredEvidenceKind === "git_status");
    const gitDiffBinding = result.bindings.find((b) => b.requiredEvidenceKind === "git_diff");

    expect(gitStatusBinding?.proofGap).toBeDefined();
    expect(gitDiffBinding?.proofGap).toBeDefined();
  });

  it("evidence binding emits no binding record for obligation ids absent from compiled obligations", async () => {
    const registry = await buildEvidenceRegistry(inputs());

    const mockMatch: VerificationCommandMatch = {
      declaredCommands: ["npm test"],
      matched: true,
      allDeclaredCommandsPassed: true,
      commandBindings: [
        {
          declaredCommand: "npm test",
          evidenceId: "verification_command",
          matched: true,
          bindingStatus: "bound",
          reason: "Matched command successfully",
          outputCaptured: false
        }
      ]
    };

    const result = bindEvidenceToCompiledObligations([], registry, {
      verificationCommandMatch: mockMatch
    });

    expect(result.bindings.length).toBe(0);
    expect(result.proofGaps.length).toBe(0);
  });

  it("a failed obligation proof gap without requiredEvidenceId or requiredEvidenceIds does not attach proof gaps to each required evidence binding", async () => {
    const registry = await buildEvidenceRegistry(inputs());

    const ob = compiled({
      id: "mutation_policy_respected",
      status: "failed",
      requiredEvidence: ["git_status", "git_diff"],
      requiredAuthority: "A0",
      proofGap: {
        kind: "unexpected_mutation",
        reason: "Failed without hint"
      }
    });

    const result = bindEvidenceToCompiledObligations([ob], registry);

    const gitStatusBinding = result.bindings.find((b) => b.requiredEvidenceKind === "git_status");
    const gitDiffBinding = result.bindings.find((b) => b.requiredEvidenceKind === "git_diff");

    expect(gitStatusBinding?.proofGap).toBeUndefined();
    expect(gitDiffBinding?.proofGap).toBeUndefined();
  });

  it("command binding actual authority comes from the command evidence registry item when present", async () => {
    const registry = await buildEvidenceRegistry(inputs());
    const verificationCommand = registry.items.find((item) => item.id === "verification_command");
    if (verificationCommand) {
      verificationCommand.authority = "A2";
    }

    const manifestVerifOb = compiled({
      id: "manifest_verification_executed_when_manifest_declares_commands",
      templateId: "manifest_verification_executed_when_manifest_declares_commands",
      closureId: "manifest_verification_executed",
      requiredAuthority: "A0",
      requiredEvidence: ["verification_command", "verification_exit_code"]
    });

    const mockMatch: VerificationCommandMatch = {
      declaredCommands: ["npm test"],
      matched: true,
      allDeclaredCommandsPassed: true,
      commandBindings: [
        {
          declaredCommand: "npm test",
          evidenceId: "verification_command",
          matched: true,
          bindingStatus: "bound",
          reason: "Matched",
          outputCaptured: false
        }
      ]
    };

    const result = bindEvidenceToCompiledObligations([manifestVerifOb], registry, {
      verificationCommandMatch: mockMatch
    });

    const record = result.bindings.find((b) => b.obligationId === "manifest_verification_executed_when_manifest_declares_commands" && b.declaredCommand !== undefined);
    expect(record).toBeDefined();
    expect(record!.authority).toBe("A2");
  });

  it("command binding actual authority comes from verification_runs registry item when command evidence item is absent but verification_runs is present", async () => {
    const customInputs = inputs({
      verificationCommand: undefined,
      verificationRunsJson: "{}"
    });
    const registry = await buildEvidenceRegistry(customInputs);
    const verificationRunsItem = registry.items.find((item) => item.id === "verification_runs");
    if (verificationRunsItem) {
      verificationRunsItem.present = true;
      verificationRunsItem.authority = "A3";
    }

    const manifestVerifOb = compiled({
      id: "manifest_verification_executed_when_manifest_declares_commands",
      templateId: "manifest_verification_executed_when_manifest_declares_commands",
      closureId: "manifest_verification_executed",
      requiredAuthority: "A0",
      requiredEvidence: ["verification_command", "verification_exit_code"]
    });

    const mockMatch: VerificationCommandMatch = {
      declaredCommands: ["npm test"],
      matched: true,
      allDeclaredCommandsPassed: true,
      commandBindings: [
        {
          declaredCommand: "npm test",
          matched: true,
          bindingStatus: "bound",
          reason: "Matched",
          outputCaptured: false
        }
      ]
    };

    const result = bindEvidenceToCompiledObligations([manifestVerifOb], registry, {
      verificationCommandMatch: mockMatch
    });

    const record = result.bindings.find((b) => b.obligationId === "manifest_verification_executed_when_manifest_declares_commands" && b.declaredCommand !== undefined);
    expect(record).toBeDefined();
    expect(record!.authority).toBe("A3");
  });

  it("command binding actual authority is omitted when no registry evidence supports it", async () => {
    const customInputs = inputs({
      verificationCommand: undefined,
      verificationRunsJson: undefined
    });
    const registry = await buildEvidenceRegistry(customInputs);

    const manifestVerifOb = compiled({
      id: "manifest_verification_executed_when_manifest_declares_commands",
      templateId: "manifest_verification_executed_when_manifest_declares_commands",
      closureId: "manifest_verification_executed",
      requiredAuthority: "A0",
      requiredEvidence: ["verification_command", "verification_exit_code"]
    });

    const mockMatch: VerificationCommandMatch = {
      declaredCommands: ["npm test"],
      matched: true,
      allDeclaredCommandsPassed: true,
      commandBindings: [
        {
          declaredCommand: "npm test",
          matched: true,
          bindingStatus: "bound",
          reason: "Matched",
          outputCaptured: false
        }
      ]
    };

    const result = bindEvidenceToCompiledObligations([manifestVerifOb], registry, {
      verificationCommandMatch: mockMatch
    });

    const record = result.bindings.find((b) => b.obligationId === "manifest_verification_executed_when_manifest_declares_commands" && b.declaredCommand !== undefined);
    expect(record).toBeDefined();
    expect(record!.authority).toBeUndefined();
  });
});
