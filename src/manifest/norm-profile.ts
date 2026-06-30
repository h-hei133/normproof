import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { RequiredWhen } from "../engine/proof/compiled-obligations.js";
import type { EvidenceAuthority } from "../contracts/base/types.js";

export const DEFAULT_NORM_PROFILE_ID = "software-completion-v0";

export type NormObligationTemplate = {
  id: string;
  title: string;
  type: string;
  severity: "blocking";
  requiredWhen: RequiredWhen;
  requiredEvidence: string[];
  closureId: string;
  requiredAuthority: EvidenceAuthority;
};

export type NormProfile = {
  id: string;
  version: string;
  name: string;
  description: string;
  obligationTemplates: NormObligationTemplate[];
};

export type LoadNormProfileOptions = {
  rootDir?: string;
};

const REQUIRED_WHEN_VALUES = new Set<RequiredWhen>([
  "always",
  "task.allowsMutation == true",
  "task.allowsMutation == false",
  "task.verification.commands.length > 0",
  "task.mode == read_only",
  "task.mode == controlled_mutation",
  "task.goal includes package.json scripts"
]);

function fail(path: string, message: string): never {
  throw new Error(`${path}: ${message}`);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, name: string, path: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail(path, `${name} must be a non-empty string`);
  }

  return value;
}

function parseRequiredEvidence(value: unknown, path: string, index: number): string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string" || entry.trim().length === 0)) {
    fail(path, `obligationTemplates[${index}].requiredEvidence must be an array of non-empty strings`);
  }

  return value;
}

function parseRequiredWhen(value: unknown, path: string, index: number): RequiredWhen {
  if (typeof value !== "string" || !REQUIRED_WHEN_VALUES.has(value as RequiredWhen)) {
    fail(path, `obligationTemplates[${index}].requiredWhen is not a supported built-in condition`);
  }

  return value as RequiredWhen;
}

function parseRequiredAuthority(value: unknown, path: string, index: number): EvidenceAuthority {
  const str = requiredString(value, `obligationTemplates[${index}].requiredAuthority`, path);
  if (str === "A0" || str === "A1" || str === "A2" || str === "A3" || str === "A4") {
    return str;
  }
  fail(path, `obligationTemplates[${index}].requiredAuthority must be A0, A1, A2, A3, or A4; got ${str}`);
}

function parseTemplate(value: unknown, path: string, index: number): NormObligationTemplate {
  if (!isObject(value)) {
    fail(path, `obligationTemplates[${index}] must be an object`);
  }

  const severity = requiredString(value.severity, `obligationTemplates[${index}].severity`, path);

  if (severity !== "blocking") {
    fail(path, `obligationTemplates[${index}].severity must be blocking`);
  }

  return {
    id: requiredString(value.id, `obligationTemplates[${index}].id`, path),
    title: requiredString(value.title, `obligationTemplates[${index}].title`, path),
    type: requiredString(value.type, `obligationTemplates[${index}].type`, path),
    severity,
    requiredWhen: parseRequiredWhen(value.requiredWhen, path, index),
    requiredEvidence: parseRequiredEvidence(value.requiredEvidence, path, index),
    closureId: requiredString(value.closureId, `obligationTemplates[${index}].closureId`, path),
    requiredAuthority: parseRequiredAuthority(value.requiredAuthority, path, index)
  };
}

export function parseNormProfile(text: string, path = "profile.json"): NormProfile {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch (error) {
    fail(path, `invalid JSON: ${(error as Error).message}`);
  }

  if (!isObject(parsed)) {
    fail(path, "profile must be a JSON object");
  }

  if (!Array.isArray(parsed.obligationTemplates)) {
    fail(path, "obligationTemplates must be an array");
  }

  return {
    id: requiredString(parsed.id, "id", path),
    version: requiredString(parsed.version, "version", path),
    name: requiredString(parsed.name, "name", path),
    description: requiredString(parsed.description, "description", path),
    obligationTemplates: parsed.obligationTemplates.map((template, index) =>
      parseTemplate(template, path, index)
    )
  };
}

export async function loadNormProfile(
  profileId = DEFAULT_NORM_PROFILE_ID,
  options: LoadNormProfileOptions = {}
): Promise<NormProfile> {
  const rootDir = options.rootDir ?? process.cwd();
  const path = join(rootDir, "norm-packs", profileId, "profile.json");
  const profile = parseNormProfile(await readFile(path, "utf8"), path);

  if (profile.id !== profileId) {
    fail(path, `profile id ${profile.id} does not match requested id ${profileId}`);
  }

  return profile;
}
