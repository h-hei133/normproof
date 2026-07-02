import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseNormProfile } from "./norm-profile.js";

export type NormPackRegistryEntry = {
  id: string;
  domain: string;
  version: string;
  profilePath: string;
  supportedModes: string[];
  requiredEvidenceIds: string[];
  description: string;
};

export type NormPackRegistry = {
  version: string;
  entries: NormPackRegistryEntry[];
};

function fail(message: string): never {
  throw new Error(`Registry Validation Error: ${message}`);
}

function sortedUniqueUnion(arrs: string[]): string[] {
  return [...new Set(arrs)].sort();
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail(`${name} must be a non-empty string`);
  }
  return value;
}

function requireStringArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) {
    fail(`${name} must be an array`);
  }
  for (let i = 0; i < value.length; i++) {
    if (typeof value[i] !== "string" || value[i].trim().length === 0) {
      fail(`${name}[${i}] must be a non-empty string`);
    }
  }
  return value as string[];
}

export async function validateNormRegistry(
  data: unknown,
  rootDir = "."
): Promise<NormPackRegistry> {
  if (!isObject(data)) {
    fail("Registry data must be an object");
  }

  // Reject unknown fields at the root
  const rootKeys = Object.keys(data);
  const allowedRootKeys = ["version", "entries"];
  for (const key of rootKeys) {
    if (!allowedRootKeys.includes(key)) {
      fail(`Unknown root field "${key}"`);
    }
  }

  const version = requireString(data.version, "version");

  if (!Array.isArray(data.entries)) {
    fail("entries must be an array");
  }

  const seenIds = new Set<string>();
  const validatedEntries: NormPackRegistryEntry[] = [];

  const allowedEntryKeys = [
    "id",
    "domain",
    "version",
    "profilePath",
    "supportedModes",
    "requiredEvidenceIds",
    "description"
  ];

  for (let i = 0; i < data.entries.length; i++) {
    const rawEntry = data.entries[i];
    if (!isObject(rawEntry)) {
      fail(`Entry at index ${i} must be an object`);
    }

    // Reject unknown fields in the entry
    const entryKeys = Object.keys(rawEntry);
    for (const key of entryKeys) {
      if (!allowedEntryKeys.includes(key)) {
        fail(`Entry at index ${i} contains unknown field "${key}"`);
      }
    }

    const id = requireString(rawEntry.id, `entries[${i}].id`);
    const domain = requireString(rawEntry.domain, `entries[${i}].domain`);
    const entryVersion = requireString(rawEntry.version, `entries[${i}].version`);
    const profilePath = requireString(rawEntry.profilePath, `entries[${i}].profilePath`);
    const supportedModes = requireStringArray(rawEntry.supportedModes, `entries[${i}].supportedModes`);
    const requiredEvidenceIds = requireStringArray(rawEntry.requiredEvidenceIds, `entries[${i}].requiredEvidenceIds`);
    const description = requireString(rawEntry.description, `entries[${i}].description`);

    // Reject duplicate ids
    if (seenIds.has(id)) {
      fail(`Duplicate entry id "${id}" found`);
    }
    seenIds.add(id);

    // Reject missing profile files
    const fullPath = join(rootDir, profilePath);
    let profileContent: string;
    try {
      profileContent = await readFile(fullPath, "utf8");
    } catch (err) {
      fail(`Profile file not found at path "${profilePath}"`);
    }

    // Parse profile and reject profile id mismatch
    let profileId: string;
    let parsedProfile: ReturnType<typeof parseNormProfile> | null = null;
    try {
      parsedProfile = parseNormProfile(profileContent, profilePath);
      profileId = parsedProfile.id;
    } catch (err) {
      fail(`Failed to parse profile JSON for entry "${id}": ${(err as Error).message}`);
    }

    if (profileId !== id) {
      fail(`Profile id mismatch for entry "${id}": expected "${id}", got "${profileId}"`);
    }

    // Cross-check: registry requiredEvidenceIds must equal sorted unique
    // union of profile obligationTemplates requiredEvidence
    if (parsedProfile) {
      const expectedEvidenceIds = sortedUniqueUnion(
        parsedProfile.obligationTemplates.map((t) => t.requiredEvidence).flat()
      );
      const actual = [...requiredEvidenceIds];
      if (JSON.stringify(actual) !== JSON.stringify(expectedEvidenceIds)) {
        fail(
          `Entry "${id}" requiredEvidenceIds mismatch. ` +
          `Expected: [${expectedEvidenceIds.join(", ")}]. ` +
          `Got: [${actual.join(", ")}].`
        );
      }
    }

    validatedEntries.push({
      id,
      domain,
      version: entryVersion,
      profilePath,
      supportedModes,
      requiredEvidenceIds,
      description
    });
  }

  return {
    version,
    entries: validatedEntries
  };
}

export async function loadNormRegistry(rootDir = "."): Promise<NormPackRegistry> {
  const registryPath = join(rootDir, "norm-packs", "registry.json");
  let content: string;
  try {
    content = await readFile(registryPath, "utf8");
  } catch (err) {
    throw new Error(`Failed to read norm pack registry: ${(err as Error).message}`);
  }

  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch (err) {
    throw new Error(`Registry JSON is invalid: ${(err as Error).message}`);
  }

  return await validateNormRegistry(data, rootDir);
}
