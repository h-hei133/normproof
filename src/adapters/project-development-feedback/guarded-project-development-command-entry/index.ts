import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import {
  GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
  buildGuardedCommandEntryOutput,
  parseGuardedCommandEntryInputText,
  stringifyGuardedCommandEntryOutput,
  validateGuardedCommandEntryInput,
  type GuardedCommandEntryInput,
  type GuardedCommandEntryOutput,
  type GuardedCommandEntryPolicy
} from "../../../contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.js";
import {
  runGuardedProjectDevelopmentLoopEntry,
  type GuardedProjectDevelopmentLoopEntryInput,
  type GuardedProjectDevelopmentLoopEntryOutput
} from "../guarded-project-development-loop-entry/index.js";

export type GuardedProjectDevelopmentCommandEntryLoopRunner = (
  loopInput: GuardedProjectDevelopmentLoopEntryInput
) => Promise<GuardedProjectDevelopmentLoopEntryOutput>;

export type GuardedProjectDevelopmentCommandEntryOptions = {
  loopRunner?: GuardedProjectDevelopmentCommandEntryLoopRunner;
  policy?: GuardedCommandEntryPolicy;
};

export function guardedProjectDevelopmentCommandEntryPolicy(overrides: Partial<GuardedCommandEntryPolicy> = {}): GuardedCommandEntryPolicy {
  return {
    contract: GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    policyId: "guarded_command_entry_policy_v093",
    deterministicJson: true,
    requireSingleObservationFlow: true,
    allowStdout: true,
    publicCommandEntry: true,
    guardedEntryOnly: true,
    commandOutputOnly: true,
    proofEvidence: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

export async function runGuardedProjectDevelopmentCommandEntry(
  inputData: unknown,
  options: GuardedProjectDevelopmentCommandEntryOptions = {}
): Promise<GuardedCommandEntryOutput> {
  const input = validateGuardedCommandEntryInput(inputData);
  const loopRunner = options.loopRunner ?? runGuardedProjectDevelopmentLoopEntry;
  const policy = options.policy ?? guardedProjectDevelopmentCommandEntryPolicy();
  const loopOutput = await loopRunner(input.loopInput as GuardedProjectDevelopmentLoopEntryInput);
  return buildGuardedCommandEntryOutput(policy, input, loopOutput);
}

export async function runGuardedProjectDevelopmentCommandEntryText(
  inputText: string,
  options: GuardedProjectDevelopmentCommandEntryOptions = {}
): Promise<string> {
  const input: GuardedCommandEntryInput = parseGuardedCommandEntryInputText(inputText);
  const output = await runGuardedProjectDevelopmentCommandEntry(input, options);
  return stringifyGuardedCommandEntryOutput(output);
}

async function main(args: string[]): Promise<number> {
  if (args.length !== 1) {
    process.stderr.write("usage: project-development:guarded-loop <input-json>\n");
    return 1;
  }
  try {
    const inputText = await readFile(args[0], "utf8");
    process.stdout.write(await runGuardedProjectDevelopmentCommandEntryText(inputText));
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    return 1;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
