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

type PlannedRule = {
  evidenceId: string;
  entry: EvidenceManifestEntry;
  template: NormObligationTemplate;
};

function plannedRules(detected: DetectedWorkspace): {
  rules: readonly PlannedRule[];
  notes: readonly string[];
} {
  const rules: PlannedRule[] = [];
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

  const { sourceRoot, sourceExtension, sourceLayers } = detected;
  if (sourceRoot === undefined) {
    notes.push("No source directory recognized (looked for src, lib, app, source, packages). No structural obligations were generated.");
    return { rules, notes };
  }
  if (sourceExtension === undefined) {
    notes.push(`Could not determine the predominant file type under ${sourceRoot}/. No structural obligations were generated.`);
    return { rules, notes };
  }
  const pattern = `${sourceRoot}/**/*${sourceExtension}`;

  // Volume ceiling. The one rule that needs no layer vocabulary and no graph, and the one whose
  // relationship to architectural smells is directly measured — decision D4 records r=0.94 between
  // total lines and smell count, which is why a ceiling is the crude proxy that presses on it.
  rules.push({
    evidenceId: "source_files",
    entry: { id: "source_files", source: { kind: "file-set", pattern } },
    template: {
      id: "source_volume_within_ceiling",
      title: `${sourceRoot} stays within its declared file ceiling`,
      severity: "advisory",
      requiredWhen: { kind: "always" },
      requiredEvidence: ["source_files"],
      requiredAuthority: "A0",
      expression: {
        kind: "compare",
        left: { kind: "count", evidenceId: "source_files" },
        operator: "<=",
        right: { kind: "literal", value: 400 }
      },
      repair: `Raise the ceiling in ${workspaceProfilePath(PACKAGED_PROFILE_ID)} if this count is intended, or split ${sourceRoot} into modules with narrower responsibilities.`
    }
  });
  notes.push(`Volume ceiling written against ${pattern} at 400 files (advisory — adjust it to your project).`);

  if (GRAPH_SCANNABLE_EXTENSIONS.has(sourceExtension)) {
    rules.push({
      evidenceId: "source_module_graph",
      entry: { id: "source_module_graph", source: { kind: "module-graph", pattern } },
      template: {
        id: "source_graph_is_acyclic",
        title: "No dependency cycle among source modules",
        severity: "blocking",
        requiredWhen: { kind: "always" },
        requiredEvidence: ["source_module_graph"],
        requiredAuthority: "A0",
        expression: { kind: "acyclic", evidenceId: "source_module_graph" },
        repair: "Break the cycle by moving the shared type or helper into a module both sides may depend on."
      }
    });
    notes.push(`Cycle freedom written against the module graph of ${pattern}.`);
  } else {
    notes.push(`Module graph skipped: ${sourceExtension} imports are not scannable, so a cycle rule could not fail and was not written.`);
  }

  if (sourceLayers.length < 2) {
    notes.push(`Dependency direction skipped: ${sourceRoot}/ has ${sourceLayers.length === 0 ? "no" : "one"} subdirectory, so there is no layer boundary to state.`);
  } else {
    notes.push(`Dependency direction NOT generated. Detected layers under ${sourceRoot}/: ${sourceLayers.join(", ")}. Which may depend on which is a decision about your architecture, not something a generator can observe — add a noDependency obligation to ${workspaceProfilePath(PACKAGED_PROFILE_ID)} to state it.`);
  }
  return { rules, notes };
}

/**
 * Write rules for the fast gate.
 *
 * Only the classes decidable from the proposed write alone, which is what makes the gate affordable —
 * see `src/contracts/hooks/write-rule-contracts.ts`. A ceiling and filename discipline qualify;
 * anything needing the rest of the workspace stays with the judge.
 */
function writeRules(detected: DetectedWorkspace): Record<string, unknown> {
  const rules: Record<string, unknown>[] = [];
  const { sourceRoot, sourceExtension } = detected;

  if (sourceRoot !== undefined && sourceExtension !== undefined) {
    rules.push({
      kind: "filenameTokens",
      id: "filenames_carry_no_phase_labels",
      message: "Name the file for what it does, not for when it was written. A version or phase label in a filename outlives the phase.",
      tokens: ["-v2", "-v3", "-new", "-old", "-temp", "-tmp", "-copy", "-final", "-mvp", "-phase"],
      pattern: `${sourceRoot}/**/*${sourceExtension}`
    });
  }

  return { version: "0.1.0", rules };
}

/**
 * The hook configuration a user pastes into their host.
 *
 * Printed rather than written: a host's configuration file belongs to the host, may be shared across
 * projects, and silently editing it is the kind of action `AGENTS.md` requires confirmation for. One
 * manual step is the honest boundary.
 */
export function renderHookConfig(command: string): string {
  return json({
    hooks: {
      PreToolUse: [
        {
          matcher: "Write|Edit|MultiEdit",
          hooks: [{ type: "command", command: `${command} gate write` }]
        }
      ],
      Stop: [
        {
          hooks: [{ type: "command", command: `${command} gate stop` }]
        }
      ]
    }
  });
}

export function generateConfig(input: {
  detected: DetectedWorkspace;
  taskId: string;
}): GeneratedConfig {
  const { rules, notes } = plannedRules(input.detected);

  // A manifest with no entries is rejected by the judge, so writing one would hand the user a
  // configuration whose only outcome is an error on the very next command. Declining names what was
  // missing instead, which is a state the user can act on.
  if (rules.length === 0) {
    return { files: Object.freeze({}), notes };
  }

  const manifest = {
    version: "0.1.0",
    workspace: "..",
    entries: rules.map((rule) => rule.entry)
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
      [WORKSPACE_CONFIG_PATHS.writeRules]: json(writeRules(input.detected))
    }),
    notes,
    profile
  };
}
