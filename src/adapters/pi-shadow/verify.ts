import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

type VerifyArgs = {
  runDir: string;
  workspace: string;
  command: string[];
};

function parseArgs(argv: string[]): VerifyArgs {
  const runDir = argv[2];

  if (!runDir) {
    throw new Error("Usage: verify.ts <runDir> --workspace <workspace> -- <command...>");
  }

  const commandSeparatorIndex = argv.indexOf("--", 3);
  if (commandSeparatorIndex < 0) {
    throw new Error("Missing -- before verification command.");
  }

  const optionArgs = argv.slice(3, commandSeparatorIndex);
  const workspaceFlagIndex = optionArgs.indexOf("--workspace");
  const workspace = workspaceFlagIndex >= 0 ? optionArgs[workspaceFlagIndex + 1] : process.cwd();

  if (!workspace) {
    throw new Error("Missing workspace after --workspace.");
  }

  const command = argv.slice(commandSeparatorIndex + 1);
  if (command.length === 0) {
    throw new Error("Missing verification command after --.");
  }

  return {
    runDir: resolve(runDir),
    workspace: resolve(workspace),
    command
  };
}

async function runVerification(workspace: string, command: string[]): Promise<{
  output: string;
  exitCode: number;
}> {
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

async function main(): Promise<void> {
  const { runDir, workspace, command } = parseArgs(process.argv);
  const evidenceDir = join(runDir, "evidence");

  await mkdir(evidenceDir, { recursive: true });
  await writeFile(join(evidenceDir, "verification-command.txt"), `${command.join(" ")}\n`, "utf8");

  const result = await runVerification(workspace, command);

  await writeFile(join(evidenceDir, "verification-output.txt"), result.output, "utf8");
  await writeFile(join(evidenceDir, "verification-exit-code.txt"), `${result.exitCode}\n`, "utf8");

  console.log(
    JSON.stringify(
      {
        runDir,
        workspace,
        exitCode: result.exitCode,
        files: [
          "evidence/verification-command.txt",
          "evidence/verification-output.txt",
          "evidence/verification-exit-code.txt"
        ]
      },
      null,
      2
    )
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
