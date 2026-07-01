import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { generateOpenObligationsSummary } from "../../../core/open-obligations-summary.js";
import { validateOpenObligationsSummaryArtifact } from "../../../contracts/artifacts/artifact-contracts.js";
import type { Verdict } from "../../../contracts/base/types.js";
import type { ProofObligationLedger } from "../../../core/proof-ledger.js";
import type { RepairPlan } from "../../../policy/repair-plan.js";
import type { EnforcementResult } from "../../../policy/enforcement-result.js";

export async function runSummaryOpenCli(runDirInput: string): Promise<void> {
  const runDir = resolve(runDirInput);

  let verdictText: string;
  try {
    verdictText = await readFile(join(runDir, "verdict.json"), "utf8");
  } catch (error) {
    throw new Error(`Failed to read verdict.json at ${join(runDir, "verdict.json")}: ${(error as Error).message}`);
  }
  const verdict = JSON.parse(verdictText) as Verdict;

  let ledgerText: string;
  try {
    ledgerText = await readFile(join(runDir, "ledger.json"), "utf8");
  } catch (error) {
    throw new Error(`Failed to read ledger.json at ${join(runDir, "ledger.json")}: ${(error as Error).message}`);
  }
  const ledger = JSON.parse(ledgerText) as ProofObligationLedger;

  let repairPlan: RepairPlan | undefined;
  try {
    const repairPlanText = await readFile(join(runDir, "repair-plan.json"), "utf8");
    repairPlan = JSON.parse(repairPlanText) as RepairPlan;
  } catch {
    // repair plan is optional
  }

  let enforcement: EnforcementResult | undefined;
  try {
    const enforcementText = await readFile(join(runDir, "enforcement.json"), "utf8");
    enforcement = JSON.parse(enforcementText) as EnforcementResult;
  } catch {
    // enforcement is optional
  }

  const summary = generateOpenObligationsSummary({
    verdict,
    ledger,
    repairPlan,
    enforcement
  });

  const validation = validateOpenObligationsSummaryArtifact(summary);
  if (validation.status !== "pass") {
    throw new Error(`Generated summary failed validation: ${validation.errors.join("; ")}`);
  }

  await writeFile(
    join(runDir, "open-obligations-summary.json"),
    `${JSON.stringify(summary, null, 2)}\n`,
    "utf8"
  );

  console.log(`Open Obligations Summary generated successfully at ${join(runDir, "open-obligations-summary.json")}`);
  console.log(`Run ID: ${summary.runId}`);
  console.log(`Source Verdict: ${summary.sourceVerdict}`);
  console.log(`Enforcement Mode: ${summary.enforcementMode}`);
  console.log(`Open Blocking Obligations: ${summary.openBlockingObligationCount}`);
  console.log(`Next Evidence Needed: ${summary.nextEvidenceNeeded.join(", ") || "none"}`);
  console.log(`Capacity Status: ${summary.scopeHints.capacityStatus}`);
}

async function main(): Promise<void> {
  const runDirArg = process.argv[2];

  if (!runDirArg) {
    throw new Error("Usage: npm run summary:open -- <runDir>");
  }

  await runSummaryOpenCli(runDirArg);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(`Error: ${(error as Error).message}`);
    process.exit(1);
  });
}
