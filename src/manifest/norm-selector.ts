import type { NormPackRegistry } from "./norm-registry.js";

export type SelectorResult = {
  selectedId: string | null;
  reasonCode: "EXPLICIT_PROFILE" | "DETERMINISTIC_MATCH" | "NO_MATCH" | "AMBIGUOUS_MATCH";
  candidateIds: string[];
  warnings: string[];
};

export type SelectorMetadata = {
  normProfile?: string;
  domain?: string;
  mode?: string;
};

export function selectNormPack(
  metadata: SelectorMetadata,
  registry: NormPackRegistry
): SelectorResult {
  const warnings: string[] = [];

  // 1. Explicit taskManifest.normProfile takes precedence when present
  if (metadata.normProfile && metadata.normProfile.trim().length > 0) {
    const explicitId = metadata.normProfile.trim();
    const match = registry.entries.find((entry) => entry.id === explicitId);
    if (match) {
      return {
        selectedId: match.id,
        reasonCode: "EXPLICIT_PROFILE",
        candidateIds: [match.id],
        warnings
      };
    } else {
      warnings.push(`Explicit norm profile "${explicitId}" not found in registry`);
      return {
        selectedId: null,
        reasonCode: "NO_MATCH",
        candidateIds: [],
        warnings
      };
    }
  }

  // 2. If explicit normProfile is absent, choose from registry using domain and/or mode when available
  const domain = metadata.domain?.trim();
  const mode = metadata.mode?.trim();

  // If no metadata is available at all, return NO_MATCH
  if ((!domain || domain.length === 0) && (!mode || mode.length === 0)) {
    return {
      selectedId: null,
      reasonCode: "NO_MATCH",
      candidateIds: [],
      warnings
    };
  }

  let candidates = registry.entries;

  if (domain && domain.length > 0) {
    candidates = candidates.filter((entry) => entry.domain === domain);
  }

  if (mode && mode.length > 0) {
    candidates = candidates.filter((entry) => entry.supportedModes.includes(mode));
  }

  const candidateIds = candidates.map((entry) => entry.id);

  if (candidates.length === 1) {
    return {
      selectedId: candidates[0].id,
      reasonCode: "DETERMINISTIC_MATCH",
      candidateIds,
      warnings
    };
  }

  if (candidates.length > 1) {
    return {
      selectedId: null,
      reasonCode: "AMBIGUOUS_MATCH",
      candidateIds,
      warnings
    };
  }

  return {
    selectedId: null,
    reasonCode: "NO_MATCH",
    candidateIds: [],
    warnings
  };
}
