import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runSidecarCli, type RunSidecarCliOptions, type SidecarFormat } from "./run.js";

export {
  runSidecarCli,
  type RunSidecarCliOptions,
  type SidecarCliRunResult,
  type SidecarRunner
} from "./run.js";

const AUDIT_ARTIFACTS_FLAG = "--include-audit-artifacts";
const AUDIT_ARTIFACTS_ALIAS = "--with-audit-artifacts";
const EVIDENCE_MANIFEST_FLAG = "--evidence-manifest";
const FORMAT_FLAG = "--format";
const FAIL_ON_FLAG = "--fail-on";
const formats = ["default", "text", "github", "sarif", "junit"] as const satisfies readonly SidecarFormat[];

/**
 * The flags whose next argument is a value rather than a positional.
 *
 * Exported because a second parser needs it and must not restate it. `normproof judge` fills in this
 * entry's three positionals only when the caller supplied none, and it decided that by asking whether any
 * argument lacked a `--` prefix — which made the *value* of `--format sarif` look like a positional, so the
 * workspace configuration was never filled in and this entry answered with its usage text. Every
 * value-taking flag on the installed command was unreachable that way, `--format sarif` since it shipped.
 * One owner for the vocabulary is what keeps the two parsers from disagreeing again.
 */
export const SIDECAR_VALUE_FLAGS: ReadonlySet<string> = new Set([
  EVIDENCE_MANIFEST_FLAG,
  FORMAT_FLAG,
  FAIL_ON_FLAG
]);

const USAGE = `Usage: normproof judge [<sidecar-input.json> <output-dir>] [${EVIDENCE_MANIFEST_FLAG} <manifest.json>] [${AUDIT_ARTIFACTS_FLAG}] [${FORMAT_FLAG} <format>] [${FAIL_ON_FLAG} <severity>]

Exit policies:
  --fail-on blocking  Default: 0 for proven/partial; 2 for open or failed blocking obligations.
  --fail-on advisory  Also exit 2 for advisory gaps; does not change obligation severity or enforcement.
  Both policies: 1 = could not judge. Release gates must propagate both 1 and 2.
  Observation: a watch workflow that forces exit 0 records outcomes only; it is not a release gate.
  --format ${formats.join("|")} controls presentation and artifacts. Exit policies apply to every format.

Without positional paths, normproof judge uses the workspace configuration.
The sidecar:run entry requires both positional paths.`;

function parseArgs(args: string[]): {
  inputPath: string;
  outputDir: string;
  includeAuditArtifacts: boolean;
  evidenceManifestPath?: string;
  format?: SidecarFormat;
  failOn?: "blocking" | "advisory";
} {
  let includeAuditArtifacts = false;
  let evidenceManifestPath: string | undefined;
  let format: SidecarFormat | undefined;
  let failOn: "blocking" | "advisory" | undefined;
  const positional: string[] = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] as string;
    if (arg === AUDIT_ARTIFACTS_FLAG || arg === AUDIT_ARTIFACTS_ALIAS) {
      includeAuditArtifacts = true;
      continue;
    }
    if (arg === EVIDENCE_MANIFEST_FLAG) {
      const value = args[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`${EVIDENCE_MANIFEST_FLAG} requires a manifest path`);
      }
      evidenceManifestPath = value;
      index += 1;
      continue;
    }
    if (arg === FORMAT_FLAG) {
      const value = args[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`${FORMAT_FLAG} requires a format name (e.g. sarif)`);
      }
      format = formats.find(candidate => candidate === value);
      if (format === undefined) throw new Error(`unsupported output format, supported: ${formats.join(", ")}`);
      index += 1;
      continue;
    }
    if (arg === FAIL_ON_FLAG) {
      const value = args[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`${FAIL_ON_FLAG} requires a severity threshold (e.g. advisory)`);
      }
      if (value !== "blocking" && value !== "advisory") {
        throw new Error(`unsupported fail-on threshold '${value}', supported: blocking, advisory`);
      }
      failOn = value as "blocking" | "advisory";
      index += 1;
      continue;
    }
    positional.push(arg);
  }

  const [inputPath, outputDir, extra] = positional;
  if (!inputPath || !outputDir || extra !== undefined) {
    throw new Error(USAGE);
  }
  return {
    inputPath,
    outputDir,
    includeAuditArtifacts,
    ...(evidenceManifestPath !== undefined ? { evidenceManifestPath } : {}),
    ...(format !== undefined ? { format } : {}),
    ...(failOn !== undefined ? { failOn } : {})
  };
}

/**
 * Runs the sidecar entry from command-line arguments.
 *
 * `overrides` carries options a caller resolved that no argument expresses — the `normproof judge`
 * subcommand resolves the workspace's own pack root this way. Arguments still win where both could
 * speak, because a typed argument is an instruction and a resolved default is a convenience.
 */
export async function main(
  argv = process.argv.slice(2),
  overrides: Partial<Pick<RunSidecarCliOptions, "profileRootDir">> = {}
): Promise<void> {
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(USAGE);
    process.exitCode = 0;
    return;
  }
  try {
    const parsed = parseArgs(argv);
    const result = await runSidecarCli({ ...overrides, ...parsed });
    console.log(result.stdout ?? JSON.stringify(result.result, null, 2));
    process.exitCode = result.exitCode;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
