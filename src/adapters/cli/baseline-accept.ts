import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { WORKSPACE_CONFIG_DIR, WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { validateEvidenceManifest } from "../../contracts/sidecar/evidence-manifest-contracts.js";
import { collectEvidence } from "../sidecar-file/evidence-collector.js";

/**
 * Writes the workspace's accepted baseline: the quantities a later judgement compares against.
 *
 * This exists because a bound the repository chose is a different claim from a bound the pack author
 * guessed. A pack can say "no worse than you accepted" only if something recorded what was accepted,
 * and this is that recording — `normproof baseline accept`.
 *
 * **It records; it decides nothing.** Like the gates, this maps facts to a file. It produces no
 * verdict, closes no obligation, and cannot be reached from `judge`: accepting a baseline is a
 * deliberate act whose review surface is the diff it produces, so writing one as a side effect of
 * judging would remove the only place a human sees the number change.
 *
 * **It refuses on an incomplete read.** Every measurement it records comes from a collector that
 * reports failed reads with a typed cause, and any such failure aborts the write. Recording a failed
 * read as an absent measurement would make an unjudged workspace look like a perfect improvement over
 * itself — the coercion `AGENTS.md` forbids.
 */
export type BaselineAcceptResult =
  | { written: Record<string, number>; path: string }
  | { failure: string }
  | { declined: string };

/**
 * Runs `baseline accept` as a command: reports what was recorded, or why nothing was.
 *
 * The exit code separates three outcomes the operator acts on differently. Written is 0. A refusal
 * because a read failed is 1: the workspace has a problem to fix and the baseline is unchanged. A
 * decline because there is nothing to record is also 1, for the same reason `init` declines — a
 * script must not proceed believing a baseline now exists.
 */
export async function runBaselineAcceptCommand(
  argv: readonly string[],
  io: { stdout: { write(text: string): unknown }; stderr: { write(text: string): unknown } },
  cwd: string
): Promise<number> {
  if (argv.includes("--help") || argv.includes("-h")) {
    io.stdout.write(
      "normproof baseline accept — record the measurements a later judgement compares against\n\n" +
        "Reads the evidence this workspace declares and writes " +
        `${WORKSPACE_CONFIG_PATHS.baseline} with the quantities a \`baseline\` value term can read.\n` +
        "Produces no verdict and closes no obligation: it records what this workspace already has, so a\n" +
        "pack can say 'no worse than you accepted' instead of naming a number of its own.\n\n" +
        "Refuses, writing nothing, when any declared evidence could not be read.\n" +
        "Commit the file: it is part of the evidence a judgement reads.\n"
    );
    return 0;
  }

  const result = await runBaselineAccept({ workspaceRoot: cwd });

  if ("declined" in result) {
    io.stderr.write(`\nNo baseline was recorded: ${result.declined}.\n`);
    return 1;
  }
  if ("failure" in result) {
    io.stderr.write(`\nNo baseline was recorded: ${result.failure}.\n`);
    return 1;
  }

  for (const [field, value] of Object.entries(result.written)) {
    io.stdout.write(`recorded ${field}: ${value}\n`);
  }
  io.stdout.write(
    `\nWrote ${result.path}. Commit it: a judgement reads it as evidence, and a change to it is the\n` +
      "diff that says this workspace accepted a new state.\n"
  );
  return 0;
}

/**
 * Reads the declared evidence and projects the quantities a baseline records.
 *
 * The projection is deliberately narrow: only the facts the `baseline` value term can read are
 * recorded, so a baseline never carries a number no obligation can use. A field whose evidence entry
 * is not declared is simply absent rather than zero, and a declared entry that failed to read aborts
 * the whole write.
 */
export async function runBaselineAccept(input: { workspaceRoot: string }): Promise<BaselineAcceptResult> {
  const workspaceRoot = resolve(input.workspaceRoot);
  const configDir = join(workspaceRoot, WORKSPACE_CONFIG_DIR);
  const manifestPath = join(workspaceRoot, WORKSPACE_CONFIG_PATHS.evidenceManifest);

  let manifestText: string;
  try {
    manifestText = await readFile(manifestPath, "utf8");
  } catch {
    return { declined: `no ${WORKSPACE_CONFIG_PATHS.evidenceManifest} in this workspace; run 'normproof init' first` };
  }

  let manifest;
  try {
    manifest = validateEvidenceManifest(JSON.parse(manifestText));
  } catch (error) {
    return { failure: `${WORKSPACE_CONFIG_PATHS.evidenceManifest}: ${error instanceof Error ? error.message : String(error)}` };
  }

  const collected = await collectEvidence(manifest, configDir);

  // Every declared entry must have been read, with one exemption: a declared baseline is the file this
  // command exists to create, so on a workspace that has never accepted one its absence is the
  // starting condition rather than a failed read. Requiring it would make the first `accept` on a
  // generated workspace impossible, which is the chicken-and-egg this exemption resolves. The
  // exemption is scoped to `kind: "baseline"` alone — every measurement source must still read, or
  // the number recorded would be a hole dressed as a value.
  let declaredBaselineCount = 0;
  for (const entry of manifest.entries) {
    const pointer = collected.evidences[entry.id];
    if (entry.source.kind === "baseline") {
      declaredBaselineCount += 1;
      continue;
    }
    if (pointer === undefined) {
      return { failure: `evidence '${entry.id}' was not collected, so a baseline cannot be recorded` };
    }
    if (pointer.error !== undefined) {
      return { failure: `evidence '${entry.id}' could not be read (${pointer.error}); a baseline recording it would read as an improvement` };
    }
    if (!pointer.present) {
      return { failure: `evidence '${entry.id}' is not present, so a baseline cannot be recorded` };
    }
  }
  if (declaredBaselineCount > 1) {
    return { failure: `${declaredBaselineCount} baseline entries are declared; a workspace has one accepted state` };
  }

  // A source kind the `baseline` term cannot read is not an error: a workspace may declare evidence
  // for its other obligations. What matters is that each measurement recorded here was read.
  const written: Record<string, number> = {};

  const fileSet = manifest.entries.find((entry) => entry.source.kind === "file-set");
  if (fileSet !== undefined) {
    const listing = collected.fileSetListings[fileSet.id];
    if (listing === undefined) {
      return { failure: `evidence '${fileSet.id}' produced no listing, so sourceFileCount cannot be recorded` };
    }
    written.sourceFileCount = listing.split("\n").filter((line) => line.trim().length > 0).length;
  }

  const moduleGraph = manifest.entries.find((entry) => entry.source.kind === "module-graph");
  if (moduleGraph !== undefined) {
    const listing = collected.fileSetListings[moduleGraph.id];
    if (listing === undefined) {
      return { failure: `evidence '${moduleGraph.id}' produced no listing, so moduleEdgeCount cannot be recorded` };
    }
    // The graph's collected content is its edge list, so the count is edges, not modules. Counting
    // lines and calling them modules would record a number whose name misdescribes it — and a
    // baseline is read by obligations, so a mislabelled quantity becomes a mislabelled bound.
    written.moduleEdgeCount = listing.split("\n").filter((line) => line.trim().length > 0).length;
  }

  const moduleFunctions = manifest.entries.find((entry) => entry.source.kind === "module-functions");
  if (moduleFunctions !== undefined) {
    const listing = collected.fileSetListings[moduleFunctions.id];
    if (listing === undefined) {
      return { failure: `evidence '${moduleFunctions.id}' produced no listing, so declaredFunctionCount cannot be recorded` };
    }
    // The ceiling a `baseline` term supplies is per module, so the recorded number is the largest
    // count any single module currently declares. Recording the total would bound nothing: a
    // repository with a thousand small modules would get a ceiling of thousands and never fire.
    written.declaredFunctionCount = largestGroupSize(listing);
  }

  if (Object.keys(written).length === 0) {
    return {
      declined:
        "no evidence entry in this workspace declares a source kind a baseline can record; " +
        "add a file-set, module-graph, or module-functions entry to the manifest"
    };
  }

  const baselinePath = join(workspaceRoot, WORKSPACE_CONFIG_PATHS.baseline);
  await mkdir(dirname(baselinePath), { recursive: true });
  await writeFile(baselinePath, `${JSON.stringify(written, Object.keys(written).sort(), 2)}\n`, "utf8");

  return { written, path: WORKSPACE_CONFIG_PATHS.baseline };
}

/**
 * The largest member count any one group declares in a `group -> member` listing.
 *
 * This is the quantity a per-module ceiling compares against, so it is the only honest thing to
 * record for it. An empty listing yields 0, which the evaluator refuses to use as a ceiling rather
 * than treating as "no module may declare anything".
 */
function largestGroupSize(listing: string): number {
  const counts = new Map<string, number>();
  for (const line of listing.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    const separator = trimmed.lastIndexOf(" -> ");
    if (separator < 0) continue;
    const group = trimmed.slice(0, separator);
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  let largest = 0;
  for (const count of counts.values()) {
    if (count > largest) largest = count;
  }
  return largest;
}
