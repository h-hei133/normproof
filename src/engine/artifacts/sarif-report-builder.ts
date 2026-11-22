import type { OpenObligationsSummary } from "../../core/open-obligations-summary.js";
import type { Verdict } from "../../contracts/base/types.js";
import type { ProofGap } from "../../core/proof-gaps.js";
import { projectJudgementDiagnostics, type SourceLocation } from "./diagnostics.js";

/**
 * Static Analysis Results Interchange Format (SARIF) v2.1.0 builder.
 *
 * Converts NormProof judgement and open obligations into a standard SARIF JSON document
 * so CI pipelines (such as GitHub Code Scanning, GitLab SAST, Azure DevOps) can render
 * architectural gaps natively without parsing private artifact shapes.
 *
 * Specification: https://docs.oasis-open.org/sarif/sarif/v2.1.0/sarif-v2.1.0.html
 * Schema: https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json
 */

export const SARIF_SCHEMA = "https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json";
export const SARIF_VERSION = "2.1.0";
export const SARIF_TOOL_NAME = "NormProof";

export type SarifMessage = {
  text: string;
};

export type SarifArtifactLocation = {
  uri: string;
  uriBaseId?: string;
};

export type SarifPhysicalLocation = {
  artifactLocation: SarifArtifactLocation;
  region?: { startLine: number; startColumn: number };
};

export type SarifLocation = {
  physicalLocation: SarifPhysicalLocation;
};

export type SarifReportingDescriptor = {
  id: string;
  shortDescription: SarifMessage;
  fullDescription?: SarifMessage;
  defaultConfiguration?: {
    level: "error" | "warning" | "note" | "none";
  };
  help?: SarifMessage;
};

export type SarifResult = {
  ruleId: string;
  level: "error" | "warning" | "note" | "none";
  message: SarifMessage;
  locations?: SarifLocation[];
};

export type SarifRun = {
  tool: {
    driver: {
      name: string;
      rules: SarifReportingDescriptor[];
    };
  };
  results: SarifResult[];
};

export type SarifLog = {
  $schema: typeof SARIF_SCHEMA;
  version: typeof SARIF_VERSION;
  runs: [SarifRun];
};

type SarifInputs = {
  summary?: OpenObligationsSummary;
  verdict?: Verdict;
  proofGaps?: readonly ProofGap[];
  parseDiagnostics?: readonly SourceLocation[];
};

export function buildSarifReport(inputs: SarifInputs): SarifLog {
  const rulesMap = new Map<string, SarifReportingDescriptor>();
  const results: SarifResult[] = [];

  for (const { ruleId, title, severity: level, reason, paths, position } of projectJudgementDiagnostics(inputs).findings) {
    if (!rulesMap.has(ruleId)) {
      rulesMap.set(ruleId, {
        id: ruleId,
        shortDescription: { text: title },
        fullDescription: { text: title },
        defaultConfiguration: { level }
      });
    }
    const locations = paths.map(path => ({
      physicalLocation: {
        artifactLocation: { uri: path.split("/").map(encodeURIComponent).join("/") },
        ...(position ? { region: { startLine: position.line, startColumn: position.column } } : {})
      }
    }));
    results.push({
      ruleId,
      level,
      message: { text: reason },
      ...(locations.length > 0 ? { locations } : {})
    });
  }

  return {
    $schema: SARIF_SCHEMA,
    version: SARIF_VERSION,
    runs: [
      {
        tool: {
          driver: {
            name: SARIF_TOOL_NAME,
            rules: [...rulesMap.values()]
          }
        },
        results
      }
    ]
  };
}

export function formatSarifReport(inputs: SarifInputs): string {
  return `${JSON.stringify(buildSarifReport(inputs), null, 2)}\n`;
}
