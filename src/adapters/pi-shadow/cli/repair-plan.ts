import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  validateEnforcementText,
  validateLedgerText,
  validateRepairPlanArtifact
} from "../../../contracts/artifacts/artifact-contracts.js";
import type { EnforcementResult } from "../../../policy/enforcement-result.js";
import type { ProofObligationLedger } from "../../../core/proof-ledger.js";
import { generateRepairPlan, type RepairPlan } from "../../../policy/repair-plan.js";
import { parseTaskManifest, type TaskManifest } from "../../../manifest/task-manifest.js";
import type { Verdict } from "../../../contracts/base/types.js";
import { generateOpenObligationsSummary } from "../../../core/open-obligations-summary.js";
import { formatReport } from "../../../runtime/report.js";

async function readLedger(runDir: string): Promise<ProofObligationLedger> {
  let ledgerText: string;

  try {
    ledgerText = await readFile(join(runDir, "ledger.json"), "utf8");
  } catch {
    throw new Error(`${join(runDir, "ledger.json")}: ledger.json is missing.`);
  }

  const ledgerValidation = validateLedgerText(ledgerText, "ledger.json");
  if (ledgerValidation.status !== "pass") {
    throw new Error(`ledger.json is invalid: ${ledgerValidation.errors.join("; ")}`);
  }

  return JSON.parse(ledgerText) as ProofObligationLedger;
}

async function readOptionalText(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return undefined;
  }
}

async function readVerdict(runDir: string): Promise<Verdict> {
  try {
    return JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as Verdict;
  } catch {
    throw new Error(`${join(runDir, "verdict.json")}: verdict.json is missing or invalid.`);
  }
}

async function readTaskManifest(runDir: string): Promise<TaskManifest | undefined> {
  const manifestText = await readOptionalText(join(runDir, "task.json"));

  return manifestText === undefined ? undefined : parseTaskManifest(manifestText, "task.json");
}

async function readEnforcement(runDir: string): Promise<EnforcementResult | undefined> {
  const enforcementText = await readOptionalText(join(runDir, "enforcement.json"));
  if (enforcementText === undefined) return undefined;

  const validation = validateEnforcementText(enforcementText, "enforcement.json");
  if (validation.status !== "pass") {
    throw new Error(`enforcement.json is invalid: ${validation.errors.join("; ")}`);
  }

  return JSON.parse(enforcementText) as EnforcementResult;
}

async function rebuildReport(runDir: string, ledger: ProofObligationLedger, repairPlan: RepairPlan): Promise<void> {
  const verdict = await readVerdict(runDir);
  const taskManifest = await readTaskManifest(runDir);
  const enforcement = await readEnforcement(runDir);

  const summary = generateOpenObligationsSummary({
    verdict,
    ledger,
    enforcement,
    repairPlan
  });

  await writeFile(
    join(runDir, "open-obligations-summary.json"),
    `${JSON.stringify(summary, null, 2)}\n`,
    "utf8"
  );

  await writeFile(
    join(runDir, "report.md"),
    formatReport(verdict, {
      taskManifest,
      ledger,
      enforcement,
      openObligationsSummary: summary,
      repairPlan
    }),
    "utf8"
  );
}

export async function writeRepairPlanArtifact(runDirInput: string): Promise<{
  repairPlanPath: string;
  itemCount: number;
  highPriorityCount: number;
  sourceVerdict: string;
}> {
  const runDir = resolve(runDirInput);
  const ledger = await readLedger(runDir);
  const repairPlan = generateRepairPlan(ledger);
  const repairPlanValidation = validateRepairPlanArtifact(repairPlan, "repair-plan.json");

  if (repairPlanValidation.status !== "pass") {
    throw new Error(`repair-plan.json is invalid: ${repairPlanValidation.errors.join("; ")}`);
  }

  const repairPlanPath = join(runDir, "repair-plan.json");
  await writeFile(repairPlanPath, `${JSON.stringify(repairPlan, null, 2)}\n`, "utf8");
  await rebuildReport(runDir, ledger, repairPlan);

  return {
    repairPlanPath: "repair-plan.json",
    itemCount: repairPlan.summary.itemCount,
    highPriorityCount: repairPlan.summary.highPriorityCount,
    sourceVerdict: repairPlan.sourceVerdict
  };
}

async function main(): Promise<void> {
  const runDirArg = process.argv[2];

  if (!runDirArg) {
    throw new Error("Usage: repair-plan.ts <runDir>");
  }

  console.log(JSON.stringify(await writeRepairPlanArtifact(runDirArg), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
