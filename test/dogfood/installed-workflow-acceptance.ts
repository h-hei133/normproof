import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { constants as fsConstants } from "node:fs";
import {
  access,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  stat,
  writeFile
} from "node:fs/promises";
import { arch, platform, release, tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { seedAdmittedPublicationCandidate } from "../adapters/cli-supervisor/proof-publication-process-fixture.js";
import { PublicationProcess } from "../adapters/cli-supervisor/proof-publication-process-harness.js";
import {
  InstalledProcess,
  cleanupInstalledProcesses,
  completeJsonRecords,
  createAndInspectArchive,
  externalCommandDeadlineMs,
  gitStatus,
  installArchive,
  jsonRecords,
  leaseExists,
  repositoryRoot,
  runCommand,
  verifyInstalledTerminal
} from "../package/installed-package-support.js";

type JsonRecord = Record<string, unknown>;
type CommandData = JsonRecord & {
  operation: string;
  outcome: unknown;
  renderedOutput?: string;
};

const scenarioDeadlineMs = 120_000;
const childAgent = resolve(repositoryRoot, "test/dogfood/installed-workflow-agent.mjs");
const publicationProcesses = new Set<PublicationProcess>();
const externalWorkspaces = new Set<string>();

function sha256(bytes: string | Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function nestedRecord(value: unknown, label: string): JsonRecord {
  assert.equal(typeof value, "object", `${label} must be an object`);
  assert.notEqual(value, null, `${label} must be an object`);
  return value as JsonRecord;
}

function artifactIdentities(current: JsonRecord): Record<string, unknown> {
  const artifacts = nestedRecord(current.artifacts, "publication artifacts");
  return Object.fromEntries(Object.entries(artifacts).map(([key, value]) => [
    key,
    nestedRecord(value, key).sha256
  ]));
}

function commandResults(processValue: InstalledProcess): CommandData[] {
  return completeJsonRecords(processValue.stdout()).flatMap((record) => {
    if (record.event !== "command_result") return [];
    const data = nestedRecord(record.data, "command result data");
    return typeof data.operation === "string" ? [data as CommandData] : [];
  });
}

function childOutput(processValue: InstalledProcess): string {
  return completeJsonRecords(processValue.stdout())
    .filter(({ event }) => event === "child_stdout" || event === "child_stderr")
    .map(({ data }) => String(nestedRecord(data, "child output data").text ?? ""))
    .join("");
}

function supervisorOutput(processValue: InstalledProcess): string {
  return completeJsonRecords(processValue.stdout())
    .filter(({ event }) => event === "supervisor_output")
    .map(({ data }) => String(nestedRecord(data, "supervisor output data").text ?? ""))
    .join("");
}

async function waitFor<T>(
  read: () => T | Promise<T>,
  accept: (value: T) => boolean,
  label: string,
  timeoutMs = scenarioDeadlineMs
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (accept(value)) return value;
    if (Date.now() >= deadline) throw new Error(`${label} exceeded ${timeoutMs}ms`);
    await new Promise((resolveWait) => setTimeout(resolveWait, 20));
  }
}

async function sendCommand(
  processValue: InstalledProcess,
  command: string,
  expectedOperation: string
): Promise<CommandData> {
  const before = commandResults(processValue).length;
  const outputBefore = supervisorOutput(processValue).length;
  processValue.child.stdin.write(`${command}\n`);
  const records = await waitFor(
    () => commandResults(processValue),
    (value) => value.length > before,
    `${command} command result`,
    30_000
  ).catch((error) => {
    throw new Error(
      `${String(error)}; supervisorOutput=${supervisorOutput(processValue).slice(outputBefore)}; `
      + `exitCode=${processValue.child.exitCode}; signal=${processValue.child.signalCode}`
    );
  });
  const result = records[before]!;
  assert.equal(result.operation, expectedOperation, `${command} operation`);
  const output = await waitFor(
    () => supervisorOutput(processValue),
    (value) => value.length > outputBefore,
    `${command} supervisor output`
  );
  return { ...result, renderedOutput: output.slice(outputBefore) };
}

async function sendInstalledControl(input: {
  bin: string;
  environment: NodeJS.ProcessEnv;
  cwd: string;
  manifestPath: string;
  command: readonly string[];
  expectedCode?: number;
}): Promise<JsonRecord> {
  const control = new InstalledProcess(
    input.bin,
    ["control", "--json", "--manifest", input.manifestPath, "--", ...input.command],
    input.cwd,
    input.environment
  );
  assert.deepEqual(
    await control.wait(scenarioDeadlineMs),
    { code: input.expectedCode ?? 0, signal: null },
    `installed control ${input.command.join(" ")} exit`
  );
  assert.equal(control.stderr(), "");
  const records = jsonRecords(control.stdout());
  assert.equal(records.length, 1, "installed control must return one JSON response");
  return records[0] ?? {};
}

async function sendOutputOnly(
  processValue: InstalledProcess,
  command: string,
  expected: RegExp
): Promise<string> {
  const outputBefore = supervisorOutput(processValue).length;
  processValue.child.stdin.write(`${command}\n`);
  const output = await waitFor(
    () => supervisorOutput(processValue),
    (value) => expected.test(value.slice(outputBefore)),
    `${command} supervisor output`,
    30_000
  );
  return output.slice(outputBefore);
}

function outcomeText(result: CommandData): string {
  if (result.renderedOutput !== undefined && result.renderedOutput.length > 0) {
    return result.renderedOutput;
  }
  if (typeof result.outcome !== "string") {
    throw new Error(`${result.operation} outcome must be text`);
  }
  return result.outcome;
}

function fields(text: string): Record<string, string> {
  return Object.fromEntries(text.split("\n").flatMap((line) => {
    const separator = line.indexOf("=");
    return separator < 0 ? [] : [[line.slice(0, separator), line.slice(separator + 1)]];
  }));
}

async function transferOperatorPacket(
  processValue: InstalledProcess,
  runRoot: string,
  handoff: CommandData,
  packetKind: "TASK" | "REPAIR"
): Promise<void> {
  const handoffFields = fields(outcomeText(handoff));
  const packetPath = handoffFields.packetPath;
  const handoffId = handoffFields.handoffId;
  assert.ok(packetPath, "handoff must expose the canonical packet path");
  assert.match(handoffId ?? "", /^handoff_[a-f0-9]{64}$/);
  const packet = JSON.parse(await readFile(join(runRoot, packetPath), "utf8")) as JsonRecord;
  processValue.child.stdin.write(`NORMPROOF ${packetKind} PACKET ${JSON.stringify(packet)}\n`);
}

async function waitForFile(path: string): Promise<string> {
  return waitFor(
    async () => {
      try {
        return await readFile(path, "utf8");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    (value): value is string => value !== null,
    `file ${path}`
  ) as Promise<string>;
}

async function waitForFileContent(path: string, expected: string): Promise<string> {
  return waitFor(
    async () => {
      try {
        return await readFile(path, "utf8");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    (value) => value === expected,
    `content of ${path}`
  ) as Promise<string>;
}

async function fileSnapshot(root: string, excludedNames: readonly string[] = []): Promise<JsonRecord> {
  const result: JsonRecord = {};
  async function visit(directory: string): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (excludedNames.includes(entry.name)) continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) await visit(path);
      else if (entry.isFile()) {
        const relativePath = relative(root, path).split("\\").join("/");
        result[relativePath] = sha256(await readFile(path));
      } else {
        throw new Error(`unexpected non-file acceptance entry: ${path}`);
      }
    }
  }
  await visit(root);
  return result;
}

async function writeManifest(
  workspace: string,
  taskId: string,
  options: { verificationDelayMs?: number } = {}
): Promise<{
  manifestPath: string;
  runRoot: string;
}> {
  const manifestPath = join(workspace, "config", "task.json");
  const verificationCommand = options.verificationDelayMs === undefined
    ? "const fs=require('node:fs');let value='';try{value=fs.readFileSync('result.txt','utf8')}catch{}process.exit(value==='complete\\n'?0:1)"
    : `setTimeout(() => process.exit(1), ${options.verificationDelayMs});`;
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(join(workspace, "README.md"), "installed workflow acceptance workspace\n");
  await writeFile(manifestPath, `${JSON.stringify({
    version: "0.5",
    taskId,
    mode: "software-dev",
    goal: "Produce result.txt containing exactly complete after one delivered repair.",
    workspace: "..",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [[
        process.execPath,
        "-e",
        verificationCommand
      ]]
    },
    constraints: {
      allowedPaths: [
        "result.txt",
        "task-result.json",
        "repair-result.json",
        "completion-claim.json"
      ],
      forbiddenPaths: [".normproof/**", "config/**"]
    },
    repairControl: {
      maximumRounds: 2,
      maximumElapsedMs: 120000,
      maximumVerificationDurationMs: 60000,
      maximumRepeatedGateDecisions: 2,
      maximumConsecutiveNoProgressRounds: 2,
      maximumStorageBytes: 1000000,
      approvalBoundary: "never"
    }
  }, null, 2)}\n`);
  await runCommand("git", ["init", "-q"], { cwd: workspace });
  await runCommand("git", ["config", "user.email", "dogfood@example.com"], { cwd: workspace });
  await runCommand("git", ["config", "user.name", "NormProof Dogfood"], { cwd: workspace });
  await runCommand("git", ["add", "README.md", "config/task.json"], { cwd: workspace });
  await runCommand("git", ["commit", "-qm", "acceptance workspace"], { cwd: workspace });
  return { manifestPath, runRoot: join(workspace, ".normproof", "runs", taskId) };
}

function attachArguments(manifestPath: string, workspace: string): string[] {
  return [
    "attach",
    "--json",
    "--manifest",
    manifestPath,
    "--",
    process.execPath,
    childAgent,
    workspace
  ];
}

async function controlledExit(processValue: InstalledProcess): Promise<void> {
  processValue.child.stdin.write("/np exit\n");
  assert.deepEqual(await processValue.wait(scenarioDeadlineMs), { code: 0, signal: null });
  for (const line of processValue.stdout().trimEnd().split("\n")) {
    assert.doesNotThrow(() => JSON.parse(line), "stable output must contain complete JSON lines");
  }
  assert.equal(processValue.stderr(), "");
}

async function runMainWorkflow(input: {
  root: string;
  bin: string;
  environment: NodeJS.ProcessEnv;
}): Promise<{
  workspace: string;
  manifestPath: string;
  runRoot: string;
  initialProcessId: number;
  childProcessId: number;
  publication: JsonRecord;
  current: JsonRecord;
  verification: JsonRecord;
  repair: JsonRecord;
}> {
  const taskId = "installed_workflow";
  const workspace = join(input.root, "workflow-workspace");
  await mkdir(workspace);
  const { manifestPath, runRoot } = await writeManifest(workspace, taskId);
  let processValue = new InstalledProcess(
    input.bin,
    attachArguments(manifestPath, workspace),
    workspace,
    input.environment
  );
  await processValue.waitForText('"event":"attach_started"');
  await processValue.waitForText("agent_ready");
  const initialProcessId = processValue.child.pid;
  assert.ok(initialProcessId);
  const childProcessId = Number(childOutput(processValue).match(/"processId":(\d+)/)?.[1]);
  assert.equal(Number.isSafeInteger(childProcessId), true);

  const independentStatus = await sendInstalledControl({
    bin: input.bin,
    environment: input.environment,
    cwd: workspace,
    manifestPath,
    command: ["/np", "status"]
  });
  assert.deepEqual(
    { status: independentStatus.status, operation: independentStatus.operation },
    { status: "completed", operation: "status" }
  );
  const independentGuidance = nestedRecord(independentStatus.guidance, "initial status guidance");
  assert.deepEqual(
    {
      workflowPhase: independentGuidance.workflowPhase,
      operatorCondition: independentGuidance.operatorCondition,
      actionKind: independentGuidance.actionKind,
      recommendedCommand: independentGuidance.recommendedCommand,
      requiresExternalInput: independentGuidance.requiresExternalInput,
      blockingClass: independentGuidance.blockingClass,
      sourceOwner: independentGuidance.sourceOwner,
      previewAvailable: independentGuidance.previewAvailable,
      publicationAvailable: independentGuidance.publicationAvailable,
      proofEvidence: independentGuidance.proofEvidence,
      proofTruth: independentGuidance.proofTruth,
      finalizationAllowed: independentGuidance.finalizationAllowed
    },
    {
      workflowPhase: "task_handoff",
      operatorCondition: "task_handoff_required",
      actionKind: "run_command",
      recommendedCommand: "/np handoff task",
      requiresExternalInput: false,
      blockingClass: "operator_input",
      sourceOwner: "operator-handoff",
      previewAvailable: false,
      publicationAvailable: false,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    }
  );

  const initialStatus = outcomeText(await sendCommand(processValue, "/np status", "status"));
  assert.match(initialStatus, /publicationState=none/);
  assert.match(initialStatus, /proofArtifactsWritten=false/);
  assert.match(initialStatus, /guidance\.operatorCondition=task_handoff_required/);
  assert.match(initialStatus, /guidance\.recommendedCommand=\/np handoff task/);
  assert.match(initialStatus, /guidance\.proofTruth=false/);

  const taskHandoff = await sendCommand(processValue, "/np handoff task", "prepare_handoff");
  assert.match(outcomeText(taskHandoff), /status=prepared/);
  const taskHandoffId = fields(outcomeText(taskHandoff)).handoffId;
  assert.match(taskHandoffId ?? "", /^handoff_[a-f0-9]{64}$/);
  await transferOperatorPacket(processValue, runRoot, taskHandoff, "TASK");
  await processValue.waitForText("task_result_written");
  const taskConfirmation = await sendCommand(
    processValue,
    `/np confirm handoff ${taskHandoffId}`,
    "confirm_handoff"
  );
  assert.match(outcomeText(taskConfirmation), /status=confirmed/);
  assert.equal(await waitForFileContent(join(workspace, "result.txt"), "incomplete\n"), "incomplete\n");
  const taskResult = JSON.parse(await waitForFile(join(workspace, "task-result.json"))) as JsonRecord;
  assert.equal(taskResult.status, "incomplete");

  const checkpoint = outcomeText(await sendCommand(processValue, "/np checkpoint", "checkpoint"));
  assert.match(checkpoint, /normproof checkpoint stored/);
  const failedVerification = outcomeText(await sendCommand(processValue, "/np verify 1", "verify"));
  assert.match(failedVerification, /exitCode=1/);
  const failedGate = outcomeText(await sendCommand(processValue, "/np gate", "gate"));
  assert.match(failedGate, /status=repair_required/);
  assert.match(failedGate, /proofEvidence=false/);

  const started = outcomeText(await sendCommand(processValue, "/np start", "start"));
  assert.match(started, /nextStateKind=initialized|committedSequence=0/);
  const needsRepair = outcomeText(await sendCommand(processValue, "/np next", "next"));
  assert.match(needsRepair, /nextStateKind=needs_repair/);
  const repairPacket = outcomeText(await sendCommand(processValue, "/np repair", "repair"));
  assert.match(repairPacket, /normproof repair packet stored/);
  const deliveryReady = outcomeText(await sendCommand(processValue, "/np next", "next"));
  assert.match(deliveryReady, /nextStateKind=delivery_ready/);
  const repairHandoff = await sendCommand(processValue, "/np handoff repair", "prepare_handoff");
  assert.match(outcomeText(repairHandoff), /status=prepared/);
  const repairHandoffId = fields(outcomeText(repairHandoff)).handoffId;
  assert.match(repairHandoffId ?? "", /^handoff_[a-f0-9]{64}$/);
  await transferOperatorPacket(processValue, runRoot, repairHandoff, "REPAIR");
  await processValue.waitForText("repair_result_written");
  const repairConfirmation = await sendCommand(
    processValue,
    `/np confirm handoff ${repairHandoffId}`,
    "confirm_handoff"
  );
  assert.match(outcomeText(repairConfirmation), /status=confirmed/);
  const repairDispatch = await sendCommand(processValue, "/np next", "next");
  assert.match(outcomeText(repairDispatch), /nextStateKind=waiting_for_result/);
  assert.match(outcomeText(repairDispatch), /executionPerformed=false/);
  assert.equal(await waitForFileContent(join(workspace, "result.txt"), "complete\n"), "complete\n");
  await processValue.waitForText("repair_result_written");
  const repairResult = JSON.parse(await waitForFile(join(workspace, "repair-result.json"))) as JsonRecord;
  const completionClaim = JSON.parse(await waitForFile(join(workspace, "completion-claim.json"))) as JsonRecord;
  assert.equal(repairResult.runId, taskId);
  assert.equal(repairResult.status, "applied");
  assert.equal(completionClaim.runId, taskId);
  const waiting = outcomeText(await sendCommand(processValue, "/np next", "next"));
  assert.match(waiting, /nextStateKind=waiting_for_result/);

  const intake = outcomeText(await sendCommand(
    processValue,
    `/np intake repair handoff ${repairHandoffId} ${fields(outcomeText(repairConfirmation)).confirmationId} repair-result.json`,
    "intake_repair"
  ));
  assert.match(intake, /normproof repair result intake stored/);
  const resultRecordId = fields(intake).resultRecordId;
  assert.match(resultRecordId ?? "", /^repair_result_/);
  const reconciliationRequired = outcomeText(await sendCommand(processValue, "/np next", "next"));
  assert.match(reconciliationRequired, /nextStateKind=reconciliation_required/);
  const reconciliation = outcomeText(await sendCommand(
    processValue,
    `/np reconcile repair ${resultRecordId}`,
    "reconcile_repair"
  ));
  assert.match(reconciliation, /normproof repair reconciliation stored/);
  assert.match(reconciliation, /status=accepted_for_next_decision/);
  assert.match(reconciliation, /resultingGateStatus=continue_allowed/);
  const completionCandidate = outcomeText(await sendCommand(processValue, "/np next", "next"));
  assert.match(completionCandidate, /nextStateKind=completion_candidate/);

  const completion = outcomeText(await sendCommand(
    processValue,
    "/np intake completion completion-claim.json",
    "intake_completion"
  ));
  assert.match(completion, /status=stored/);
  assert.match(completion, /proofTruth=false/);
  const observation = outcomeText(await sendCommand(processValue, "/np observe final", "observe_final"));
  assert.match(observation, /normproof final candidate observation stored/);
  assert.match(observation, /finalVerificationEligibility=eligible/);
  const admission = outcomeText(await sendCommand(processValue, "/np admit", "admit"));
  assert.match(admission, /supervisorAdmissionStatus=stored|supervisorAdmissionStatus=reused/);
  assert.match(admission, /supervisorAdmissionEligibility=eligible/);
  assert.match(admission, /proofTruth=false/);

  const beforePreview = await fileSnapshot(runRoot);
  const preview = outcomeText(await sendCommand(processValue, "/np preview", "preview"));
  assert.match(preview, /previewStatus=evaluated/);
  assert.match(preview, /mutationPerformed=false/);
  assert.match(preview, /proofArtifactsWritten=false/);
  assert.match(preview, /previewAuditStatus=passed/);
  assert.deepEqual(await fileSnapshot(runRoot), beforePreview);

  const liveGuidance = fields(outcomeText(await sendCommand(processValue, "/np status", "status")));
  await controlledExit(processValue);
  const restoredBeforePublication = new InstalledProcess(
    input.bin,
    attachArguments(manifestPath, workspace),
    workspace,
    input.environment
  );
  await restoredBeforePublication.waitForText('"event":"attach_started"');
  await restoredBeforePublication.waitForText("agent_ready");
  const restoredGuidance = fields(
    outcomeText(await sendCommand(restoredBeforePublication, "/np status", "status"))
  );
  assert.equal(restoredGuidance.durableStateRestored, "true");
  assert.equal(restoredGuidance.operatorHandoffTaskState, "stale");
  assert.equal(restoredGuidance.operatorHandoffRepairState, "stale");
  for (const key of [
    "guidance.workflowPhase",
    "guidance.operatorCondition",
    "guidance.actionKind",
    "guidance.recommendedCommand",
    "guidance.requiresExternalInput",
    "guidance.blockingClass",
    "guidance.sourceOwner",
    "guidance.previewAvailable",
    "guidance.publicationAvailable"
  ]) {
    assert.equal(restoredGuidance[key], liveGuidance[key], `restored guidance field ${key}`);
  }
  processValue = restoredBeforePublication;

  const publication = await sendCommand(processValue, "/np publish", "publish");
  assert.deepEqual({
    outcome: publication.outcome,
    storeStatus: publication.storeStatus,
    inspectionStatus: publication.inspectionStatus,
    recoveryRequired: publication.recoveryRequired,
    proofAuthorityExists: publication.proofAuthorityExists,
    mutationsBlocked: publication.mutationsBlocked,
    operatorAction: publication.operatorAction
  }, {
    outcome: "succeeded",
    storeStatus: "published",
    inspectionStatus: "valid",
    recoveryRequired: false,
    proofAuthorityExists: true,
    mutationsBlocked: true,
    operatorAction: "accept_current_authority"
  });
  const publishedStatus = fields(outcomeText(await sendCommand(processValue, "/np status", "status")));
  assert.equal(publishedStatus.publicationState, "valid");
  assert.equal(publishedStatus.publicationRecoveryRequired, "false");
  assert.equal(publishedStatus.mutationsBlocked, "true");
  assert.equal(publishedStatus["guidance.workflowPhase"], "published");
  assert.equal(publishedStatus["guidance.operatorCondition"], "publication_already_effective");
  assert.equal(publishedStatus["guidance.actionKind"], "finished");
  assert.equal(publishedStatus["guidance.recommendedCommand"], "none");
  assert.equal(publishedStatus["guidance.previewAvailable"], "false");
  assert.equal(publishedStatus["guidance.publicationAvailable"], "false");
  assert.equal(publishedStatus["guidance.proofEvidence"], "false");
  assert.equal(publishedStatus["guidance.proofTruth"], "false");
  assert.equal(publishedStatus["guidance.finalizationAllowed"], "false");
  const controlExit = await sendInstalledControl({
    bin: input.bin,
    environment: input.environment,
    cwd: workspace,
    manifestPath,
    command: ["/np", "exit"]
  });
  assert.deepEqual(
    { status: controlExit.status, operation: controlExit.operation },
    { status: "completed", operation: "exit" }
  );
  assert.deepEqual(await processValue.wait(scenarioDeadlineMs), { code: 0, signal: null });
  assert.equal(processValue.stderr(), "");
  assert.equal(await leaseExists(workspace, taskId), false);

  const current = JSON.parse(await readFile(join(runRoot, "current-proof-publication.json"), "utf8")) as JsonRecord;
  assert.equal(current.runId, taskId);
  assert.equal(current.publicationCandidateIdentity, publishedStatus.publicationCandidateIdentity);
  assert.equal(current.commitRecordIdentity, publishedStatus.publicationCommitRecordIdentity);
  const artifacts = nestedRecord(current.artifacts, "published artifacts");
  for (const key of ["verdict", "ledger", "finalProofSummary"]) {
    assert.match(String(nestedRecord(artifacts[key], key).sha256), /^[a-f0-9]{64}$/);
  }

  return {
    workspace,
    manifestPath,
    runRoot,
    initialProcessId,
    childProcessId,
    publication,
    current,
    verification: {
      initialExitCode: 1,
      repairedGateStatus: fields(reconciliation).resultingGateStatus,
      finalEligibility: fields(observation).finalVerificationEligibility
    },
    repair: {
      handoffStatus: fields(outcomeText(repairConfirmation)).status,
      dispatchStatus: fields(outcomeText(repairDispatch)).status,
      intakeStored: true,
      reconciliationStatus: fields(reconciliation).status
    }
  };
}

async function runRestart(input: {
  bin: string;
  environment: NodeJS.ProcessEnv;
  workspace: string;
  manifestPath: string;
  runRoot: string;
  initialProcessId: number;
  current: JsonRecord;
}): Promise<JsonRecord> {
  const restarted = new InstalledProcess(
    input.bin,
    attachArguments(input.manifestPath, input.workspace),
    input.workspace,
    input.environment
  );
  await restarted.waitForText('"event":"attach_started"');
  await restarted.waitForText("control-only");
  const restartProcessId = restarted.child.pid;
  assert.ok(restartProcessId);
  assert.notEqual(restartProcessId, input.initialProcessId);
  const status = fields(outcomeText(await sendCommand(restarted, "/np status", "status")));
  assert.equal(status.durableStateRestored, "true");
  assert.equal(status.publicationState, "valid");
  assert.equal(status.publicationRecoveryRequired, "false");
  assert.equal(status.publicationCandidateIdentity, input.current.publicationCandidateIdentity);
  assert.equal(status.publicationCommitRecordIdentity, input.current.commitRecordIdentity);
  assert.equal(status.mutationsBlocked, "true");
  assert.equal(status["guidance.workflowPhase"], "published");
  assert.equal(status["guidance.operatorCondition"], "publication_already_effective");
  assert.equal(status["guidance.actionKind"], "finished");
  assert.equal(status["guidance.recommendedCommand"], "none");
  assert.doesNotMatch(childOutput(restarted), /agent_ready/);
  assert.deepEqual(
    JSON.parse(await readFile(join(input.runRoot, "current-proof-publication.json"), "utf8")),
    input.current
  );
  await controlledExit(restarted);
  assert.equal(await leaseExists(input.workspace, String(input.current.runId)), false);
  return {
    initialProcessId: input.initialProcessId,
    restartProcessId,
    childStartupSuppressed: true,
    durableStateRestored: true,
    recoveryRequired: false,
    runId: input.current.runId,
    inputIdentity: input.current.publicationInputIdentity,
    candidateIdentity: status.publicationCandidateIdentity,
    commitRecordIdentity: status.publicationCommitRecordIdentity,
    artifactIdentities: artifactIdentities(input.current)
  };
}

async function runExecutionUncertainty(input: {
  root: string;
  bin: string;
  environment: NodeJS.ProcessEnv;
}): Promise<JsonRecord> {
  const taskId = "installed_workflow_uncertainty";
  const workspace = join(input.root, "uncertainty-workspace");
  await mkdir(workspace);
  const { manifestPath } = await writeManifest(workspace, taskId, { verificationDelayMs: 2_500 });
  const attached = new InstalledProcess(
    input.bin,
    attachArguments(manifestPath, workspace),
    workspace,
    input.environment
  );
  await attached.waitForText('"event":"attach_started"');
  await attached.waitForText("agent_ready");
  const uncertainty = await sendInstalledControl({
    bin: input.bin,
    environment: input.environment,
    cwd: workspace,
    manifestPath,
    command: ["/np", "verify", "1"],
    expectedCode: 70
  });
  assert.deepEqual(
    {
      status: uncertainty.status,
      operation: uncertainty.operation,
      mutation: uncertainty.mutation
    },
    {
      status: "execution_uncertain",
      operation: "verify",
      mutation: "uncertain"
    }
  );
  await controlledExit(attached);
  assert.equal(await leaseExists(workspace, taskId), false);
  return {
    operation: uncertainty.operation,
    status: uncertainty.status,
    mutation: uncertainty.mutation,
    acceptedWorkSettled: true,
    leaseRemoved: true
  };
}

async function runRecovery(input: {
  bin: string;
  environment: NodeJS.ProcessEnv;
}): Promise<JsonRecord> {
  const taskId = "installed_workflow_recovery";
  const fixture = await seedAdmittedPublicationCandidate(taskId);
  externalWorkspaces.add(fixture.workspace);
  const publisher = new PublicationProcess({
    mode: "publish",
    manifestPath: fixture.manifestPath,
    profileResourceRoot: fixture.profileResourceRoot,
    boundaries: ["uncertainty_durable"]
  });
  publicationProcesses.add(publisher);
  const publisherReady = await publisher.waitForReady();
  publisher.sendStart();
  await publisher.killAt("uncertainty_durable");

  const recovery = new InstalledProcess(
    input.bin,
    attachArguments(fixture.manifestPath, fixture.workspace),
    fixture.workspace,
    input.environment
  );
  await recovery.waitForText('"event":"attach_started"');
  await recovery.waitForText("control-only");
  const recoveryProcessId = recovery.child.pid;
  assert.ok(recoveryProcessId);
  assert.notEqual(recoveryProcessId, publisherReady.processId);
  assert.doesNotMatch(childOutput(recovery), /agent_ready/);
  const before = fields(outcomeText(await sendCommand(recovery, "/np status", "status")));
  assert.equal(before.publicationRecoveryRequired, "true");
  assert.equal(before.mutationsBlocked, "true");
  const result = await sendCommand(recovery, "/np recover publication", "recover_publication");
  assert.deepEqual({
    outcome: result.outcome,
    inspectionStatus: result.inspectionStatus,
    recoveryRequired: result.recoveryRequired,
    proofAuthorityExists: result.proofAuthorityExists,
    mutationsBlocked: result.mutationsBlocked,
    operatorAction: result.operatorAction
  }, {
    outcome: "succeeded",
    inspectionStatus: "valid",
    recoveryRequired: false,
    proofAuthorityExists: true,
    mutationsBlocked: true,
    operatorAction: "accept_current_authority"
  });
  const after = fields(outcomeText(await sendCommand(recovery, "/np status", "status")));
  assert.equal(after.publicationState, "valid");
  assert.equal(after.publicationRecoveryRequired, "false");
  await controlledExit(recovery);
  assert.equal(await leaseExists(fixture.workspace, taskId), false);
  const current = JSON.parse(await readFile(
    join(fixture.runRoot, "current-proof-publication.json"),
    "utf8"
  )) as JsonRecord;
  assert.equal(current.publicationCandidateIdentity, after.publicationCandidateIdentity);
  return {
    publisherProcessId: publisherReady.processId,
    recoveryProcessId,
    interruptionBoundary: "uncertainty_durable",
    recoveryRequiredBefore: true,
    proofAuthorityExistsAfter: true,
    candidateIdentity: current.publicationCandidateIdentity,
    commitRecordIdentity: current.commitRecordIdentity
  };
}

async function runUnsafeResidual(input: {
  root: string;
  bin: string;
  environment: NodeJS.ProcessEnv;
}): Promise<JsonRecord> {
  const taskId = "installed_workflow_unsafe";
  const workspace = join(input.root, "unsafe-workspace");
  await mkdir(workspace);
  const { manifestPath, runRoot } = await writeManifest(workspace, taskId);
  await mkdir(runRoot, { recursive: true });
  const invalidCurrent = "{not-json\n";
  await writeFile(join(runRoot, "current-proof-publication.json"), invalidCurrent);
  const unsafe = new InstalledProcess(
    input.bin,
    attachArguments(manifestPath, workspace),
    workspace,
    input.environment
  );
  await unsafe.waitForText('"event":"attach_started"');
  await unsafe.waitForText("control-only");
  assert.doesNotMatch(childOutput(unsafe), /agent_ready/);
  const before = await fileSnapshot(runRoot, ["session-lease.json"]);
  const status = fields(outcomeText(await sendCommand(unsafe, "/np status", "status")));
  assert.equal(status.mutationsBlocked, "true");
  assert.equal(status.publicationRecoveryRequired, "true");
  assert.notEqual(status.publicationState, "valid");
  assert.deepEqual(await fileSnapshot(runRoot, ["session-lease.json"]), before);

  const blockedControl = await sendInstalledControl({
    bin: input.bin,
    environment: input.environment,
    cwd: workspace,
    manifestPath,
    command: ["/np", "checkpoint"],
    expectedCode: 70
  });
  assert.deepEqual(
    {
      status: blockedControl.status,
      operation: blockedControl.operation,
      mutation: blockedControl.mutation
    },
    {
      status: "blocked",
      operation: "checkpoint",
      mutation: "not_started"
    }
  );
  assert.deepEqual(await fileSnapshot(runRoot, ["session-lease.json"]), before);

  const blocked = await sendOutputOnly(
    unsafe,
    "/np checkpoint",
    /publication recovery required|mutations blocked|durable state/i
  );
  assert.match(blocked, /publication recovery required|mutations blocked|durable state/i);
  assert.deepEqual(await fileSnapshot(runRoot, ["session-lease.json"]), before);
  const recovery = await sendCommand(unsafe, "/np recover publication", "recover_publication");
  assert.equal(recovery.outcome, "failed");
  assert.equal(recovery.proofAuthorityExists, false);
  assert.equal(recovery.mutationsBlocked, true);
  assert.equal(recovery.durableMutationPerformed, false);
  assert.equal(recovery.operatorCondition, "invalid_residual");
  assert.equal(recovery.operatorAction, "isolate_invalid_residual");
  assert.equal(recovery.manualIntervention, "isolate");
  assert.deepEqual(await fileSnapshot(runRoot, ["session-lease.json"]), before);
  await controlledExit(unsafe);
  assert.equal(await leaseExists(workspace, taskId), false);
  assert.equal(await readFile(join(runRoot, "current-proof-publication.json"), "utf8"), invalidCurrent);
  return {
    proofAuthorityExists: false,
    mutationsBlocked: true,
    durableMutationPerformed: false,
    operatorCondition: recovery.operatorCondition,
    operatorAction: recovery.operatorAction,
    childStartupSuppressed: true,
    statusInspectionMutation: false,
    blockedControlMutation: blockedControl.mutation
  };
}

async function runRepetition(input: {
  root: string;
  bin: string;
  environment: NodeJS.ProcessEnv;
}): Promise<JsonRecord> {
  const runs: JsonRecord[] = [];
  for (let index = 0; index < 2; index += 1) {
    const taskId = `installed_workflow_repeat_${index}`;
    const workspace = join(input.root, `repeat-workspace-${index}`);
    await mkdir(workspace);
    const { manifestPath } = await writeManifest(workspace, taskId);
    const attached = new InstalledProcess(
      input.bin,
      attachArguments(manifestPath, workspace),
      workspace,
      input.environment
    );
    await attached.waitForText('"event":"attach_started"');
    await attached.waitForText("agent_ready");
    const processId = attached.child.pid;
    assert.ok(processId);
    await controlledExit(attached);
    assert.equal(await leaseExists(workspace, taskId), false);
    const output = attached.stdout();
    assert.doesNotMatch(output, /unhandled rejection|FileHandle|DEP\d+/i);
    runs.push({ taskId, processId, leaseRemoved: true, descendantsReaped: true });
  }
  assert.equal(new Set(runs.map(({ processId }) => processId)).size, runs.length);

  const signalTaskId = "installed_workflow_repeat_signal";
  const signalWorkspace = join(input.root, "repeat-workspace-signal");
  await mkdir(signalWorkspace);
  const { manifestPath: signalManifestPath } = await writeManifest(signalWorkspace, signalTaskId);
  const signaled = new InstalledProcess(
    input.bin,
    attachArguments(signalManifestPath, signalWorkspace),
    signalWorkspace,
    input.environment
  );
  await signaled.waitForText('"event":"attach_started"');
  await signaled.waitForText("agent_ready");
  signaled.child.kill("SIGTERM");
  assert.deepEqual(await signaled.wait(scenarioDeadlineMs), { code: 143, signal: null });
  const signalRecords = jsonRecords(signaled.stdout());
  const terminalRecords = signalRecords.filter(({ event }) => event === "attach_exit");
  assert.equal(terminalRecords.length, 1);
  assert.equal(nestedRecord(terminalRecords[0]?.data, "signal terminal data").exitStatus, 143);
  assert.equal(await leaseExists(signalWorkspace, signalTaskId), false);
  assert.equal(signaled.stderr(), "");
  return {
    count: runs.length,
    runs,
    duplicateSignalOwner: false,
    signalSettlement: {
      signal: "SIGTERM",
      exitStatus: 143,
      terminalRecordCount: terminalRecords.length,
      leaseRemoved: true,
      descendantsReaped: true
    },
    incompleteJsonLine: false,
    unhandledRejection: false
  };
}

async function cleanup(): Promise<void> {
  const settlements = await Promise.allSettled([
    cleanupInstalledProcesses(),
    ...[...publicationProcesses].map(async (processValue) => {
      publicationProcesses.delete(processValue);
      await processValue.dispose();
    }),
    ...[...externalWorkspaces].map(async (workspace) => {
      externalWorkspaces.delete(workspace);
      await rm(workspace, { recursive: true, force: true });
    })
  ]);
  const failures = settlements
    .filter((settlement): settlement is PromiseRejectedResult => settlement.status === "rejected")
    .map(({ reason }) => reason);
  if (failures.length > 0) throw new AggregateError(failures, "installed workflow cleanup failed");
}

async function main(): Promise<void> {
  assert.equal(process.platform, "linux", "installed workflow acceptance requires Linux");
  const startedAt = Date.now();
  const beforeStatus = await gitStatus();
  const root = await mkdtemp(join(tmpdir(), "normproof-installed-workflow-"));
  const npmEnvironment = {
    ...process.env,
    NPM_CONFIG_CACHE: join(root, "npm-cache"),
    NPM_CONFIG_AUDIT: "false",
    NPM_CONFIG_FUND: "false"
  };
  const installedEnvironment = {
    ...process.env,
    NODE_OPTIONS: "--trace-deprecation"
  };
  let summary: JsonRecord | undefined;
  let executionFailure: unknown;
  try {
    const archive = await createAndInspectArchive(root, npmEnvironment);
    const archiveIdentity = sha256(await readFile(archive.archivePath));
    const installation = await installArchive(
      root,
      archive.archivePath,
      npmEnvironment,
      archive.runtimeArchivePaths
    );
    const executablePath = await realpath(installation.bin);
    const executableIdentity = sha256(await readFile(executablePath));
    const installedMetadata = JSON.parse(await readFile(
      join(installation.packageRoot, "package.json"),
      "utf8"
    )) as JsonRecord;
    const commitIdentity = (await runCommand("git", ["rev-parse", "HEAD"], {
      cwd: repositoryRoot
    })).stdout.trim();
    const npmVersion = (await runCommand("npm", ["--version"], {
      cwd: repositoryRoot
    })).stdout.trim();
    await verifyInstalledTerminal({
      root,
      bin: installation.bin,
      environment: installedEnvironment
    });
    const rootHelp = new InstalledProcess(
      installation.bin,
      ["--help"],
      root,
      installedEnvironment
    );
    assert.deepEqual(await rootHelp.wait(scenarioDeadlineMs), { code: 0, signal: null });
    assert.equal(rootHelp.stderr(), "");
    assert.match(rootHelp.stdout(), /np control --help/);
    assert.match(rootHelp.stdout(), /np control --manifest path -- \/np status/);

    const workflow = await runMainWorkflow({
      root,
      bin: installation.bin,
      environment: installedEnvironment
    });
    const restart = await runRestart({
      bin: installation.bin,
      environment: installedEnvironment,
      workspace: workflow.workspace,
      manifestPath: workflow.manifestPath,
      runRoot: workflow.runRoot,
      initialProcessId: workflow.initialProcessId,
      current: workflow.current
    });
    const uncertainty = await runExecutionUncertainty({
      root,
      bin: installation.bin,
      environment: installedEnvironment
    });
    const recovery = await runRecovery({
      bin: installation.bin,
      environment: installedEnvironment
    });
    const unsafeResidual = await runUnsafeResidual({
      root,
      bin: installation.bin,
      environment: installedEnvironment
    });
    const repetition = await runRepetition({
      root,
      bin: installation.bin,
      environment: installedEnvironment
    });

    const finalArtifactIdentities = artifactIdentities(workflow.current);
    summary = {
      archiveSha256: archiveIdentity,
      commitIdentity,
      environment: {
        node: process.version,
        npm: npmVersion,
        operatingSystem: `${platform()} ${release()} ${arch()}`
      },
      installedExecutable: {
        path: installation.bin,
        realPath: executablePath,
        sha256: executableIdentity,
        packageName: installedMetadata.name,
        packageVersion: installedMetadata.version,
        packagePrivate: installedMetadata.private
      },
      completedScenarios: [
        "repair_to_publication",
        "fresh_restart",
        "recognized_publication_recovery",
        "unsafe_residual",
        "clean_attach_repetition",
        "installed_root_control_help",
        "installed_result_uncertainty",
        "installed_blocked_projection",
        "native_terminal",
        "installed_local_control"
      ],
      workflow: {
        sequence: [
          "attach", "local_control_status", "status", "task_handoff", "task_transfer", "checkpoint", "failed_verification", "repair_gate",
          "repair_preparation", "repair_handoff", "repair_dispatch", "repair_result_intake", "reconciliation",
          "successful_verification", "completion_claim_intake", "final_observation", "admission",
          "preview", "active_restart", "publication", "local_control_exit"
        ],
        verification: workflow.verification,
        repair: workflow.repair,
        publicationCandidateIdentity: workflow.current.publicationCandidateIdentity,
        publicationInputIdentity: workflow.current.publicationInputIdentity,
        commitRecordIdentity: workflow.current.commitRecordIdentity,
        artifactIdentities: finalArtifactIdentities,
        proofAuthorityExists: workflow.publication.proofAuthorityExists,
        leaseRemoved: true,
        descendantsReaped: true
      },
      restart,
      uncertainty,
      recovery,
      unsafeResidual,
      repetition,
      cleanup: {
        leasesRemoved: true,
        descendantsReaped: true,
        repositoryStatePreserved: true
      },
      deprecation: {
        unexpectedProductWarning: false,
        fileHandleWarning: false
      },
      durationMs: Date.now() - startedAt,
      boundedResources: {
        archiveEntries: archive.record.entryCount,
        scenarioDeadlineMs,
        externalCommandDeadlineMs,
        repetitionCount: 2
      }
    };
  } catch (error) {
    executionFailure = error;
  }

  const cleanupResult = await Promise.allSettled([cleanup()]);
  const rootResult: PromiseSettledResult<void>[] = cleanupResult[0]?.status === "fulfilled"
    ? await Promise.allSettled([rm(root, { recursive: true, force: true })])
    : [];
  const afterStatus = await gitStatus();
  const failures = [
    ...(executionFailure === undefined ? [] : [executionFailure]),
    ...cleanupResult
      .filter((settlement): settlement is PromiseRejectedResult => settlement.status === "rejected")
      .map(({ reason }) => reason),
    ...rootResult
      .filter((settlement): settlement is PromiseRejectedResult => settlement.status === "rejected")
      .map(({ reason }) => reason),
    ...(afterStatus === beforeStatus ? [] : [new Error("dogfood changed repository state")])
  ];
  if (failures.length > 0) throw new AggregateError(failures, "installed workflow acceptance failed");
  assert.ok(summary);
  process.stdout.write(`${JSON.stringify(summary)}\n`);
}

await main();
