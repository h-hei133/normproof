import { WORKSPACE_CONFIG_PATHS, workspaceProfilePath } from "../../contracts/base/workspace-config.js";
import type { NormProfile, NormObligationTemplate } from "../../manifest/norm-profile.js";
import type { EvidenceManifestEntry } from "../../contracts/sidecar/evidence-manifest-contracts.js";
import type { DetectedWorkspace } from "./detect-workspace.js";
/**
 * Renders a workspace's NormProof configuration from what detection observed.
 *
 * Pure: every input arrives as an argument and every output is text. Writing the files is the caller's
 * job, which keeps this module testable against a described workspace rather than a real one, and
 * keeps generation reviewable — a user can read what would be written before it is.
 *
 * The generated configuration is deliberately smaller than this repository's own. Each rule below is
 * grounded in a path detection confirmed exists; a rule whose subject was not observed is not written
 * at all. `docs/product-direction/product-line.md` Block 6 records why: a pack with five obligations
 * that hold is worth more than seventeen where eight name paths the project does not have.
 */

/** Identifier of the generated pack. One safe segment, as the profile loader requires. */
export const PACKAGED_PROFILE_ID = "software-structure-v0";

/**
 * Historical calibration value retained for callers. Generated obligations read the workspace's
 * accepted baseline; this value is neither a generated bound nor a resource limit.
 */
export const MODULE_FUNCTION_CEILING = 20;

export type GeneratedConfig = {
  files: Readonly<Record<string, string>>;
  notes: readonly string[];
  profile?: NormProfile;
};

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * The evidence a generated pack asserts over.
 *
 * Three entries at most, and every one is a pattern under a directory detection found. The module
 * graph is included only when the source extension is one the graph collector can scan — it reads
 * declared `import`/`export ... from` statements, so a Python or Go tree would yield an empty graph,
 * and an empty graph makes a cycle rule vacuously true. A rule that cannot fail is worse than an
 * absent one: it reports success it did not establish.
 */
const GRAPH_SCANNABLE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs"]);
const TEST_EXCLUDES = ["**/*.test.*", "**/*.spec.*", "**/test/**", "**/tests/**", "**/spec/**", "**/__tests__/**"];

type PlannedRule = {
  evidenceId: string;
  /** The manifest entry for this rule's evidence, when the rule introduces one. Several rules may share an evidence id; only the first declares it. */
  entry: EvidenceManifestEntry | undefined;
  template: NormObligationTemplate;
  write?: { kind: "noNewCycle" | "breakingExportImpact"; pattern: string }
    | { kind: "moduleFunctionBaseline"; pattern: string; exclude: readonly string[] };
};

function graphResolution({ workspacePackages, workspaceSourceCondition, tsconfigPath }: DetectedWorkspace) {
  return {
    ...(workspacePackages === undefined ? {} : { workspacePackages }),
    ...(workspaceSourceCondition === undefined ? {} : { workspaceSourceCondition }),
    ...(tsconfigPath === undefined ? {} : { tsconfigPath })
  };
}

function packageSourcePattern(roots: readonly string[]): string {
  const prefix: string[] = [];
  const segments = roots.map(root => root.split("/"));
  for (const [index, segment] of (segments[0] ?? []).entries()) {
    if (!segment || !segments.every(path => path[index] === segment)) break;
    prefix.push(segment);
  }
  return [...prefix, "**", "*.{ts,tsx}"].join("/");
}

function plannedRules(detected: DetectedWorkspace): {
  rules: readonly PlannedRule[];
  /**
   * Evidence an obligation reads but which no rule introduces.
   *
   * A baseline is the case: it is declared so a rule can compare against it, but it is not itself a
   * rule's subject. Borrowing a rule's `entry` slot to declare it would emit an obligation whose
   * template is a placeholder, and a placeholder obligation is one the judge would have to evaluate.
   */
  standaloneEntries: readonly EvidenceManifestEntry[];
  notes: readonly string[];
} {
  const rules: PlannedRule[] = [];
  const standaloneEntries: EvidenceManifestEntry[] = [];
  const notes: string[] = [];
  if (detected.hasSpecify) {
    rules.push({
      evidenceId: "specify_constitution",
      entry: {
        id: "specify_constitution",
        source: { kind: "file", path: ".specify/memory/constitution.md" }
      },
      template: {
        id: "specify_constitution_declared",
        title: "Project constitution is declared at .specify/memory/constitution.md",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["specify_constitution"],
        requiredAuthority: "A0",
        expression: { kind: "present", evidenceId: "specify_constitution" },
        repair: "Declare project principles at .specify/memory/constitution.md."
      }
    });
    notes.push("Spec-kit detected (.specify/ present): constitution presence obligation written against .specify/memory/constitution.md.");
  }

  const { sourceRoot, sourceExtension, sourceLayers, packageRoots } = detected;
  if (detected.discoveryFailure !== undefined) {
    notes.push(`Workspace discovery failed (${detected.discoveryFailure}). Correct the declaration and run init again.`);
    return { rules: [], standaloneEntries, notes };
  }
  if (detected.tsconfigAliasesUnavailable) {
    notes.push("External tsconfig preset detected. tsconfig path aliases were not enabled.");
  }
  if (sourceRoot === undefined && packageRoots === undefined) {
    notes.push("No source directory recognized (looked for src, lib, app, source, packages). No structural obligations were generated.");
    return { rules, standaloneEntries, notes };
  }
  if (sourceExtension === undefined) {
    notes.push("Could not determine a supported source extension. No structural obligations were generated.");
    return { rules, standaloneEntries, notes };
  }
  const pattern = packageRoots ? packageSourcePattern(packageRoots)
    : `${sourceRoot}/**/*${detected.mixedTypeScript ? ".{ts,tsx}" : sourceExtension}`;
  if (packageRoots) notes.push(`Discovered ${packageRoots.length} declared packages. Source graph scope is ${pattern}.`);

  if (detected.sourceScanTruncated) {
    notes.push("Source detection was bounded by its entry ceiling. Its file count is a partial observation, not a quality bound or an accepted baseline.");
  }

  if (GRAPH_SCANNABLE_EXTENSIONS.has(sourceExtension)) {
    rules.push({
      evidenceId: "source_module_graph",
      entry: { id: "source_module_graph", source: { kind: "module-graph", pattern, checkExports: true, ...graphResolution(detected) } },
      write: { kind: "noNewCycle", pattern },
      template: {
        id: "source_graph_is_acyclic",
        title: "No runtime dependency cycle among source modules",
        severity: "advisory",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["source_module_graph"],
        requiredAuthority: "A0",
        expression: { kind: "acyclic", evidenceId: "source_module_graph" },
        repair: "Remove a value dependency along the reported cycle. Use a type-only import where only types are needed."
      }
    });
    // Advisory, matching repository-engineering-v0: all three repositories observed in the 2026-08-26
    // user-path study carry cycles, so a blocking first verdict on every unfamiliar codebase is a wall
    // rather than a finding. The shipped pack made this choice for the same reason.
    notes.push(`Cycle freedom written against the module graph of ${pattern} (advisory — most real codebases carry cycles; CI still fails on them, but the first verdict is not a refusal).`);
    rules.push({
      evidenceId: "source_module_graph",
      entry: undefined,
      write: { kind: "breakingExportImpact", pattern },
      template: {
        id: "source_graph_has_no_unresolved_specifiers",
        title: "Module imports and referenced exports resolve within the declared source graph",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["source_module_graph"],
        requiredAuthority: "A0",
        expression: { kind: "none", evidenceId: "source_module_graph", matches: "unresolved: */**" },
        repair: "Fix unresolved module paths and update affected consumers when changing a referenced export."
      }
    });
    notes.push("Unresolved module paths and referenced exports are blocking in judge. A proposed export change can advise on affected consumers.");

    rules.push({
      evidenceId: "source_module_functions",
      entry: { id: "source_module_functions", source: { kind: "module-functions", pattern, exclude: TEST_EXCLUDES } },
      write: { kind: "moduleFunctionBaseline", pattern, exclude: TEST_EXCLUDES },
      template: {
        id: "declared_functions_within_module_ceiling",
        title: "Production modules stay within their function ceilings",
        severity: "advisory",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["source_module_functions", "structure_baseline"],
        requiredAuthority: "A0",
        expression: {
          kind: "groupSizeUnder",
          evidenceId: "source_module_functions",
          ceiling: { kind: "baseline", evidenceId: "structure_baseline" },
          onEmpty: "unsatisfied"
        },
        repair: `Split ${packageRoots ? "workspace" : sourceRoot} modules that exceed their function ceilings. Accept intended growth explicitly with 'normproof baseline accept'.`
      }
    });
    notes.push(
      `Module function ceilings use the larger of the seed (initially 20) and the count in ${WORKSPACE_CONFIG_PATHS.baseline}. Test files and directories are excluded from function counts.`
    );
  } else {
    notes.push(`Module graph skipped: ${sourceExtension} imports are not scannable, so a cycle rule could not fail and was not written.`);
  }

  if (packageRoots) {
    notes.push("Specify any dependency direction in the norm profile using your architectural policy.");
  } else if (sourceLayers.length < 2) {
    notes.push(`Dependency direction skipped: ${sourceRoot}/ has ${sourceLayers.length === 0 ? "no" : "one"} subdirectory, so there is no layer boundary to state.`);
  } else {
    notes.push(`Dependency direction NOT generated. Detected layers under ${sourceRoot}/: ${sourceLayers.join(", ")}. Which may depend on which is a decision about your architecture, not something a generator can observe — add a noDependency obligation to ${workspaceProfilePath(PACKAGED_PROFILE_ID)} to state it.`);
  }

  // The baseline is declared exactly when the obligation that reads it is written, so a workspace
  // whose generator emitted the ceiling rule always carries the evidence that rule requires. Declaring
  // it unconditionally would hand a workspace an entry no obligation reads.
  if (GRAPH_SCANNABLE_EXTENSIONS.has(sourceExtension)) {
    standaloneEntries.push({
      id: "structure_baseline",
      source: { kind: "baseline", path: WORKSPACE_CONFIG_PATHS.baseline }
    });
  }

  return { rules, standaloneEntries, notes };
}

function writeRules(planned: readonly PlannedRule[], detected: DetectedWorkspace) {
  const rules = planned.flatMap(({ write, template }) => write && template.repair
    ? [{ ...write, id: template.id, message: template.repair }]
    : []);
  const graphPattern = rules.find(rule => rule.kind === "noNewCycle")?.pattern;
  return { version: "0.2.0", ...(graphPattern === undefined ? {} : { graphPattern, ...graphResolution(detected) }), rules };
}

/**
 * The hook configuration a user pastes into their host.
 *
 * Printed rather than written: a host's configuration file belongs to the host, may be shared across
 * projects, and silently editing it is the kind of action `AGENTS.md` requires confirmation for. One
 * manual step is the honest boundary.
 */
export type InitHost = "codex" | "claude" | "cheers";

export function renderHookConfig(command: string, host?: InitHost, artifactSha256?: string): string {
  if (host === "codex") return [
    "[[hooks.PreToolUse]]",
    "[[hooks.PreToolUse.hooks]]",
    'type = "command"',
    `command = ${JSON.stringify(`${command} gate write`)}`,
    "timeout = 15",
    "",
    "[[hooks.Stop]]",
    "[[hooks.Stop.hooks]]",
    'type = "command"',
    `command = ${JSON.stringify(`${command} gate stop`)}`,
    "timeout = 20",
    ""
  ].join("\n");
  const matcher = "^(?:Write|Edit|MultiEdit|NotebookEdit)$";
  if (host === "cheers") {
    if (!artifactSha256 || !/^[a-f0-9]{64}$/.test(artifactSha256)) throw new Error("Installed command digest is required.");
    const artifact = { version: 1, path: "node_modules/normproof/dist/adapters/cli/normproof.js",
      sha256: artifactSha256, nodeFloor: "20.3.0" };
    return json({ hooks: {
      PreToolUse: [{ matcher, hooks: [{ writeGate: { ...artifact, protocolVersion: 2, workerProtocol: 1 }, timeoutMs: 15000 }] }],
      Stop: [{ hooks: [{ completionGate: artifact, timeoutMs: 20000 }] }]
    } });
  }
  const timeout = host === "claude" ? { timeout: 20 } : { timeoutMs: 20000 };
  return json({
    hooks: {
      PreToolUse: [
        {
          matcher,
          hooks: [{ type: "command", command: `${command} gate write` }]
        }
      ],
      Stop: [
        { hooks: [{ type: "command", command: `${command} gate stop`, ...timeout }] }
      ]
    }
  });
}

export function generateConfig(input: {
  detected: DetectedWorkspace;
  taskId: string;
}): GeneratedConfig {
  const planned = plannedRules(input.detected);
  const { rules, standaloneEntries } = planned;
  const notes = [...planned.notes];

  // A manifest with no entries is rejected by the judge, so writing one would hand the user a
  // configuration whose only outcome is an error on the very next command. Declining names what was
  // missing instead, which is a state the user can act on.
  if (rules.length === 0) {
    return { files: Object.freeze({}), notes };
  }
  const writes = writeRules(rules, input.detected);
  notes.push(writes.rules.length > 0
    ? "Write rules check new runtime cycles, export impact, and module function ceilings. Run 'normproof baseline accept' to establish the function baseline."
    : "No write rules apply to the detected sources. The write gate remains not_configured.");
  const manifest = {
    version: "0.1.0",
    workspace: "..",
    entries: [
      ...rules.map((rule) => rule.entry).filter((entry): entry is EvidenceManifestEntry => entry !== undefined),
      ...standaloneEntries
    ]
  };

  const profile = {
    id: PACKAGED_PROFILE_ID,
    version: "0",
    name: "Software structure",
    description: "Structural norms generated for this workspace. Every obligation names a path detected in it.",
    obligationTemplates: rules.map((rule) => rule.template)
  };

  const judgeInput = {
    runId: input.taskId,
    taskText: "Judge this workspace against its declared structural norms.",
    taskAllowsMutation: false,
    evidences: {},
    taskManifest: {
      version: "0.5",
      taskId: input.taskId,
      normProfile: PACKAGED_PROFILE_ID,
      mode: "read_only",
      goal: "Judge this workspace against its declared structural norms.",
      workspace: ".",
      allowsMutation: false,
      verification: { required: false, commands: [] }
    }
  };

  return {
    files: Object.freeze({
      [WORKSPACE_CONFIG_PATHS.evidenceManifest]: json(manifest),
      [workspaceProfilePath(PACKAGED_PROFILE_ID)]: json(profile),
      [WORKSPACE_CONFIG_PATHS.judgeInput]: json(judgeInput),
      [WORKSPACE_CONFIG_PATHS.writeRules]: json(writes),
      [WORKSPACE_CONFIG_PATHS.ignore]: "/out/\n/cache/\n"
    }),
    notes,
    profile
  };
}
