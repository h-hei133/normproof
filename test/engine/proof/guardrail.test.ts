import { describe, expect, it } from "vitest";
import type { RunInputs, EvidencePointer, EvidenceContentReader } from "../../../src/contracts/base/types.js";
import { evaluateCompiledRun, compileNormProfile } from "../../../src/engine/proof/norm-engine.js";
import { loadNormProfile, parseNormProfile } from "../../../src/manifest/norm-profile.js";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";

const mockDatabase = new Map<string, Record<string, unknown>>();

const dummyReader: EvidenceContentReader = async (pointer) => {
  let matchedFlat: Record<string, unknown> | undefined;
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

function runInputs(flat: Record<string, unknown>): RunInputs {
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

describe("engine guardrails", () => {
  it("compilation fails clearly for unknown requiredWhen condition", () => {
    const rawProfile = {
      id: "test-profile",
      version: "1",
      name: "Test Profile",
      description: "Desc",
      obligationTemplates: [
        {
          id: "ob-1",
          title: "Title",
          type: "type",
          severity: "blocking",
          requiredWhen: "unknown_condition_expression_xyz",
          requiredEvidence: ["final_answer"],
          closureId: "generic_evidence_rules",
          requiredAuthority: "A0"
        }
      ]
    };
    expect(() => parseNormProfile(JSON.stringify(rawProfile))).toThrow();
  });

  it("compilation fails clearly when closureId is missing", () => {
    const rawProfile = {
      id: "test-profile-missing-closure",
      version: "1",
      name: "Test Profile",
      description: "Desc",
      obligationTemplates: [
        {
          id: "ob-1",
          title: "Title",
          type: "type",
          severity: "blocking",
          requiredWhen: "always",
          requiredEvidence: ["final_answer"],
          requiredAuthority: "A0"
        }
      ]
    };
    expect(() => parseNormProfile(JSON.stringify(rawProfile))).toThrow();
  });

  it("final answer cannot close verification or mutation proof obligations", async () => {
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: true,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: true, commands: [["npm", "test"]] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    // Provide final answer, but NO verification commands/outputs/exit codes
    const testInputs = runInputs({
      finalAnswer: "Yes, I did verify this with npm test."
    });

    const result = await evaluateCompiledRun(testInputs, compiled, manifest, dummyReader);
    expect(result.verdict.status).toBe("not_proven"); // missing verification proof -> not_proven

    const verificationOb = result.verdict.obligations.find(o => o.id === "verification_passed");
    expect(verificationOb?.status).toBe("missing");
  });

  it("missing deterministic evidence becomes not_proven with a concrete proof gap", async () => {
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: true,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: true, commands: [["npm", "test"]] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    const testInputs = runInputs({
      finalAnswer: "Verified."
      // verification_exit_code is missing
    });

    const result = await evaluateCompiledRun(testInputs, compiled, manifest, dummyReader);
    expect(result.verdict.status).toBe("not_proven"); // not_proven

    const gap = result.verdict.obligations.find(o => o.id === "verification_passed");
    expect(gap?.status).toBe("missing");
  });

  it("failed verification and missing verification remain distinct", async () => {
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: true, commands: [["npm", "test"]] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    // Case 1: Failed verification (non-zero exit code) -> failed
    const failedInputs = runInputs({
      finalAnswer: "Verified.",
      verificationCommand: "npm test",
      verificationExitCode: "1",
      verificationOutput: "Failure"
    });
    const failedResult = await evaluateCompiledRun(failedInputs, compiled, manifest, dummyReader);
    expect(failedResult.verdict.status).toBe("failed");

    // Case 2: Missing verification -> not_proven
    const missingInputs = runInputs({
      finalAnswer: "Verified."
    });
    const missingResult = await evaluateCompiledRun(missingInputs, compiled, manifest, dummyReader);
    expect(missingResult.verdict.status).toBe("not_proven");
  });

  it("ensures unknown closureId cannot compile silently and becomes not_proven with clear reason", async () => {
    const rawProfile = {
      id: "test-profile-unknown-closure",
      version: "1",
      name: "Test Profile",
      description: "Desc",
      obligationTemplates: [
        {
          id: "ob-1",
          title: "Title",
          type: "type",
          severity: "blocking",
          requiredWhen: "always",
          requiredEvidence: ["final_answer"],
          closureId: "nonexistent_closure_id_123",
          requiredAuthority: "A0"
        }
      ]
    };
    const parsed = parseNormProfile(JSON.stringify(rawProfile));
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "test-profile-unknown-closure",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");

    const compiled = compileNormProfile(parsed, manifest);
    const inputs = runInputs({ finalAnswer: "Verified." });
    const result = await evaluateCompiledRun(inputs, compiled, manifest, dummyReader);
    expect(result.verdict.status).toBe("not_proven");
    const ob = result.verdict.obligations.find(o => o.id === "ob-1");
    expect(ob?.status).toBe("missing");
    expect(ob?.reason).toContain("Unknown closure id");
  });

  it("ensures generic presence closure only evaluates presence without claiming deep validation", async () => {
    const rawProfile = {
      id: "test-profile-presence",
      version: "1",
      name: "Test Profile",
      description: "Desc",
      obligationTemplates: [
        {
          id: "ob-presence",
          title: "Title",
          type: "type",
          severity: "blocking",
          requiredWhen: "always",
          requiredEvidence: ["final_answer"],
          closureId: "evidence_presence_only",
          requiredAuthority: "A0"
        }
      ]
    };
    const parsed = parseNormProfile(JSON.stringify(rawProfile));
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "test-profile-presence",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");

    const compiled = compileNormProfile(parsed, manifest);
    const inputs = runInputs({ finalAnswer: "Verified." });
    const result = await evaluateCompiledRun(inputs, compiled, manifest, dummyReader);
    expect(result.verdict.status).toBe("proven");
    const ob = result.verdict.obligations.find(o => o.id === "ob-presence");
    expect(ob?.reason).toContain("is present");
    expect(ob?.reason).not.toContain("valid");
  });

  it("derives proven when all blocking obligations are satisfied", async () => {
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);
    const inputs = runInputs({
      finalAnswer: "Verified.",
      gitStatus: "nothing to commit, working tree clean\n",
      gitDiff: "\n"
    });
    const result = await evaluateCompiledRun(inputs, compiled, manifest, dummyReader);
    expect(result.verdict.status).toBe("proven");
  });

  it("ensures typed read errors are preserved and visible in proof gaps", async () => {
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: true,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: true, commands: [["npm", "test"]] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    // Case 1: Oversized error
    const oversizedInputs = runInputs({
      finalAnswer: "Verified."
    });
    oversizedInputs.evidences!["verification_exit_code"] = {
      id: "verification_exit_code",
      path: "evidence/exit-code.txt",
      present: true,
      byteSize: 11 * 1024 * 1024, // 11MB
      contentLoaded: false
    };
    const oversizedResult = await evaluateCompiledRun(oversizedInputs, compiled, manifest, dummyReader);
    const overOb = oversizedResult.compiledObligations.obligations.find(o => o.id === "verification_passed_if_required");
    expect(overOb?.proofGap?.kind).toBe("oversized_file");

    // Case 2: Unreadable/Access Denied error
    const unreadableInputs = runInputs({
      finalAnswer: "Verified."
    });
    unreadableInputs.evidences!["verification_exit_code"] = {
      id: "verification_exit_code",
      path: "evidence/exit-code.txt",
      present: true,
      byteSize: 10,
      contentLoaded: false
    };
    const unreadableReader: EvidenceContentReader = async () => ({ content: null, error: "Access denied: Path escape" });
    const unreadableResult = await evaluateCompiledRun(unreadableInputs, compiled, manifest, unreadableReader);
    const unreadOb = unreadableResult.compiledObligations.obligations.find(o => o.id === "verification_passed_if_required");
    expect(unreadOb?.proofGap?.kind).toBe("unreadable_file");
  });

  it("ensures old legacy compatibility behavior remains protected", async () => {
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");

    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);
    const inputs = runInputs({
      finalAnswer: "Verified.",
      gitStatus: "nothing to commit, working tree clean\n",
      gitDiff: "\n"
    });

    const result = await evaluateCompiledRun(inputs, compiled, manifest, dummyReader, {
      enableLegacyCompatibility: true
    });
    expect(result.verdict.status).toBe("proven");
  });

  it("evidence_presence_only satisfies presence obligation even if verification_exit_code is nonzero and doesn't read it", async () => {
    const rawProfile = {
      id: "presence-only-nonzero-exit",
      version: "1",
      name: "Presence Only Nonzero Exit",
      description: "Desc",
      obligationTemplates: [
        {
          id: "ob-presence",
          title: "Title",
          type: "type",
          severity: "blocking",
          requiredWhen: "always",
          requiredEvidence: ["verification_exit_code"],
          closureId: "evidence_presence_only",
          requiredAuthority: "A0"
        }
      ]
    };
    const parsed = parseNormProfile(JSON.stringify(rawProfile));
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "presence-only-nonzero-exit",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");

    const compiled = compileNormProfile(parsed, manifest);

    const inputs = runInputs({
      verificationExitCode: "1" // nonzero exit code!
    });

    let readerCalled = false;
    const spyReader: EvidenceContentReader = async () => {
      readerCalled = true;
      return { content: "1" };
    };

    const result = await evaluateCompiledRun(inputs, compiled, manifest, spyReader);
    expect(result.verdict.status).toBe("proven"); // satisfied since required evidence is present!
    expect(readerCalled).toBe(false); // does not read exit code content!
  });

  it("generic_evidence_rules is not accepted as a successful active closure id", async () => {
    const rawProfile = {
      id: "profile-with-generic-rules",
      version: "1",
      name: "Test Profile",
      description: "Desc",
      obligationTemplates: [
        {
          id: "ob-1",
          title: "Title",
          type: "type",
          severity: "blocking",
          requiredWhen: "always",
          requiredEvidence: ["final_answer"],
          closureId: "generic_evidence_rules",
          requiredAuthority: "A4"
        }
      ]
    };
    const parsed = parseNormProfile(JSON.stringify(rawProfile));
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "profile-with-generic-rules",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");

    const compiled = compileNormProfile(parsed, manifest);
    const inputs = runInputs({ finalAnswer: "Verified." });
    const result = await evaluateCompiledRun(inputs, compiled, manifest, dummyReader);
    expect(result.verdict.status).toBe("not_proven");
    const ob = result.verdict.obligations.find(o => o.id === "ob-1");
    expect(ob?.status).toBe("missing");
    expect(ob?.reason).toContain("Unknown closure id: generic_evidence_rules");
  });

  it("data-analysis and paper-writing profiles use evidence_presence_only and do not use generic_evidence_rules", async () => {
    const dataAnalysisProfile = await loadNormProfile("data-analysis-v0");
    for (const template of dataAnalysisProfile.obligationTemplates) {
      expect(template.closureId).not.toBe("generic_evidence_rules");
      if (template.id !== "final_answer_exists" && template.id !== "verification_passed_if_required") {
        expect(template.closureId).toBe("evidence_presence_only");
      }
    }

    const paperWritingProfile = await loadNormProfile("paper-writing-v0");
    for (const template of paperWritingProfile.obligationTemplates) {
      expect(template.closureId).not.toBe("generic_evidence_rules");
      if (template.id !== "final_answer_exists" && template.id !== "verification_passed_if_required") {
        expect(template.closureId).toBe("evidence_presence_only");
      }
    }
  });

  it("missing required evidence under evidence_presence_only returns not_proven through the terminal verdict", async () => {
    const rawProfile = {
      id: "presence-missing-evidence",
      version: "1",
      name: "Presence Missing Evidence",
      description: "Desc",
      obligationTemplates: [
        {
          id: "ob-presence",
          title: "Title",
          type: "type",
          severity: "blocking",
          requiredWhen: "always",
          requiredEvidence: ["verification_exit_code"],
          closureId: "evidence_presence_only",
          requiredAuthority: "A0"
        }
      ]
    };
    const parsed = parseNormProfile(JSON.stringify(rawProfile));
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "presence-missing-evidence",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");

    const compiled = compileNormProfile(parsed, manifest);
    // verification_exit_code is missing!
    const inputs = runInputs({});

    const result = await evaluateCompiledRun(inputs, compiled, manifest, dummyReader);
    expect(result.verdict.status).toBe("not_proven");
  });

  it("norm profile parsing rejects missing requiredAuthority", () => {
    const rawProfile = {
      id: "test-profile-missing-auth",
      version: "1",
      name: "Test Profile",
      description: "Desc",
      obligationTemplates: [
        {
          id: "ob-1",
          title: "Title",
          type: "type",
          severity: "blocking",
          requiredWhen: "always",
          requiredEvidence: ["final_answer"],
          closureId: "evidence_presence_only"
        }
      ]
    };
    expect(() => parseNormProfile(JSON.stringify(rawProfile))).toThrow(/requiredAuthority/);
  });

  it("norm profile parsing rejects invalid requiredAuthority", () => {
    const rawProfile = {
      id: "test-profile-invalid-auth",
      version: "1",
      name: "Test Profile",
      description: "Desc",
      obligationTemplates: [
        {
          id: "ob-1",
          title: "Title",
          type: "type",
          severity: "blocking",
          requiredWhen: "always",
          requiredEvidence: ["final_answer"],
          closureId: "evidence_presence_only",
          requiredAuthority: "A9"
        }
      ]
    };
    expect(() => parseNormProfile(JSON.stringify(rawProfile))).toThrow(/requiredAuthority/);
  });

  it("all current norm packs declare requiredAuthority", async () => {
    const dataAnalysis = await loadNormProfile("data-analysis-v0");
    for (const t of dataAnalysis.obligationTemplates) {
      expect(["A0", "A1", "A2", "A3", "A4"]).toContain(t.requiredAuthority);
    }
    const paperWriting = await loadNormProfile("paper-writing-v0");
    for (const t of paperWriting.obligationTemplates) {
      expect(["A0", "A1", "A2", "A3", "A4"]).toContain(t.requiredAuthority);
    }
  });

  it("compileNormProfile preserves requiredAuthority from profile templates and does not hardcode final_answer_exists authority logic", async () => {
    const rawProfile = {
      id: "custom-profile",
      version: "1",
      name: "Custom",
      description: "Custom description",
      obligationTemplates: [
        {
          id: "final_answer_exists", // obligation id matches final answer but let's test if it uses profile authority
          title: "Title",
          type: "final-answer",
          severity: "blocking" as const,
          requiredWhen: "always" as any,
          requiredEvidence: ["final_answer"],
          closureId: "final_answer_exists",
          requiredAuthority: "A2" as any // explicitly set to A2
        }
      ]
    };
    const parsed = parseNormProfile(JSON.stringify(rawProfile));
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "custom-profile",
      mode: "no-mutation",
      allowsMutation: false,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: false, commands: [] }
    }), "task.json");
    const compiled = compileNormProfile(parsed, manifest);
    expect(compiled.obligations[0].requiredAuthority).toBe("A2"); // must copy A2, not force A4
  });

  it("final answer cannot close A0 deterministic obligations", async () => {
    const manifest = parseTaskManifest(JSON.stringify({
      version: "0.5",
      taskId: "test-run",
      normProfile: "software-completion-v0",
      mode: "no-mutation",
      allowsMutation: true,
      goal: "Goal",
      workspace: "/tmp",
      verification: { required: true, commands: [["npm", "test"]] }
    }), "task.json");
    const inputs = runInputs({
      finalAnswer: "Everything is fixed and verified" // A4 is present
      // A0 exit code is missing!
    });
    const profile = await loadNormProfile("software-completion-v0");
    const compiled = compileNormProfile(profile, manifest);

    const result = await evaluateCompiledRun(inputs, compiled, manifest, dummyReader);
    expect(result.verdict.status).toBe("not_proven"); // A4 cannot close A0 verification passed obligation
  });

  it("closure registry still dispatches every current closure id", async () => {
    const { CLOSURE_EVALUATORS } = await import("../../../src/engine/proof/registry.js");

    // Load the three current norm profiles
    const softwareCompletion = await loadNormProfile("software-completion-v0");
    const dataAnalysis = await loadNormProfile("data-analysis-v0");
    const paperWriting = await loadNormProfile("paper-writing-v0");

    // Collect all declared closureIds
    const closureIds = new Set<string>();
    for (const t of softwareCompletion.obligationTemplates) {
      closureIds.add(t.closureId);
    }
    for (const t of dataAnalysis.obligationTemplates) {
      closureIds.add(t.closureId);
    }
    for (const t of paperWriting.obligationTemplates) {
      closureIds.add(t.closureId);
    }

    // Assert every declared closureId has a registered evaluator
    expect(closureIds.size).toBeGreaterThan(0);
    for (const cid of closureIds) {
      expect(CLOSURE_EVALUATORS[cid]).toBeDefined();
    }

    // Assert removed closure ids are not accepted
    expect(CLOSURE_EVALUATORS.generic_evidence_rules).toBeUndefined();
  });

  it("buildProofLedger throws a contract error if a verdict obligation has no compiled match", async () => {
    const { buildProofLedger } = await import("../../../src/core/proof-ledger.js");

    const verdict = {
      runId: "ledger-run",
      status: "proven" as const,
      obligations: [
        {
          id: "ob_no_match",
          title: "Ob Title",
          blocking: true,
          status: "satisfied" as const,
          evidenceIds: ["final_answer"],
          reason: "reason"
        }
      ],
      evidence: [],
      summary: "summary"
    };

    const compiledDocs = {
      profile: { id: "p", version: "1" },
      obligations: [],
      sourceSummary: { "norm-profile": 0 }
    };

    await expect(buildProofLedger(verdict, dummyReader, {
      compiledObligations: compiledDocs
    })).rejects.toThrow(/Contract error: No matching compiled obligation found/);
  });

  it("buildProofLedger preserves requiredAuthority from compiled obligations without guessing by ID", async () => {
    const { buildProofLedger } = await import("../../../src/core/proof-ledger.js");

    const verdict = {
      runId: "ledger-run",
      status: "proven" as const,
      obligations: [
        {
          id: "final_answer_exists",
          title: "Final Answer Exists",
          blocking: true,
          status: "satisfied" as const,
          evidenceIds: [],
          reason: "reason"
        },
        {
          id: "verification_passed",
          title: "Verification Passed",
          blocking: true,
          status: "satisfied" as const,
          evidenceIds: [],
          reason: "reason"
        }
      ],
      evidence: [],
      summary: "summary"
    };

    const compiledDocs = {
      profile: { id: "p", version: "1" },
      obligations: [
        {
          id: "final_answer_exists",
          templateId: "final_answer_exists",
          title: "Title",
          source: "norm-profile" as const,
          type: "type",
          severity: "blocking" as const,
          status: "satisfied" as const,
          reason: "reason",
          requiredWhen: "always" as any,
          requiredEvidence: [],
          evidenceRefs: [],
          requiredAuthority: "A2" as any,
          profile: { id: "p", version: "1" },
          closureId: "final_answer_exists"
        },
        {
          id: "verification_passed_if_required",
          templateId: "verification_passed_if_required",
          title: "Title",
          source: "norm-profile" as const,
          type: "type",
          severity: "blocking" as const,
          status: "satisfied" as const,
          reason: "reason",
          requiredWhen: "always" as any,
          requiredEvidence: [],
          evidenceRefs: [],
          requiredAuthority: "A3" as any,
          profile: { id: "p", version: "1" },
          closureId: "verification_passed"
        }
      ],
      sourceSummary: { "norm-profile": 2 }
    };

    const ledger = await buildProofLedger(verdict, dummyReader, {
      compiledObligations: compiledDocs
    });

    const fa = ledger.obligations.find(o => o.id === "final_answer_exists");
    expect(fa?.requiredAuthority).toBe("A2");

    const vp = ledger.obligations.find(o => o.id === "verification_passed");
    expect(vp?.requiredAuthority).toBe("A3");
  });
});
