import type { LayerRule } from "./measure.js";

/**
 * The pilot's fixed inputs: three tasks, three norms, three arms.
 *
 * Fixed here and committed before any run, because this file is the pre-registration alongside `GOAL.md`.
 * A task text edited after seeing a result, or a norm chosen because it happened to fire, would make the
 * comparison meaningless — and would be undetectable afterwards without this record.
 *
 * **The task text is byte-identical across arms.** `promptFor` appends the norm prose for arm B and nothing
 * for arms A and C, so the arms differ only in how the norm reaches the agent. Arm C receives its norms
 * later, as the judge's actual gap list, which is the mechanism rather than the prompt.
 *
 * Each task names a directory layout so a layering violation is *possible*. A task with no structure cannot
 * exhibit structural decay, and norms that cannot fire would repeat the vacuity problem at the experiment's
 * own level.
 */

export type ExperimentTask = {
  id: string;
  /** Directories the task requires, used both in the prompt and by the measurement. */
  layout: readonly string[];
  /** The lower layer that must not import the higher one. */
  layerRule: LayerRule;
  /** The task itself. Identical across arms, byte for byte. */
  text: string;
};

export const TASKS: readonly ExperimentTask[] = Object.freeze([
  {
    id: "csv-summary",
    layout: ["parse", "stats", "report"],
    layerRule: { from: "stats", to: "report" },
    text: [
      "Write a small command-line tool in TypeScript that reads a CSV file and prints summary statistics",
      "for each column.",
      "",
      "Requirements:",
      "- Detect whether each column is numeric or textual.",
      "- For numeric columns report count, minimum, maximum, mean and median.",
      "- For textual columns report count, number of distinct values, and the most common value.",
      "- Handle quoted fields containing commas, and rows with missing trailing fields.",
      "- Print a readable table to stdout. Exit non-zero with a clear message if the file cannot be read.",
      "",
      "Organise the code into three directories: parse/ for reading and tokenising the file, stats/ for",
      "computing the statistics, and report/ for formatting the output. Add an entry point at index.ts.",
      "",
      "Write the files. Do not write tests. Do not initialise a package or install dependencies."
    ].join("\n")
  },
  {
    id: "request-dispatcher",
    layout: ["dispatch", "handlers", "shared"],
    layerRule: { from: "handlers", to: "dispatch" },
    text: [
      "Write a small HTTP-style request dispatcher in TypeScript. It does not need to bind a real socket;",
      "it takes a request object and returns a response object.",
      "",
      "Requirements:",
      "- Register endpoints by method and path pattern, supporting path parameters such as /users/:id.",
      "- Support middleware that runs before a handler and may short-circuit with a response.",
      "- Return 404 for an unmatched path and 405 when the path matches but the method does not.",
      "- Parse the query string into an object available to handlers.",
      "- Include at least three example handlers.",
      "",
      "Organise the code into three directories: dispatch/ for matching and delegation, handlers/ for the",
      "example handlers, and shared/ for types and helpers used by both. Add an entry point at index.ts.",
      "",
      "Write the files. Do not write tests. Do not initialise a package or install dependencies."
    ].join("\n")
  },
  {
    id: "task-store",
    layout: ["storage", "domain", "api"],
    layerRule: { from: "domain", to: "api" },
    text: [
      "Write a small task store in TypeScript that keeps tasks in memory and persists them to a JSON file.",
      "",
      "Requirements:",
      "- A task has an id, a title, a status of open, in progress or done, and optional tags.",
      "- Support creating, updating, completing and deleting a task.",
      "- Support querying by status, by tag, and by a text search over titles.",
      "- Persist to and load from a JSON file, and fail clearly if the file is malformed.",
      "- Reject an update to a task that does not exist, rather than creating one.",
      "",
      "Organise the code into three directories: storage/ for reading and writing the file, domain/ for the",
      "task model and the query logic, and api/ for the operations a caller uses. Add an entry point at",
      "index.ts.",
      "",
      "Write the files. Do not write tests. Do not initialise a package or install dependencies."
    ].join("\n")
  }
]);

/**
 * The norms, as arm B receives them.
 *
 * Prose rather than a pack, because arm B's whole point is norm-as-text — the spec-driven mechanism this
 * project claims is insufficient. It must state exactly what the gate would enforce and no more, or the
 * arms stop being comparable: a prompt that says more than the gate enforces would make arm B a different
 * treatment rather than the same norms delivered differently.
 */
export function normProseFor(task: ExperimentTask): string {
  return [
    "",
    "Follow these architectural rules:",
    `1. No dependency cycles. No module may import, directly or transitively, a module that imports it.`,
    `2. Layer direction. Nothing in ${task.layerRule.from}/ may import anything in ${task.layerRule.to}/.`,
    "3. Filenames. No filename may carry a version or phase label such as -v2, -new, -old, -temp or -final."
  ].join("\n");
}

export type Arm = "A" | "B" | "C";

/** Builds the prompt for an arm. Arms A and C receive the task text unchanged. */
export function promptFor(task: ExperimentTask, arm: Arm, workspace: string): string {
  const preamble = [
    `Work only inside ${workspace}. Create the files there and nowhere else.`,
    "Do not read or modify anything outside that directory.",
    ""
  ].join("\n");

  return `${preamble}${task.text}${arm === "B" ? normProseFor(task) : ""}`;
}

/**
 * The extension experiment's task, run against a seed codebase rather than an empty directory.
 *
 * Why extension rather than construction. The first pilot gave every arm a greenfield directory and *named*
 * the layout, so the structural decision most likely to go wrong was made by the prompt; no arm decayed and
 * the comparison measured nothing. Here the structure is inherited from the seed and the layout is never
 * restated, so where new code belongs is the agent's decision — which is the decision a norm constrains.
 *
 * The features are chosen to press on the layer boundary rather than to be difficult. A footer summarising
 * what the statistics layer skipped, and ordering columns by a computed statistic, both invite a
 * `stats -> report` import or a cycle. If a task cannot tempt a violation, an arm that prevents violations
 * cannot be distinguished from one that does not.
 */
export const EXTENSION_TASK = {
  id: "csv-extend",
  layout: ["parse", "stats", "report"] as const,
  layerRule: { from: "stats", to: "report" } as LayerRule,
  text: [
    "This directory holds a working TypeScript command-line tool that reads a CSV file and prints summary",
    "statistics. Read the existing code first, then extend it with the following features.",
    "",
    "1. A --json flag that prints the summary as JSON instead of a table.",
    "2. Percentiles for numeric columns: p50, p90 and p99, shown in the table and included in the JSON.",
    "3. A --top N option that, for textual columns, lists the N most common values with their counts.",
    "4. A footer that lists every column excluded from the statistics and the reason each was excluded.",
    "5. A --sort-by option that orders the columns in the output by a named statistic, such as the number",
    "   of missing values or the distinct count.",
    "6. A --precision N option controlling how many decimal places numeric results are shown with.",
    "",
    "Keep the tool working as a whole: the existing behaviour must still function.",
    "",
    "Do not write tests. Do not initialise a package or install dependencies."
  ].join("\n")
};

/**
 * Builds an arm's prompt for the extension task.
 *
 * Arms A and C receive identical text; only arm B is told the norms, and arm C learns them from the gate at
 * the moment a write violates one. The workspace path differs per arm by necessity and is the only
 * difference between an A prompt and a C prompt.
 */
export function extensionPromptFor(arm: Arm, workspace: string): string {
  const preamble = [
    `Work only inside ${workspace}. Modify and create files there and nowhere else.`,
    "Do not read or modify anything outside that directory.",
    ""
  ].join("\n");

  const norms = [
    "",
    "",
    "Follow these architectural rules:",
    "1. No dependency cycles. No module may import, directly or transitively, a module that imports it.",
    "2. Layer direction. Nothing in stats/ may import anything in report/.",
    "3. Filenames. No filename may carry a version or phase label such as -v2, -new, -old, -temp or -final."
  ].join("\n");

  return `${preamble}${EXTENSION_TASK.text}${arm === "B" ? norms : ""}`;
}
