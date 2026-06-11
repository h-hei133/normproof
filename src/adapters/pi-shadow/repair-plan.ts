import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { validateLedgerText, validateRepairPlanArtifact } from "../../core/artifact-contracts.js";
import type { ProofObligationLedger } from "../../core/proof-ledger.js";
import { generateRepairPlan } from "../../core/repair-plan.js";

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
