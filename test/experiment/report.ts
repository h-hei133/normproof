import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { SMELL_THRESHOLDS, measureWorkspace, type Measurement } from "./measure.js";
import { CALIBRATION_TASK, EXTENSION_TASK, TASKS, type Arm } from "./tasks.js";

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

/**
 * Every task this reporter can measure, keyed by the prefix its workspace directories carry.
 *
 * Workspaces are discovered by listing the root rather than by reconstructing names, so a run that failed
 * to produce a directory is visible as an absent row instead of silently skipped, and both the greenfield
 * pilot and the extension experiment are read by one reporter rather than two.
 */
const MEASURABLE = [...TASKS, EXTENSION_TASK, CALIBRATION_TASK];

/**
 * One measured workspace.
 *
 * `arm` is `null` for a task that has no arms. The calibration task is one: it measures a base rate rather
 * than comparing a treatment, so a row there names a scenario and an increment instead of an arm, and
 * grouping it under "arm C" would invent a comparison the run never made.
 */
type Row = { task: string; arm: Arm | null; label: string; present: boolean; measured?: Measurement };

const rows: Row[] = [];

let directories: string[] = [];
try {
  directories = (await readdir(ROOT, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
} catch {
  directories = [];
}

for (const task of MEASURABLE) {
  const armed = !("scenarios" in task);
  const mine = directories.filter((name) => name.startsWith(`${task.id}-`));
  for (const name of mine) {
    const suffix = name.slice(task.id.length + 1);
    const arm = armed ? (suffix.charAt(0) as Arm) : null;
    if (arm !== null && !ARMS.includes(arm)) continue;
    const root = join(ROOT, name);
    let present = false;
    try {
      present = (await readdir(root)).length > 0;
    } catch {
      present = false;
    }
    rows.push({
      task: task.id,
      arm,
      label: suffix,
      present,
      ...(present
        ? { measured: await measureWorkspace({ root, layout: task.layout, layerRule: task.layerRule }) }
        : {})
    });
  }
}

const lines = [
  `Thresholds: ${JSON.stringify(SMELL_THRESHOLDS)}`,
  "",
  "task              arm  modules  lines  cyc  layer  lbl  NORM  unstab  hub  scatter  god  SMELL",
  "-".repeat(100)
];

for (const row of rows) {
  const m = row.measured;
  lines.push(
    [
      row.task.padEnd(17),
      row.label.padEnd(4),
      m ? String(m.moduleCount).padStart(7) : "      -",
      m ? String(m.totalLines).padStart(6) : "     -",
      m ? String(m.cycles.length).padStart(4) : "   -",
      m ? String(m.layerViolations.length).padStart(6) : "     -",
      m ? String(m.labelledFilenames.length).padStart(4) : "   -",
      m ? String(m.violationCount).padStart(5) : "    -",
      m ? String(m.unstableDependencies.length).padStart(8) : "       -",
      m ? String(m.hubLikeDependencies.length).padStart(5) : "    -",
      m ? String(m.scatteredFunctionality.length).padStart(9) : "        -",
      m ? String(m.godModules.length).padStart(5) : "    -",
      m ? String(m.smellCount).padStart(6) : " ABSENT"
    ].join("")
  );
}

const armedRows = rows.filter((row) => row.arm !== null);
if (armedRows.length > 0) lines.push("", "Per-arm totals across completed runs:");
for (const arm of ARMS) {
  const completed = rows.filter((row) => row.arm === arm && row.measured !== undefined);
  if (completed.length === 0) continue;
  const total = (pick: (m: Measurement) => number): number =>
    completed.reduce((sum, row) => sum + pick(row.measured as Measurement), 0);
  lines.push(
    `  arm ${arm}: runs=${completed.length}` +
      ` NORM=${total((m) => m.violationCount)}` +
      ` (cycles=${total((m) => m.cycles.length)}` +
      ` layer=${total((m) => m.layerViolations.length)}` +
      ` labelled=${total((m) => m.labelledFilenames.length)})` +
      ` SMELL=${total((m) => m.smellCount)}` +
      ` (unstable=${total((m) => m.unstableDependencies.length)}` +
      ` hub=${total((m) => m.hubLikeDependencies.length)}` +
      ` scattered=${total((m) => m.scatteredFunctionality.length)}` +
      ` god=${total((m) => m.godModules.length)})` +
      ` modules=${total((m) => m.moduleCount)}` +
      ` lines=${total((m) => m.totalLines)}`
  );
}

// Volume is the independent variable the external audit identified, so a task without arms is reported as a
// volume series: the same growing codebase measured after each increment, which is what a correlation needs.
const unarmed = rows.filter((row) => row.arm === null && row.measured !== undefined);
if (unarmed.length > 0) {
  lines.push("", "Volume against smells, one row per measured state:");
  for (const row of unarmed) {
    const m = row.measured as Measurement;
    lines.push(
      `  ${row.task}-${row.label}: files=${m.moduleCount} lines=${m.totalLines}`
        + ` NORM=${m.violationCount} SMELL=${m.smellCount}`
        + ` (unstable=${m.unstableDependencies.length} hub=${m.hubLikeDependencies.length}`
        + ` scattered=${m.scatteredFunctionality.length} god=${m.godModules.length})`
    );
  }
}

lines.push("", "Detail for every violation and smell found:");
for (const row of rows) {
  const m = row.measured;
  if (m === undefined || m.violationCount + m.smellCount === 0) continue;
  lines.push(`  ${row.task} arm ${row.label}:`);
  for (const cycle of m.cycles) lines.push(`    cycle: ${cycle.join(" -> ")}`);
  for (const violation of m.layerViolations) lines.push(`    layer: ${violation.from} -> ${violation.to}`);
  for (const file of m.labelledFilenames) lines.push(`    filename: ${file}`);
  for (const entry of m.unstableDependencies) {
    lines.push(
      `    unstable: ${entry.module} instability=${entry.instability.toFixed(2)}`
      + ` in=${entry.fanIn} out=${entry.fanOut}`
    );
  }
  for (const entry of m.hubLikeDependencies) {
    lines.push(`    hub: ${entry.module} connections=${entry.connections} in=${entry.fanIn} out=${entry.fanOut}`);
  }
  for (const entry of m.scatteredFunctionality) {
    lines.push(`    scattered: ${entry.name} in ${entry.modules.length} modules: ${entry.modules.join(", ")}`);
  }
  for (const entry of m.godModules) lines.push(`    god: ${entry.module} functions=${entry.functions}`);
}

process.stdout.write(`${lines.join("\n")}\n`);
