import { existsSync } from "node:fs";
import { readFile, rm, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import { startInternalAttach } from "../../../src/adapters/cli-supervisor/internal-attach/session-start.js";
import { renderCompletionClaimIntakeResult } from "../../../src/adapters/cli-supervisor/control-output.js";
import { reconcileRepairResult } from "../../../src/runtime/agent-reconciliation/index.js";
import { advanceRepairControlAt } from "../../../src/runtime/repair-control/advancement/advance.js";
import { initializeRepairControlLoop } from "../../../src/runtime/repair-control/store.js";
import { createBoundRepairControlFixture } from "../../runtime/repair-control/fixture.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function waitFor(check: () => boolean | Promise<boolean>, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!(await check())) {
    if (Date.now() >= deadline) throw new Error("timed out waiting for supervisor output");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

function collect(stream: PassThrough) {
  let value = "";
  stream.on("data", (chunk) => {
    value += chunk.toString();
  });
  return () => value;
}

async function candidateFixture(runId: string) {
  const fixture = await createBoundRepairControlFixture(runId);
  roots.push(fixture.workspace);
  const reconciliation = await reconcileRepairResult({
    runRoot: fixture.runRoot,
    workspaceRoot: fixture.workspace,
    runId,
    resultRecordId: fixture.result.meta.resultRecordId,
    taskManifestHash: "a".repeat(64),
    allowlist: {
      commands: ["check_a", "check_b"].map((commandId) => ({
        commandId,
        argv: ["node", "-e", "process.exit(0)"]
      }))
    },
    requiredEvidenceIds: ["check_a", "check_b"]
  });
  if (reconciliation.status !== "ok") {
    throw new Error("message" in reconciliation ? reconciliation.message : reconciliation.status);
  }
  const initialized = await initializeRepairControlLoop({
    runRoot: fixture.runRoot,
    runId,
    initialGateId: fixture.decision.gateId,
    policy: {
      maximumRounds: 3,
      maximumElapsedMs: 604_800_000,
      maximumVerificationDurationMs: 30_000,
      maximumRepeatedGateDecisions: 3,
      maximumConsecutiveNoProgressRounds: 3,
      maximumStorageBytes: 1_000_000,
      approvalBoundary: "never"
    },
    createdAt: "2026-07-16T00:00:00.000Z"
  });
  if (initialized.status !== "ok") throw new Error(initialized.message);
  for (let index = 1; index <= 5; index += 1) {
    const advanced = await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId },
      `2026-07-16T00:00:0${index}.000Z`
    );
    if (advanced.status !== "committed") throw new Error(advanced.message);
  }
  const manifestPath = join(fixture.workspace, "config", "task.json");
  await import("node:fs/promises").then(({ mkdir }) => mkdir(dirname(manifestPath), { recursive: true }));
  await writeFile(manifestPath, `${JSON.stringify({
    version: "0.5",
    taskId: runId,
    mode: "software-dev",
    goal: "Accept one canonical completion claim.",
    workspace: "..",
    allowsMutation: true,
    verification: { required: true, commands: [[process.execPath, "-e", "process.exit(0)"]] },
    constraints: { allowedPaths: ["**"], forbiddenPaths: [] }
  }, null, 2)}\n`);
  return { ...fixture, manifestPath };
}

describe("supervisor completion claim intake", () => {
  it("renders bounded safe messages without lower-level detail", () => {
    const unsafe = [
      { reason: "completion_claim_conflict", message: "/tmp/private/completion-claim.json" },
      { reason: "completion_claim_store_invalid", message: "contained record failed\nrestoration exception" },
      { reason: "completion_claim_record_mismatch", message: `Gate observation failed ${"x".repeat(1_000)}` },
      { reason: "completion_claim_binding_invalid", message: `hash=${"a".repeat(64)} summary=private sessionToken=secret` }
    ];

    for (const [index, entry] of unsafe.entries()) {
      const output = renderCompletionClaimIntakeResult({
        operation: "completion_claim_intake",
        status: index % 2 === 0 ? "blocked" : "failed",
        reason: entry.reason,
        message: entry.message,
        mutationPerformed: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      });
      const renderedMessage = output.split("\n").find((line) => line.startsWith("message="));

      expect(output).toContain(`reason=${entry.reason}`);
      expect(renderedMessage).toBe("message=completion claim intake failed; inspect reason");
      expect(renderedMessage!.length).toBeLessThanOrEqual(160);
      expect(output).not.toContain(entry.message);
      expect(output).not.toMatch(/\/tmp|\.json|[a-f0-9]{64}|private|secret|exception/i);
      expect(output).toContain("mutationPerformed=false");
      expect(output).toContain("proofEvidence=false");
      expect(output).toContain("proofTruth=false");
      expect(output).toContain("finalizationAllowed=false");
    }
  });

  it("does not render hash-derived record identity for stored or reused outcomes", () => {
    for (const status of ["stored", "reused"] as const) {
      const output = renderCompletionClaimIntakeResult({
        operation: "completion_claim_intake",
        status,
        reason: `completion_claim_${status}`,
        message: "canonical completion claim stored",
        recordId: `completion_claim_${"b".repeat(64)}`,
        claimId: "claim_safe",
        committedSequence: 4,
        gateId: "gate_safe",
        checkpointId: "checkpoint_safe",
        mutationPerformed: status === "stored",
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      });

      expect(output).not.toContain("recordId=");
      expect(output).not.toContain("b".repeat(64));
      expect(output).not.toMatch(/summary|source.*path|session.*token|raw.*content/i);
      expect(output).toContain(`mutationPerformed=${status === "stored"}`);
      expect(output).toContain("proofEvidence=false");
      expect(output).toContain("proofTruth=false");
      expect(output).toContain("finalizationAllowed=false");
    }
  });

  it("rejects malformed forms before storage and stores then reuses one bounded non-proof claim", async () => {
    const data = await candidateFixture("run_supervisor_completion_claim");
    const childInputPath = join(data.runRoot, "child-input.txt");
    const childScript = [
      "const fs=require('node:fs');",
      "const path=process.argv[1];",
      "process.stdin.on('data',chunk=>fs.appendFileSync(path,chunk));",
      "process.stdin.resume();"
    ].join("");
    const output = new PassThrough();
    const text = collect(output);
    const started = await startInternalAttach({
      manifestPath: data.manifestPath,
      agentCommand: [process.execPath, "-e", childScript, childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np intake completion");
    await waitFor(() => text().includes("error: unknown /np command"));
    expect(existsSync(join(data.runRoot, "completion-claim"))).toBe(false);

    const claimPath = join(data.workspace, "completion-claim.json");
    const claim = {
      type: "normproof.completion_claim",
      version: AGENT_PROTOCOL_VERSION,
      runId: data.runId,
      claimId: "claim_supervisor",
      summary: "work completed",
      isProof: false,
      proofEvidence: false
    };
    await writeFile(claimPath, `${JSON.stringify(claim)}\n`);
    await started.attached.writeUserLine("/np intake completion completion-claim.json");
    await waitFor(() => text().includes("operation=completion_claim_intake") && text().includes("status=stored"));
    const storedOutput = text().slice(text().lastIndexOf("operation=completion_claim_intake"));
    expect(storedOutput).toContain("mutationPerformed=true");
    expect(storedOutput).toContain("proofEvidence=false");
    expect(storedOutput).toContain("proofTruth=false");
    expect(storedOutput).toContain("finalizationAllowed=false");
    expect(storedOutput).not.toContain("work completed");
    expect(storedOutput).not.toContain("completion-claim.json");
    expect(storedOutput).not.toContain("sourceFileHash");
    expect(storedOutput).not.toContain("canonicalClaimHash");
    expect(storedOutput).not.toContain("candidateIdentity");

    await writeFile(claimPath, `${JSON.stringify(claim, null, 2)}\n`);
    await started.attached.writeUserLine("/np intake completion completion-claim.json");
    await waitFor(() => text().includes("status=reused"));
    expect(text().slice(text().lastIndexOf("operation=completion_claim_intake"))).toContain("mutationPerformed=false");

    await started.attached.writeUserLine("/np status");
    await waitFor(() => text().includes("currentCompletionClaimRecordId=completion_claim_"));
    const session = started.attached.getSession();
    expect(session.currentCompletionClaimId).toBe("claim_supervisor");
    expect(session.currentCompletionClaimCommittedSequence).toBe(5);
    expect(session.proofArtifactsWritten).toBe(false);
    expect(existsSync(childInputPath) ? await readFile(childInputPath, "utf8") : "").toBe("");
    expect(existsSync(join(data.runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(data.runRoot, "ledger.json"))).toBe(false);

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();

    const restoredOutput = new PassThrough();
    const restoredText = collect(restoredOutput);
    const restored = await startInternalAttach({
      manifestPath: data.manifestPath,
      agentCommand: [process.execPath, "-e", childScript, childInputPath],
      io: { input: new PassThrough(), output: restoredOutput }
    });
    expect(restored.status).toBe("ok");
    if (restored.status !== "ok") return;
    await restored.attached.writeUserLine("/np status");
    await waitFor(() => restoredText().includes("currentCompletionClaimId=claim_supervisor"));
    expect(restored.attached.getSession()).toMatchObject({
      durableStateRestored: true,
      currentCompletionClaimRecordId: session.currentCompletionClaimRecordId,
      currentCompletionClaimId: "claim_supervisor",
      currentCompletionClaimCommittedSequence: 5,
      proofArtifactsWritten: false
    });

    await unlink(join(
      data.runRoot,
      "completion-claim",
      `${session.currentCompletionClaimRecordId}.meta.json`
    ));
    await restored.attached.writeUserLine("/np status");
    await waitFor(() => restoredText().includes("mutationsBlocked=true"));
    expect(restored.attached.getSession()).toMatchObject({
      durableStateValid: false,
      mutationsBlocked: true,
      proofArtifactsWritten: false
    });

    await restored.attached.writeUserLine("/np exit");
    await restored.attached.wait();
  }, 45_000);
});
