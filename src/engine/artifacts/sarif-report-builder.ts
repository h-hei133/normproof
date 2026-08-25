import type { OpenObligationsSummary } from "../../core/open-obligations-summary.js";
import type { Verdict } from "../../contracts/base/types.js";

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

/**
 * Extracts candidate file paths from reason text or evidence names.
 */
function extractLocations(reason: string, neededEvidence: readonly string[]): SarifLocation[] | undefined {
  const fileRegex = /\b(?:src|test|contracts|core|engine|manifest|policy|runtime|adapters|\.specify)\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*\.[A-Za-z0-9]+\b/g;
  const matches = [...new Set(reason.match(fileRegex) ?? [])];

  if (matches.length > 0) {
    return matches.map((uri) => ({
      physicalLocation: {
        artifactLocation: { uri }
      }
    }));
  }

  // Fallback to needed evidence if it resembles paths
  const pathEvidence = neededEvidence.filter((e) => e.includes("/") || e.endsWith(".md") || e.endsWith(".ts"));
  if (pathEvidence.length > 0) {
    return pathEvidence.map((uri) => ({
      physicalLocation: {
        artifactLocation: { uri }
      }
    }));
  }

  return undefined;
}

export function buildSarifReport(inputs: {
  summary: OpenObligationsSummary;
  verdict?: Verdict;
}): SarifLog {
  const { summary } = inputs;
  const rulesMap = new Map<string, SarifReportingDescriptor>();
  const results: SarifResult[] = [];

  const openObligations = summary.openBlockingObligations;

  for (const obligation of openObligations) {
    const level: SarifResult["level"] = obligation.blocking ? "error" : "warning";

    if (!rulesMap.has(obligation.obligationId)) {
      rulesMap.set(obligation.obligationId, {
        id: obligation.obligationId,
        shortDescription: { text: obligation.title },
        fullDescription: { text: obligation.title },
        defaultConfiguration: { level }
      });
    }

    const locations = extractLocations(obligation.reason, obligation.neededEvidence);

    results.push({
      ruleId: obligation.obligationId,
      level,
      message: { text: obligation.reason },
      ...(locations ? { locations } : {})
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

export function formatSarifReport(inputs: {
  summary: OpenObligationsSummary;
  verdict?: Verdict;
}): string {
  return `${JSON.stringify(buildSarifReport(inputs), null, 2)}\n`;
}
