import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { measureWorkspace, type Measurement } from "./measure.js";
import { TASKS, type Arm } from "./tasks.js";

/**
 * Measures every arm of the pilot and prints the comparison.
 *
 * Reports every workspace it finds, including empty ones. A run that failed or produced nothing is part of
 * the sample: dropping it would bias the result toward whichever arm happened to survive, and seven of seven
 * subagents failed on gateway errors earlier in this session, so failure is an expected outcome rather than
 * an anomaly to tidy away.
 */

const ROOT = process.argv[2] ?? "/tmp/np-exp";
const ARMS: readonly Arm[] = ["A", "B", "C"];

type Row = { task: string; arm: Arm; present: boolean; measured?: Measurement };

const rows: Row[] = [];

for (const task of TASKS) {
  for (const arm of ARMS) {
    const root = join(ROOT, `${task.id}-${arm}`);
    let present = false;
    try {
      present = (await readdir(root)).length > 0;
    } catch {
      present = false;
    }
    rows.push({
      task: task.id,
      arm,
      present,
      ...(present
        ? { measured: await measureWorkspace({ root, layout: task.layout, layerRule: task.layerRule }) }
        : {})
    });
  }
}

const lines = [
  "task                 arm  modules  lines  cycles  layer  labelled  missing-layout  VIOLATIONS",
  "-".repeat(96)
];

for (const row of rows) {
  const m = row.measured;
  lines.push(
    [
      row.task.padEnd(20),
      row.arm.padEnd(4),
      m ? String(m.moduleCount).padStart(7) : "      -",
      m ? String(m.totalLines).padStart(6) : "     -",
      m ? String(m.cycles.length).padStart(7) : "      -",
      m ? String(m.layerViolations.length).padStart(6) : "     -",
      m ? String(m.labelledFilenames.length).padStart(9) : "        -",
      m ? String(m.missingLayout.length).padStart(15) : "              -",
      m ? String(m.violationCount).padStart(12) : "  NOT PRESENT"
    ].join("")
  );
}

lines.push("", "Per-arm totals across completed runs:");
for (const arm of ARMS) {
  const completed = rows.filter((row) => row.arm === arm && row.measured !== undefined);
  const total = (pick: (m: Measurement) => number): number =>
    completed.reduce((sum, row) => sum + pick(row.measured as Measurement), 0);
  lines.push(
    `  arm ${arm}: runs=${completed.length}` +
      ` violations=${total((m) => m.violationCount)}` +
      ` cycles=${total((m) => m.cycles.length)}` +
      ` layer=${total((m) => m.layerViolations.length)}` +
      ` labelled=${total((m) => m.labelledFilenames.length)}` +
      ` modules=${total((m) => m.moduleCount)}` +
      ` lines=${total((m) => m.totalLines)}`
  );
}

lines.push("", "Detail for every violation found:");
for (const row of rows) {
  const m = row.measured;
  if (m === undefined || m.violationCount === 0) continue;
  lines.push(`  ${row.task} arm ${row.arm}:`);
  for (const cycle of m.cycles) lines.push(`    cycle: ${cycle.join(" -> ")}`);
  for (const violation of m.layerViolations) lines.push(`    layer: ${violation.from} -> ${violation.to}`);
  for (const file of m.labelledFilenames) lines.push(`    filename: ${file}`);
}

process.stdout.write(`${lines.join("\n")}\n`);
