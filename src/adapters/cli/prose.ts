import { chmod, link, lstat, mkdtemp, realpath, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { parseWriteRuleSetText } from "../../contracts/hooks/write-rule-contracts.js";
import { parseBaseline, type Baseline } from "../../contracts/proof/baseline.js";
import { EVIDENCE_MANIFEST_MAX_FILE_BYTES, parseEvidenceManifestText } from "../../contracts/sidecar/evidence-manifest-contracts.js";
import { validateSidecarCheckInput } from "../../contracts/sidecar/sidecar-contracts.js";
import { renderWorkspaceNormsToProse } from "../../engine/norm-prose-compiler.js";
import { loadNormProfile } from "../../manifest/norm-profile.js";
import { captureFile } from "../sidecar-file/capture.js";
import type { CliIo } from "./dispatch.js";
import { workspaceProfileRoot } from "./judge-argv.js";

const BEGIN = "<!-- normproof:begin -->";
const END = "<!-- normproof:end -->";
const GUIDANCE = "AGENTS.md";
const MAX_TEXT_BYTES = EVIDENCE_MANIFEST_MAX_FILE_BYTES;

async function workspaceText(root: string, path: string, optional = false, maxBytes = MAX_TEXT_BYTES): Promise<string | undefined> {
  const captured = await captureFile(root, path, maxBytes, { paths: [], sources: Object.create(null), limits: {} });
  if ("failure" in captured) {
    if (optional && captured.failure.startsWith("missing:")) return undefined;
    throw new Error(`${path}: ${captured.failure}`);
  }
  try { return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(captured.bytes); }
  catch { throw new Error(`${path} must contain valid UTF-8`); }
}

export async function compileWorkspaceProse(workspace: string): Promise<string> {
  const root = await realpath(workspace);
  const paths = WORKSPACE_CONFIG_PATHS;
  const input = validateSidecarCheckInput(parseJson((await workspaceText(root, paths.judgeInput))!, paths.judgeInput));
  if (Object.keys(input.evidences).length !== 0) throw new Error("pre-built evidence cannot be combined with an evidence manifest");
  const profile = await loadNormProfile(input.taskManifest?.normProfile, {
    rootDir: (await workspaceProfileRoot(root)) ?? undefined
  });
  const evidenceManifest = parseEvidenceManifestText((await workspaceText(root, paths.evidenceManifest))!);
  const rules = await workspaceText(root, paths.writeRules, true);
  const writeRules = rules === undefined ? undefined : parseWriteRuleSetText(rules);
  const baselines: Record<string, Baseline> = Object.create(null);
  const evidenceRoot = resolve(root, dirname(paths.evidenceManifest), evidenceManifest.workspace);

  async function readBaseline(baseDir: string, path: string, maxBytes?: number): Promise<Baseline | undefined> {
    const text = await workspaceText(baseDir, path, true, maxBytes);
    const result = text === undefined ? undefined : parseBaseline(parseJson(text, path));
    if (result !== undefined && result.status !== "ready") throw new Error(`${path}: ${result.failure}`);
    return result?.baseline;
  }

  for (const entry of evidenceManifest.entries) {
    if (entry.source.kind !== "baseline") continue;
    const baseline = await readBaseline(evidenceRoot, entry.source.path, evidenceManifest.maxFileBytes);
    if (baseline !== undefined) baselines[entry.id] = baseline;
  }
  const needsWriteBaseline = writeRules?.rules.some(rule => rule.kind === "moduleFunctionBaseline");
  const writeBaseline = needsWriteBaseline ? await readBaseline(root, paths.baseline) : undefined;
  return renderWorkspaceNormsToProse({ profile, writeRules, evidenceManifest, baselines, writeBaseline });
}

function parseJson(text: string, path: string): unknown {
  try { return JSON.parse(text); }
  catch { throw new Error(`${path} must contain valid JSON`); }
}

function managedText(original: string, prose: string): string {
  if (prose.includes(BEGIN) || prose.includes(END)) throw new Error("generated prose contains a reserved marker");
  const bom = original.startsWith("\uFEFF") ? "\uFEFF" : "";
  const text = original.slice(bom.length);
  const first = text.indexOf(BEGIN);
  const last = text.indexOf(END);
  const lineBreak = text.match(/\r?\n/)?.[0] ?? "\n";
  const block = [BEGIN, prose.trimEnd().replace(/\r?\n/g, lineBreak), END].join(lineBreak);
  if (first === -1 && last === -1) {
    const separation = text.length === 0 ? "" : text.endsWith(lineBreak + lineBreak) ? "" :
      text.endsWith(lineBreak) ? lineBreak : lineBreak + lineBreak;
    return bom + text + separation + block + lineBreak;
  }
  const atLineStart = (index: number) => index === 0 || text[index - 1] === "\n";
  const atLineEnd = (index: number) => index === text.length || /^\r?\n/.test(text.slice(index));
  if (first === -1 || last <= first || text.lastIndexOf(BEGIN) !== first || text.lastIndexOf(END) !== last ||
      !atLineStart(first) || !atLineStart(last) || !atLineEnd(first + BEGIN.length) || !atLineEnd(last + END.length)) {
    throw new Error("AGENTS.md must contain one ordered pair of standalone NormProof markers");
  }
  return bom + text.slice(0, first) + block + text.slice(last + END.length);
}

async function guidance(root: string) {
  const path = join(root, GUIDANCE);
  try {
    const info = await lstat(path);
    if (!info.isFile()) throw new Error("AGENTS.md must be an ordinary file");
    return { text: (await workspaceText(root, GUIDANCE))!, info };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { text: "", info: undefined };
    throw error;
  }
}

async function syncGuidance(root: string, before: Awaited<ReturnType<typeof guidance>>, text: string): Promise<void> {
  if (Buffer.byteLength(text) > MAX_TEXT_BYTES) throw new Error("updated AGENTS.md exceeds the text byte limit");
  const stage = await mkdtemp(join(root, ".normproof-prose-"));
  const pending = join(stage, GUIDANCE);
  const target = join(root, GUIDANCE);
  try {
    const info = before.info;
    await writeFile(pending, text, { flag: "wx", mode: info === undefined ? 0o644 : 0o600 });
    if (info !== undefined) await chmod(pending, info.mode & 0o777);
    if (info === undefined) {
      await link(pending, target);
    } else {
      const current = await guidance(root);
      if (current.text !== before.text || current.info?.ino !== info.ino || current.info.dev !== info.dev ||
          current.info.ctimeMs !== info.ctimeMs) throw new Error("AGENTS.md changed during synchronization");
      await rename(pending, target);
    }
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

export async function runProseCommand(argv: readonly string[], io: CliIo, cwd: string): Promise<number> {
  const [mode] = argv;
  if (argv.length === 1 && (mode === "--help" || mode === "-h")) {
    io.stdout.write("Usage: normproof prose [--check | --sync]\n\nCompile workspace norms. Check or update the managed block in AGENTS.md.\n");
    return 0;
  }
  if (argv.length > 1 || (mode !== undefined && mode !== "--check" && mode !== "--sync")) {
    io.stderr.write("Usage: normproof prose [--check | --sync]\n");
    return 1;
  }
  try {
    const root = await realpath(cwd);
    const prose = await compileWorkspaceProse(root);
    if (mode === undefined) {
      io.stdout.write(prose);
      return 0;
    }
    const before = await guidance(root);
    const after = managedText(before.text, prose);
    if (after === before.text) return 0;
    if (mode === "--check") {
      io.stderr.write("AGENTS.md has stale or missing workspace norms. Run 'normproof prose --sync'.\n");
      return 2;
    }
    await syncGuidance(root, before, after);
    return 0;
  } catch (error) {
    io.stderr.write(`normproof prose: ${error instanceof Error ? error.message : "workspace norms are unavailable"}\n`);
    return 1;
  }
}
