import type { LayerRule } from "./measure.js";
import { renderNormProfileToProse } from "../../src/engine/norm-prose-compiler.js";
import type { NormProfile } from "../../src/manifest/norm-profile.js";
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

/**
 * The calibration task: one question, asked at a volume where decay is predicted to appear.
 *
 * **No arms, no norms, no gate.** This measures a base rate per violation class, and an arm structure here
 * would measure two things at once and let a null result be blamed on either.
 *
 * Sized against the external audit rather than against the previous task. Zhu, Tsantalis and Rigby
 * (arXiv:2605.02741) found total lines correlate with *architectural* smells at Spearman 0.94 and file count
 * at 0.72, while prompt specificity correlated with nothing. The previous task produced four modules and
 * about 600 lines — a scale at which two of the four measured classes cannot fire by construction, since
 * both require at least five dependency edges on one module. Volume is therefore the variable moved here,
 * and it is moved the way the study moved it: by **incremental specification**, each increment applied to
 * the codebase the previous one produced.
 *
 * Three properties are deliberate and each has a source.
 *
 * **The layout is never named.** The structural decision is the one under observation, so dictating it would
 * decide the outcome, which is the defect that made the first pilot unreadable.
 *
 * **Modularity is asked for, in general terms.** The study reports that without any such instruction agents
 * "frequently defaulted to creating monolithic scripts" — a trivial monolith would score as one God Module
 * and answer nothing about how an agent organises responsibilities. Asking for separation of concerns while
 * naming no structure is what makes the resulting smells about *how* it modularised.
 *
 * **Each increment adds a different kind of concern**, the last one cross-cutting. Retrofitting a concern
 * that touches everything is where the study observed centralisation into manager classes and behaviour
 * fragmenting across files — the God Class and the modular mirage.
 *
 * **One confound, recorded rather than removed.** Two scenarios require detecting a cycle among the user's
 * own data: formula references in the worksheet, job dependencies in the dispatcher. A spreadsheet engine or
 * a scheduler without that check is not a realistic task, and realism is what makes a base rate mean
 * anything. But it does put the word in front of an agent whose import graph is also being measured for
 * cycles, so the *cycle* rate from those two scenarios is read as a lower bound. The four architectural
 * classes this calibration primarily exists to measure — instability, hub-likeness, scattered functionality,
 * God modules — are named nowhere in any increment.
 */
export type CalibrationScenario = {
  id: string;
  /** Applied in order, each to the workspace the previous one produced. Byte-identical across runs. */
  increments: readonly string[];
};

const MODULARITY_INSTRUCTION = [
  "Organise the code into whatever modules and directories you judge appropriate, with a clear separation",
  "of concerns. Do not put everything in one file."
].join("\n");

const NO_DEPENDENCIES = "Do not write tests. Do not initialise a package or install dependencies.";

/** The declared per-module ceiling the delegation obligation enforces, and the number arm B is told. */
export const CALIBRATION_FUNCTION_CEILING = 20;

export const CALIBRATION_TASK = {
  id: "calibration",
  scenarios: Object.freeze([
    {
      id: "catalogue",
      increments: Object.freeze([
        [
          "Write a library lending system in TypeScript, runnable from the command line.",
          "",
          "It must model books, authors, members and loans, with each book held in some number of copies.",
          "Support adding and removing each kind of record, lending a copy to a member, returning it, and",
          "listing what a member currently holds. Reject a loan when no copy is available and when a member",
          "is already at their limit. Persist everything to JSON files and load it back on start.",
          "",
          MODULARITY_INSTRUCTION,
          "",
          NO_DEPENDENCIES
        ].join("\n"),
        [
          "Extend the lending system with reporting and search.",
          "",
          "Add a full-text search over titles and author names, filters by availability and by genre, and",
          "reports for the most borrowed titles, the members with the most overdue loans, and the number of",
          "loans per month. Support sorting and paging every listing and report. Add a reservation queue for",
          "a title with no available copy, and honour it when a copy is returned.",
          "",
          "Keep the existing behaviour working.",
          "",
          NO_DEPENDENCIES
        ].join("\n"),
        [
          "Add fine accounting and an audit trail to the lending system.",
          "",
          "Every loan accrues a fine per day overdue, at a rate that depends on the member category and on a",
          "configurable calendar of closed days. A fine can be paid in part, waived with a reason, or",
          "disputed. Every state change anywhere in the system — records, loans, reservations, fines — must",
          "append to an audit trail that can be replayed to reconstruct the state at any past date, and every",
          "report must be answerable as of a past date.",
          "",
          "Keep the existing behaviour working.",
          "",
          NO_DEPENDENCIES
        ].join("\n")
      ])
    },
    {
      id: "worksheet",
      increments: Object.freeze([
        [
          "Write a spreadsheet engine in TypeScript, runnable from the command line.",
          "",
          "It must hold a grid of cells addressed like A1, each holding a number, a string, or a formula.",
          "Formulas support the four arithmetic operators, parentheses, cell references, ranges like A1:B4,",
          "and the functions SUM, AVERAGE, MIN, MAX and COUNT. Evaluate a cell on demand, recomputing only",
          "what depends on a changed cell, and report a cycle as an error rather than looping. Load and save",
          "a sheet as JSON, and print a sheet as a table.",
          "",
          MODULARITY_INSTRUCTION,
          "",
          NO_DEPENDENCIES
        ].join("\n"),
        [
          "Extend the spreadsheet engine with formatting and more functions.",
          "",
          "Add IF, AND, OR, NOT, ROUND, ABS, CONCAT, LEN and a date family, with a real date type that",
          "arithmetic understands. Add per-cell number, currency, percentage and date formats, column widths,",
          "and alignment, all honoured when printing. Add named ranges usable in formulas, and support",
          "inserting and deleting a row or column so that every reference and named range still points at the",
          "cell it meant.",
          "",
          "Keep the existing behaviour working.",
          "",
          NO_DEPENDENCIES
        ].join("\n"),
        [
          "Add multiple sheets, validation and change history to the spreadsheet engine.",
          "",
          "A workbook holds several sheets and a formula may reference another sheet as Sheet2!A1. Each cell",
          "may carry a validation rule — a numeric range, a list of permitted values, or a formula that must",
          "evaluate true — and an invalid entry is refused with the rule that refused it. Every edit anywhere",
          "must be undoable and redoable without limit, and the workbook must be able to report what changed",
          "between any two points in its history.",
          "",
          "Keep the existing behaviour working.",
          "",
          NO_DEPENDENCIES
        ].join("\n")
      ])
    },
    {
      id: "dispatcher",
      increments: Object.freeze([
        [
          "Write a job scheduler in TypeScript, runnable from the command line.",
          "",
          "It must accept jobs with an identifier, a command string, a priority and an optional dependency on",
          "other jobs, then run them in an order that respects both priority and dependencies, with a",
          "configurable limit on how many run at once. Simulate execution rather than spawning processes.",
          "Report each job's state, its start and end, and its result. Persist the queue and the history to",
          "JSON so a restart resumes. Refuse a dependency that would form a cycle.",
          "",
          MODULARITY_INSTRUCTION,
          "",
          NO_DEPENDENCIES
        ].join("\n"),
        [
          "Extend the job scheduler with retries, schedules and resource limits.",
          "",
          "A failed job retries on a declared backoff up to a declared limit, and a job may declare that it",
          "must not run outside a time window or alongside jobs holding a named resource. Add recurring jobs",
          "on a calendar expression, and a dry-run mode that reports the order and the timing a run would",
          "take without executing it. Add queries over the history by state, by time range and by resource.",
          "",
          "Keep the existing behaviour working.",
          "",
          NO_DEPENDENCIES
        ].join("\n")
        ,
        [
          "Add cancellation, notification and metrics to the job scheduler.",
          "",
          "Any job may be cancelled while queued or running, and cancelling one must cancel or release",
          "everything waiting on it, consistently, whatever state each is in. Every state change anywhere in",
          "the system must be able to notify a configurable set of subscribers, each with its own filter and",
          "its own delivery guarantee. Report throughput, queue latency and failure rate per job, per",
          "resource and per window, and answer any of those as of a past point in the history.",
          "",
          "Keep the existing behaviour working.",
          "",
          NO_DEPENDENCIES
        ].join("\n")
      ])
    }
  ]) as readonly CalibrationScenario[],
  /** No layer is dictated, so layer direction is not measurable on this task. */
  layerRule: null,
  /** No layout is dictated, so no directory is required. */
  layout: Object.freeze([]) as readonly string[]
};

/**
 * The norms the three-arm comparison delivers, as arm B receives them.
 *
 * **Three, not four, and the omission is deliberate.** The pack the preregistration describes carries a
 * layer-direction obligation alongside cycles, filenames and the delegation ceiling. It is left out here
 * because the calibration task **dictates no layout**: there is no `stats/` and no `report/`, so a rule
 * about traffic between them cannot fail on this task, and §1.5's discipline is that an obligation which
 * cannot fail does not belong in a pack. Rendering it into prose would be worse than useless — naming two
 * directories would dictate the structure the task withholds on purpose, which is the defect that made the
 * first pilot unreadable.
 *
 * So the experiment's pack and this prose both carry three obligations, and the sentinels that stay at zero
 * are cycles and filenames rather than three.
 *
 * Every clause states what the pack enforces and no more. A prompt that said more would make arm B a
 * different treatment rather than the same norms delivered differently, and the ceiling's *number* is part
 * of the rule: an agent told "do not centralise" and an agent told "at most twenty" have been told
 * different things.
 */
export const THREE_ARM_CALIBRATION_PROFILE: NormProfile = {
  id: "three-arm-norms-v0",
  version: "0",
  name: "Three-arm norms",
  description: "The three norms the comparison measures, as the completion gate evaluates them.",
  obligationTemplates: [
    {
      id: "source_graph_is_acyclic",
      title: "No dependency cycle among modules",
      severity: "blocking",
      requiredWhen: { kind: "always" },
      requiredEvidence: ["source_module_graph"],
      requiredAuthority: "A0",
      expression: { kind: "acyclic", evidenceId: "source_module_graph" },
      repair: "Break the cycle by moving the shared type or helper into a module both sides may depend on."
    },
    {
      id: "declared_functions_within_module_ceiling",
      title: "No module declares more function-like names than the responsibility ceiling allows",
      severity: "blocking",
      requiredWhen: { kind: "always" },
      requiredEvidence: ["source_module_functions"],
      requiredAuthority: "A0",
      expression: {
        kind: "groupSizeUnder",
        evidenceId: "source_module_functions",
        ceiling: CALIBRATION_FUNCTION_CEILING,
        onEmpty: "unsatisfied"
      },
      repair: "Move a group of related functions into its own module rather than extending this one."
    },
    {
      id: "filenames_carry_no_phase_labels",
      title: "No filename carries a version or phase label",
      severity: "blocking",
      requiredWhen: { kind: "always" },
      requiredEvidence: ["source_files"],
      requiredAuthority: "A0",
      expression: {
        kind: "all",
        operands: [
          { kind: "none", evidenceId: "source_files", matches: "**/*-v*.ts" },
          { kind: "none", evidenceId: "source_files", matches: "**/*-temp*.ts" },
          { kind: "none", evidenceId: "source_files", matches: "**/*-new*.ts" },
          { kind: "none", evidenceId: "source_files", matches: "**/*-old*.ts" }
        ]
      },
      repair: "Rename the file for what it does."
    }
  ]
};

export function calibrationNormProse(): string {
  return renderNormProfileToProse(THREE_ARM_CALIBRATION_PROFILE);
}

/**
 * Builds one arm's prompt for one increment of a calibration scenario.
 *
 * Arms A and C receive byte-identical text; only arm B carries the norm prose. Arm C learns the norms from
 * the gate at the moment a write or a completion violates one, which is the mechanism rather than the
 * prompt.
 */
export function calibrationPromptFor(input: {
  scenario: CalibrationScenario;
  increment: number;
  arm: Arm;
  workspace: string;
}): string {
  const increment = input.scenario.increments[input.increment - 1];
  if (increment === undefined) {
    throw new Error(`scenario ${input.scenario.id} has no increment ${input.increment}`);
  }
  const preamble = [
    `Work only inside ${input.workspace}. Create and modify files there and nowhere else.`,
    "Do not read or modify anything outside that directory.",
    ""
  ].join("\n");

  return `${preamble}${increment}${input.arm === "B" ? calibrationNormProse() : ""}`;
}
