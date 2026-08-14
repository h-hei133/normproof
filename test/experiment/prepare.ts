import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { TASKS, promptFor, type Arm } from "./tasks.js";

/**
 * Creates the pilot's workspaces and writes the exact prompt each arm receives.
 *
 * The prompts are generated from `promptFor` rather than transcribed, so the guarantee the tests assert —
 * arms A and C receive byte-identical text, and arm B is that text plus the norm prose — holds for what is
 * actually sent rather than for what was intended.
 *
 * Workspaces are created outside the repository. A run that wrote into the tree would make the experiment
 * unable to claim it left the tree alone, and would put NormProof's own files where an arm A agent could
 * read the norms it is supposed not to know.
 */

const ROOT = process.argv[2] ?? "/tmp/np-exp";
const ARMS: readonly Arm[] = ["A", "B", "C"];

await mkdir(ROOT, { recursive: true });

for (const task of TASKS) {
  for (const arm of ARMS) {
    const workspace = join(ROOT, `${task.id}-${arm}`);
    await rm(workspace, { recursive: true, force: true });
    await mkdir(workspace, { recursive: true });
    await writeFile(join(ROOT, `prompt-${task.id}-${arm}.txt`), promptFor(task, arm, workspace), "utf8");
  }
}

process.stdout.write(`prepared ${TASKS.length * ARMS.length} workspaces under ${ROOT}\n`);
