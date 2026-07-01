import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  LEDGER_V0_8_SCHEMA_ID,
  LEDGER_V0_8_SCHEMA_VERSION,
  validateLedgerText,
  validateEnforcementText,
  validateRepairPlanText,
  validateVerificationRunsText,
  validateOpenObligationsSummaryText
} from "../../../contracts/artifacts/artifact-contracts.js";
import { validationResult, type ArtifactValidationResult } from "../../../utils/schema-validation.js";

async function readOptionalText(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return undefined;
  }
}

async function main(): Promise<void> {
  const runDirArg = process.argv[2];

  if (!runDirArg) {
    throw new Error("Usage: validate-artifacts.ts <runDir>");
  }

  const runDir = resolve(runDirArg);
  const evidenceDir = join(runDir, "evidence");
  const ledgerText = await readOptionalText(join(runDir, "ledger.json"));
  const verificationRunsText = await readOptionalText(join(evidenceDir, "verification-runs.json"));
  const repairPlanText = await readOptionalText(join(runDir, "repair-plan.json"));
  const enforcementText = await readOptionalText(join(runDir, "enforcement.json"));
  const summaryText = await readOptionalText(join(runDir, "open-obligations-summary.json"));
  const results: ArtifactValidationResult[] = [
    ...(verificationRunsText !== undefined ? [validateVerificationRunsText(verificationRunsText)] : []),
    ...(repairPlanText !== undefined ? [validateRepairPlanText(repairPlanText)] : []),
    ...(enforcementText !== undefined ? [validateEnforcementText(enforcementText)] : []),
    ...(summaryText !== undefined ? [validateOpenObligationsSummaryText(summaryText)] : []),
    ledgerText !== undefined
      ? validateLedgerText(ledgerText)
      : validationResult("ledger.json", LEDGER_V0_8_SCHEMA_ID, LEDGER_V0_8_SCHEMA_VERSION, [
          "artifact is missing."
        ])
  ];
  const status = results.every((result) => result.status === "pass") ? "pass" : "fail";

  console.log(
    JSON.stringify(
      {
        runDir,
        status,
        results
      },
      null,
      2
    )
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
