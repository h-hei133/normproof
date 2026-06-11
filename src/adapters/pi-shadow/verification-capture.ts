import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export type VerificationCaptureResult = {
  output: string;
  exitCode: number;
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

  return result;
}
