import { resolve } from "node:path";
import { writeVerificationEvidence } from "../capture/verification-capture.js";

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

async function main(): Promise<void> {
  const { runDir, workspace, command } = parseArgs(process.argv);
  const result = await writeVerificationEvidence(runDir, workspace, command);

  console.log(
    JSON.stringify(
      {
        runDir,
        workspace,
        exitCode: result.exitCode,
        files: [
          "evidence/verification-command.txt",
          "evidence/verification-output.txt",
          "evidence/verification-exit-code.txt",
          "evidence/verification-runs.json"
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
