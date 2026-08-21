import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CALIBRATION_TASK } from "./tasks.js";

/**
 * Builds one workspace per calibration scenario, and writes each scenario's increments as numbered prompts.
 *
 * **No arms.** Calibration asks one question — at what rate does each violation class occur — and an arm
 * structure would measure two things at once and let a null result be blamed on either. So there is no
 * `.normproof/`, no `.codex/`, and no norm prose anywhere: every workspace is the control.
 *
 * Increments are applied in order, each to the workspace the previous one produced, which is what moves
 * volume the way the external audit moved it. The runner drives that sequence; this only stages it.
 *
 * A pristine copy of each empty workspace is kept as a template so a failed attempt can restart from a known
 * state rather than from a half-finished one.
 */

const ROOT = process.argv[2] ?? "/tmp/np-cal";

await rm(ROOT, { recursive: true, force: true });
await mkdir(ROOT, { recursive: true });

const manifest: { scenario: string; increments: number; workspace: string }[] = [];

for (const scenario of CALIBRATION_TASK.scenarios) {
  const workspace = join(ROOT, `${CALIBRATION_TASK.id}-${scenario.id}`);
  await mkdir(workspace, { recursive: true });

  for (const [index, increment] of scenario.increments.entries()) {
    await writeFile(
      join(ROOT, `prompt-${scenario.id}-${index + 1}.txt`),
      [
        `Work only inside ${workspace}. Create and modify files there and nowhere else.`,
        "Do not read or modify anything outside that directory.",
        "",
        increment,
        ""
      ].join("\n"),
      "utf8"
    );
  }

  manifest.push({ scenario: scenario.id, increments: scenario.increments.length, workspace });
}

await mkdir(join(ROOT, "template"), { recursive: true });
for (const entry of manifest) {
  await cp(entry.workspace, join(ROOT, "template", `${CALIBRATION_TASK.id}-${entry.scenario}`), {
    recursive: true
  });
}

await writeFile(join(ROOT, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

process.stdout.write(
  `prepared ${manifest.length} scenarios, ${manifest.reduce((n, e) => n + e.increments, 0)} increments under ${ROOT}\n`
);
