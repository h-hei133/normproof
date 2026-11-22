import { createHash } from "node:crypto";
import type { Stats } from "node:fs";
import { lstat, open, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { RequiredWhen } from "../engine/proof/compiled-obligations.js";
import type { EvidenceAuthority } from "../contracts/base/types.js";
import {
  obligationExpressionEvidenceIds,
  validateApplicabilityExpression,
  validateObligationExpression,
  type ObligationExpression
} from "../contracts/proof/obligation-expression.js";

export const DEFAULT_NORM_PROFILE_ID = "software-completion-v0";

/**
 * Obligation severity.
 *
 * `blocking` obligations decide the verdict: an open one makes a run not proven. `advisory`
 * obligations are reported without blocking, so a run whose blocking obligations all hold but which
 * carries open advisory obligations is `partial` rather than `not_proven`.
 *
 * The advisory tier is what lets a norm land while it stabilizes. Without it every rule is
 * all-or-nothing and an author leaves a rule out entirely rather than shipping it as a diagnostic.
 */
export type NormObligationSeverity = "blocking" | "advisory";

export const NORM_OBLIGATION_SEVERITIES: readonly NormObligationSeverity[] = ["blocking", "advisory"];

/**
 * One obligation, as written in a norm pack.
 *
 * Two forms are supported during the migration to a declarative language:
 *
 * - `closureId` names a rule compiled into the engine. This is the original form. Every rule it can
 *   express costs TypeScript, which is the constraint Block 3 exists to remove.
 * - `expression` states the rule declaratively. This is the target form; adding a rule in it is
 *   authoring rather than engineering.
 *
 * Exactly one must be given. A template carrying both would have two owners for the same decision.
 */
export type NormObligationTemplate = {
  id: string;
  title: string;
  severity: NormObligationSeverity;
  requiredWhen: RequiredWhen;
  requiredEvidence: string[];
  /** A rule compiled into the engine. Mutually exclusive with `expression`. */
  closureId?: string;
  /** A rule stated declaratively. Mutually exclusive with `closureId`. */
  expression?: ObligationExpression;
  requiredAuthority: EvidenceAuthority;
  repair?: string;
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

export type LoadedNormProfileSource = {
  profile: NormProfile;
  sourceSelector: string;
  sourceFingerprint: string;
  sourceIdentity: string;
};

export const MAX_NORM_PROFILE_SOURCE_BYTES = 512 * 1024;

const SAFE_PROFILE_ID = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;
const DEFAULT_PROFILE_RESOURCE_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const COMPATIBLE_DECLARED_PROFILE_IDS: Readonly<Record<string, string>> = Object.freeze({
  "data-analysis-v0": "data-analysis/v0",
  "paper-writing-v0": "paper-writing/v0"
});

/**
 * The named conditions a pack may still write instead of an expression.
 *
 * Each is a shorthand for the expression beside it. They exist because they read better in a pack
 * than the equivalent tree and because six of them were already in use; they are not a second
 * mechanism, since compilation goes through the same evaluator either way.
 *
 * `task.goal includes package.json scripts` is deliberately absent. It was the seventh literal, used
 * by one obligation in one pack, and it matched prose in the goal — switching a rule on how a task
 * was phrased rather than on what the task is. Block 3 removed it rather than translating it.
 */
const NAMED_REQUIRED_WHEN: Readonly<Record<string, RequiredWhen>> = Object.freeze({
  "always": { kind: "always" },
  "task.allowsMutation == true": {
    kind: "compare",
    left: { kind: "task", fact: "allowsMutation" },
    operator: "==",
    right: { kind: "literal", value: true }
  },
  "task.allowsMutation == false": {
    kind: "compare",
    left: { kind: "task", fact: "allowsMutation" },
    operator: "==",
    right: { kind: "literal", value: false }
  },
  "task.verification.commands.length > 0": {
    kind: "compare",
    left: { kind: "task", fact: "verificationCommandCount" },
    operator: ">",
    right: { kind: "literal", value: 0 }
  },
  "task.mode == read_only": {
    kind: "compare",
    left: { kind: "task", fact: "mode" },
    operator: "==",
    right: { kind: "literal", value: "read_only" }
  },
  "task.mode == controlled_mutation": {
    kind: "compare",
    left: { kind: "task", fact: "mode" },
    operator: "==",
    right: { kind: "literal", value: "controlled_mutation" }
  }
});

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
  const label = `obligationTemplates[${index}].requiredWhen`;

  if (typeof value === "string") {
    const named = NAMED_REQUIRED_WHEN[value];
    if (named === undefined) {
      fail(path, `${label} is not a supported built-in condition: ${value}`);
    }
    return named;
  }

  try {
    return validateApplicabilityExpression(value, label);
  } catch (error: unknown) {
    fail(path, error instanceof Error ? error.message : String(error));
  }
}

function parseRequiredAuthority(value: unknown, path: string, index: number): EvidenceAuthority {
  const str = requiredString(value, `obligationTemplates[${index}].requiredAuthority`, path);
  if (str === "A0" || str === "A1" || str === "A2" || str === "A3" || str === "A4") {
    return str;
  }
  fail(path, `obligationTemplates[${index}].requiredAuthority must be A0, A1, A2, A3, or A4; got ${str}`);
}

function parseSeverity(value: unknown, path: string, index: number): NormObligationSeverity {
  const severity = requiredString(value, `obligationTemplates[${index}].severity`, path);
  if (severity !== "blocking" && severity !== "advisory") {
    fail(path, `obligationTemplates[${index}].severity must be blocking or advisory; got ${severity}`);
  }
  return severity;
}

function parseTemplate(value: unknown, path: string, index: number): NormObligationTemplate {
  if (!isObject(value)) {
    fail(path, `obligationTemplates[${index}] must be an object`);
  }

  // Deliberately not enforced here: "a blocking obligation may not rest on A3 or A4 evidence".
  // `AGENTS.md` says A3 and A4 must not *replace* A0 or A1 for a blocking obligation, which is
  // narrower than forbidding them outright. `final_answer_exists` blocks on A4 legitimately — the
  // only possible evidence that a host answered is the answer itself, and README states an A4 claim
  // can prove that a host answered while proving nothing about completion.
  //
  // Separating "asserts the claim artifact exists" from "asserts the work is done" is not
  // expressible in this format, so the rule cannot be stated correctly yet. It is recorded as a
  // language requirement in docs/product-direction/norm-language.md instead of approximated here.

  const label = `obligationTemplates[${index}]`;
  const hasClosureId = value.closureId !== undefined;
  const hasExpression = value.expression !== undefined;

  // Exactly one rule form. Both would give the same decision two owners; neither states no rule.
  if (hasClosureId && hasExpression) {
    fail(path, `${label} must declare either closureId or expression, not both`);
  }
  if (!hasClosureId && !hasExpression) {
    fail(path, `${label} must declare either closureId or expression`);
  }

  let expression: ObligationExpression | undefined;
  if (hasExpression) {
    try {
      expression = validateObligationExpression(value.expression, `${label}.expression`);
    } catch (error) {
      fail(path, error instanceof Error ? error.message : String(error));
    }
  }

  const declaredEvidence = parseRequiredEvidence(value.requiredEvidence, path, index);

  // An expression may only read evidence the template declares. Otherwise a pack could assert over
  // a fact the run never collected, and the obligation's evidence binding would not describe what
  // the rule actually consulted.
  if (expression !== undefined) {
    const declared = new Set(declaredEvidence);
    for (const evidenceId of obligationExpressionEvidenceIds(expression)) {
      if (!declared.has(evidenceId)) {
        fail(path, `${label}.expression reads ${evidenceId}, which is not in requiredEvidence`);
      }
    }
  }

  return {
    id: requiredString(value.id, `${label}.id`, path),
    title: requiredString(value.title, `${label}.title`, path),
    severity: parseSeverity(value.severity, path, index),
    requiredWhen: parseRequiredWhen(value.requiredWhen, path, index),
    requiredEvidence: declaredEvidence,
    ...(hasClosureId ? { closureId: requiredString(value.closureId, `${label}.closureId`, path) } : {}),
    ...(expression !== undefined ? { expression } : {}),
    requiredAuthority: parseRequiredAuthority(value.requiredAuthority, path, index),
    ...(value.repair !== undefined ? { repair: requiredString(value.repair, `${label}.repair`, path) } : {})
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

function contained(root: string, candidate: string): boolean {
  const relation = relative(root, candidate);
  return relation === "" || (
    relation !== ".."
    && !relation.startsWith(`..${sep}`)
    && !isAbsolute(relation)
  );
}

function sameFile(left: Stats, right: Stats): boolean {
  return left.isFile()
    && right.isFile()
    && left.dev === right.dev
    && left.ino === right.ino
    && left.size === right.size
    && left.mtimeMs === right.mtimeMs
    && left.ctimeMs === right.ctimeMs;
}

export async function loadNormProfileSource(
  profileId = DEFAULT_NORM_PROFILE_ID,
  options: LoadNormProfileOptions = {}
): Promise<LoadedNormProfileSource> {
  if (!SAFE_PROFILE_ID.test(profileId) || profileId === "." || profileId === "..") {
    throw new Error("norm profile identifier must be one safe segment");
  }
  const rootDir = resolve(options.rootDir ?? DEFAULT_PROFILE_RESOURCE_ROOT);
  const canonicalProjectRoot = await realpath(rootDir);
  const normPacksPath = resolve(rootDir, "norm-packs");
  const canonicalNormPacksRoot = await realpath(normPacksPath);
  if (!contained(canonicalProjectRoot, canonicalNormPacksRoot)) {
    throw new Error("canonical norm-packs root is not physically contained in the project root");
  }
  const sourcePath = resolve(normPacksPath, profileId, "profile.json");
  if (!contained(normPacksPath, sourcePath)) {
    throw new Error("norm profile source is not lexically contained in the canonical root");
  }
  const sourcePathInfo = await lstat(sourcePath);
  if (!sourcePathInfo.isFile()) {
    throw new Error("norm profile source must be an ordinary file");
  }
  const canonicalSourcePath = await realpath(sourcePath);
  if (!contained(canonicalNormPacksRoot, canonicalSourcePath)) {
    throw new Error("norm profile source is not physically contained in the canonical root");
  }
  const sourceIdentity = `norm-packs/${relative(
    canonicalNormPacksRoot,
    canonicalSourcePath
  ).replaceAll("\\", "/")}`;
  const handle = await open(sourcePath, "r");
  try {
    const before = await handle.stat();
    if (!before.isFile()) {
      throw new Error("norm profile source must be an ordinary file");
    }
    if (before.size > MAX_NORM_PROFILE_SOURCE_BYTES) {
      throw new Error(`norm profile source exceeds the ${MAX_NORM_PROFILE_SOURCE_BYTES} byte limit`);
    }
    const bytes = await handle.readFile();
    const after = await handle.stat();
    if (!sameFile(before, after) || bytes.byteLength !== before.size) {
      throw new Error("norm profile source changed during the bounded read");
    }
    const currentCanonicalSourcePath = await realpath(sourcePath);
    const currentPathInfo = await lstat(sourcePath);
    if (
      currentCanonicalSourcePath !== canonicalSourcePath
      || !currentPathInfo.isFile()
      || currentPathInfo.dev !== before.dev
      || currentPathInfo.ino !== before.ino
    ) {
      throw new Error("norm profile source identity changed during the bounded read");
    }
    const profile = parseNormProfile(bytes.toString("utf8"), sourceIdentity);
    const expectedDeclaredId = COMPATIBLE_DECLARED_PROFILE_IDS[profileId] ?? profileId;
    if (profile.id !== expectedDeclaredId) {
      fail(sourceIdentity, `profile id ${profile.id} does not match requested id ${profileId}`);
    }
    return {
      profile,
      sourceSelector: profileId,
      sourceFingerprint: createHash("sha256").update(bytes).digest("hex"),
      sourceIdentity
    };
  } finally {
    await handle.close();
  }
}

export async function confirmNormProfileSource(input: {
  sourceSelector: string;
  profileId: string;
  sourceFingerprint: string;
  sourceIdentity: string;
  rootDir?: string;
}): Promise<boolean> {
  try {
    const loaded = await loadNormProfileSource(input.sourceSelector, { rootDir: input.rootDir });
    return loaded.profile.id === input.profileId
      && loaded.sourceFingerprint === input.sourceFingerprint
      && loaded.sourceIdentity === input.sourceIdentity;
  } catch {
    return false;
  }
}

export async function loadNormProfile(
  profileId = DEFAULT_NORM_PROFILE_ID,
  options: LoadNormProfileOptions = {}
): Promise<NormProfile> {
  return (await loadNormProfileSource(profileId, options)).profile;
}
