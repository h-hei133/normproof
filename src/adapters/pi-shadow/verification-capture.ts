import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export type VerificationCaptureResult = {
  output: string;
  exitCode: number;
};

export type VerificationRunEvidence = VerificationCaptureResult & {
  command: string[];
  commandText: string;
};

export type VerificationRunsEvidence = {
  version: "0.8";
  runs: VerificationRunEvidence[];
};

export async function runVerification(
  workspace: string,
  command: string[]
): Promise<VerificationCaptureResult> {
  return new Promise((resolveResult) => {
    execFile(command[0] as string, command.slice(1), { cwd: workspace }, (error, stdout, stderr) => {
      const errorCode = (error as NodeJS.ErrnoException | null)?.code;
      const output = `${stdout}${stderr}${
        error && typeof errorCode !== "number" ? `${error.message}\n` : ""
      }`;

      resolveResult({
        output,
        exitCode: error ? (typeof errorCode === "number" ? errorCode : 1) : 0
      });
    });
  });
}

export async function writeVerificationEvidence(
  runDir: string,
  workspace: string,
  command: string[]
): Promise<VerificationCaptureResult> {
  const evidenceDir = join(runDir, "evidence");

  await mkdir(evidenceDir, { recursive: true });
  await writeFile(join(evidenceDir, "verification-command.txt"), `${command.join(" ")}\n`, "utf8");

  const result = await runVerification(workspace, command);

  await writeFile(join(evidenceDir, "verification-output.txt"), result.output, "utf8");
  await writeFile(join(evidenceDir, "verification-exit-code.txt"), `${result.exitCode}\n`, "utf8");
  await writeFile(
    join(evidenceDir, "verification-runs.json"),
    `${JSON.stringify(
      {
        version: "0.8",
        runs: [
          {
            command,
            commandText: command.join(" "),
            output: result.output,
            exitCode: result.exitCode
          }
        ]
      } satisfies VerificationRunsEvidence,
      null,
      2
    )}\n`,
    "utf8"
  );

  return result;
}

export async function writeVerificationRunsEvidence(
  runDir: string,
  workspace: string,
  commands: string[][]
): Promise<VerificationRunEvidence[]> {
  const evidenceDir = join(runDir, "evidence");
  const runs: VerificationRunEvidence[] = [];

  await mkdir(evidenceDir, { recursive: true });

  for (const command of commands) {
    const result = await runVerification(workspace, command);
    runs.push({
      command,
      commandText: command.join(" "),
      output: result.output,
      exitCode: result.exitCode
    });
  }

  const firstNonZeroExitCode = runs.find((run) => run.exitCode !== 0)?.exitCode;

  await writeFile(
    join(evidenceDir, "verification-command.txt"),
    `${runs.map((run) => run.commandText).join("\n")}\n`,
    "utf8"
  );
  await writeFile(
    join(evidenceDir, "verification-output.txt"),
    runs
      .map((run) => `## ${run.commandText}\n${run.output}`)
      .join("\n"),
    "utf8"
  );
  await writeFile(
    join(evidenceDir, "verification-exit-code.txt"),
    `${firstNonZeroExitCode ?? 0}\n`,
    "utf8"
  );
  await writeFile(
    join(evidenceDir, "verification-runs.json"),
    `${JSON.stringify({ version: "0.8", runs } satisfies VerificationRunsEvidence, null, 2)}\n`,
    "utf8"
  );

  return runs;
}
