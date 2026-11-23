import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { constants as fsConstants } from "node:fs";
import {
  access,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile
} from "node:fs/promises";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { finished } from "node:stream/promises";
import { pathToFileURL } from "node:url";

export const repositoryRoot = process.cwd();
export const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const deadlineMs = 30_000;
export const externalCommandDeadlineMs = 120_000;
const reapDeadlineMs = 5_000;

export type ExitStatus = Readonly<{ code: number | null; signal: NodeJS.Signals | null }>;
export type PackFile = Readonly<{ path: string; size: number; mode: number }>;
export type PackRecord = Readonly<{
  filename: string;
  files: readonly PackFile[];
  entryCount: number;
}>;

/**
 * The one file in the archive that is executable, and the one command the package declares.
 *
 * Named once because five assertions turn on it — archive membership, its mode in the pack record, its
 * mode in the tar listing, its mode once extracted, and the `bin` entry pointing at it. When those
 * carried separate literals, changing the packaged command meant finding all five.
 */
const installedExecutablePath = "dist/adapters/cli/normproof.js";
/** The command name a consumer invokes, as it appears in `node_modules/.bin`. */
const installedCommandName = "normproof";

const activeProcesses = new Set<InstalledProcess>();
const externalWorkspaces = new Set<string>();

function contained(root: string, candidate: string): boolean {
  const path = relative(resolve(root), resolve(candidate));
  return path === "" || (!path.startsWith(`..${sep}`) && path !== ".." && !path.startsWith(sep));
}

async function command(
  executable: string,
  args: readonly string[],
  input: { cwd: string; env?: NodeJS.ProcessEnv; maxBuffer?: number; timeoutMs?: number }
): Promise<{ stdout: string; stderr: string }> {
  const child = new InstalledProcess(
    executable,
    args,
    input.cwd,
    input.env ?? process.env,
    input.maxBuffer ?? 16 * 1024 * 1024
  );
  const status = await child.wait(input.timeoutMs ?? externalCommandDeadlineMs);
  if (status.code !== 0 || status.signal !== null) {
    throw new Error(
      `command failed: ${executable}; status=${JSON.stringify(status)}; stdout=${child.stdout()}; stderr=${child.stderr()}`
    );
  }
  return { stdout: child.stdout(), stderr: child.stderr() };
}

async function gitStatus(): Promise<string> {
  return (await command("git", ["status", "--porcelain=v1", "--untracked-files=all"], {
    cwd: repositoryRoot
  })).stdout;
}

async function filesBelow(root: string): Promise<string[]> {
  const result: string[] = [];
  async function visit(directory: string): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) await visit(path);
      else if (entry.isFile()) result.push(relative(root, path).split(sep).join("/"));
    }
  }
  await visit(root);
  return result.sort();
}

export function parsePackRecord(stdout: string): PackRecord {
  const cleaned = stdout
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "")
    .replaceAll("\r", "");
  const start = cleaned.indexOf("{");
  const arrayStart = cleaned.indexOf("[");
  const jsonStart = start < 0 ? arrayStart : arrayStart < 0 ? start : Math.min(start, arrayStart);
  if (jsonStart < 0) throw new Error(`npm pack did not emit JSON: ${stdout}`);
  const objectEnd = cleaned.lastIndexOf("}");
  const arrayEnd = cleaned.lastIndexOf("]");
  const jsonEnd = Math.max(objectEnd, arrayEnd);
  if (jsonEnd < jsonStart) throw new Error("npm pack JSON output is incomplete");
  const parsed = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1)) as unknown;
  const candidate = Array.isArray(parsed)
    ? parsed[0]
    : typeof parsed === "object" && parsed !== null && "filename" in parsed
      ? parsed
      : typeof parsed === "object" && parsed !== null
        ? Object.values(parsed)[0]
        : undefined;
  if (
    typeof candidate !== "object" || candidate === null
    || !("filename" in candidate) || typeof candidate.filename !== "string"
    || !("files" in candidate) || !Array.isArray(candidate.files)
  ) throw new Error("npm pack JSON record is invalid");
  return candidate as PackRecord;
}

export async function createAndInspectArchive(root: string, npmEnvironment: NodeJS.ProcessEnv): Promise<{
  archivePath: string;
  extractedPackage: string;
  record: PackRecord;
}> {
  await command(npmCommand, ["run", "build"], { cwd: repositoryRoot, env: npmEnvironment });
  const archiveRoot = join(root, "archive");
  await mkdir(archiveRoot);
  const quotedArchiveRoot = `'${archiveRoot.replaceAll("'", `'"'"'`)}'`;
  const packed = await command("script", [
    "-qefc",
    `npm pack --json --ignore-scripts --pack-destination ${quotedArchiveRoot}`,
    "/dev/null"
  ], { cwd: repositoryRoot, env: npmEnvironment, maxBuffer: 32 * 1024 * 1024 });
  const record = parsePackRecord(`${packed.stdout}\n${packed.stderr}`);
  const archivePath = join(archiveRoot, record.filename);
  assert.equal(contained(archiveRoot, archivePath), true);
  await access(archivePath, fsConstants.R_OK);

  const archivePaths = record.files.map(({ path }) => path);
  assert.equal(new Set(archivePaths).size, archivePaths.length, "archive file paths must be unique");
  for (const path of archivePaths) {
    assert.equal(path.startsWith("/") || path.includes("\\"), false, `unsafe archive path: ${path}`);
    assert.equal(path.split("/").includes(".."), false, `traversing archive path: ${path}`);
    assert.match(path, /^(LICENSE|README\.md|package\.json|dist\/.*\.js|norm-packs\/[^/]+\/profile\.json)$/);
    assert.doesNotMatch(path, /(^|\/)(test|fixtures|benchmark|coverage|\.cache)(\/|$)/i);
    assert.doesNotMatch(path, /\.(?:ts|tsx|map|tgz|log)$/i);
    assert.doesNotMatch(path, /(^|\/)(?:\.env|\.DS_Store|npm-debug\.log|node_modules)(\/|$)/);
  }
  assert.deepEqual(
    [...new Set(archivePaths.map((path) => path.split("/")[0]))].sort(),
    ["LICENSE", "README.md", "dist", "norm-packs", "package.json"]
  );
  assert.equal(archivePaths.includes(installedExecutablePath), true);
  assert.equal(archivePaths.includes("package.json"), true);
  // Every entry a host or a hook invokes must ship compiled. An entry shipping only as TypeScript is
  // run through `tsx`, which measured ~380 ms of cold start per invocation — affordable for a command
  // a person types and not affordable for a gate the host fires on a tool call.
  for (const requiredEntry of [
    "dist/adapters/sidecar-file/cli.js",
    "dist/adapters/completion-gate/hook.js",
    "dist/adapters/write-gate/hook.js"
  ]) {
    assert.equal(
      archivePaths.includes(requiredEntry),
      true,
      `archive is missing an invoked entry: ${requiredEntry}`
    );
  }
  // The retired transport must not ship. `np` was the terminal supervisor's entry, and its local
  // control endpoint, publication store, and PTY backend reached the consumer with it.
  for (const retired of archivePaths) {
    assert.doesNotMatch(retired, /^dist\/adapters\/cli-supervisor\//, `retired transport shipped: ${retired}`);
  }

  const requiredResources = (await filesBelow(join(repositoryRoot, "norm-packs")))
    .filter((path) => path.endsWith("/profile.json"))
    .map((path) => `norm-packs/${path}`);
  assert.deepEqual(
    archivePaths.filter((path) => path.startsWith("norm-packs/")).sort(),
    requiredResources
  );

  const executable = record.files.find(({ path }) => path === installedExecutablePath);
  assert.equal(executable?.mode, 0o755, "archive executable target must be mode 0755");
  for (const file of record.files) {
    if (file.path === installedExecutablePath) continue;
    assert.equal(file.mode, 0o644, `unexpected archive file mode for ${file.path}`);
  }

  const listed = (await command("tar", ["-tzf", archivePath], { cwd: root })).stdout
    .split("\n")
    .filter(Boolean);
  assert.equal(new Set(listed).size, listed.length, "tar entries must be unique");
  for (const path of listed) {
    assert.equal(path.startsWith("package/"), true, `unexpected tar root: ${path}`);
    assert.equal(path.split("/").includes(".."), false, `unsafe tar entry: ${path}`);
  }
  const verboseEntries = (await command("tar", ["-tvzf", archivePath], { cwd: root })).stdout
    .split("\n")
    .filter(Boolean);
  const tarFilePaths: string[] = [];
  for (const entry of verboseEntries) {
    const fields = entry.trim().split(/\s+/);
    const mode = fields[0];
    const tarPath = fields.at(-1);
    assert.ok(mode);
    assert.ok(tarPath);
    assert.match(mode, /^[d-][rwx-]{9}$/, `unsupported tar entry type or mode: ${entry}`);
    assert.equal(tarPath.startsWith("package/"), true, `unexpected tar root: ${tarPath}`);
    if (mode.startsWith("d")) continue;
    const packagePath = tarPath.slice("package/".length);
    tarFilePaths.push(packagePath);
    assert.equal(
      mode,
      packagePath === installedExecutablePath ? "-rwxr-xr-x" : "-rw-r--r--",
      `unexpected tar file mode: ${packagePath}`
    );
  }
  assert.deepEqual(tarFilePaths.sort(), [...archivePaths].sort());

  const extractedRoot = join(root, "extracted");
  await mkdir(extractedRoot);
  await command("tar", ["-xzf", archivePath, "-C", extractedRoot, "--no-same-owner"], { cwd: root });
  const extractedPackage = await realpath(join(extractedRoot, "package"));
  for (const path of archivePaths) {
    const extracted = await realpath(join(extractedPackage, path));
    assert.equal(contained(extractedPackage, extracted), true, `extracted path escaped: ${path}`);
  }
  for (const path of archivePaths) {
    const extracted = await lstat(join(extractedPackage, path));
    assert.equal(extracted.isFile(), true, `archive entry is not a regular file: ${path}`);
    assert.equal(
      extracted.mode & 0o777,
      path === installedExecutablePath ? 0o755 : 0o644,
      `unexpected extracted file mode: ${path}`
    );
  }
  const metadata = JSON.parse(await readFile(join(extractedPackage, "package.json"), "utf8")) as {
    private?: unknown;
    exports?: unknown;
    bin?: unknown;
    dependencies?: unknown;
  };
  assert.equal(Object.hasOwn(metadata, "private"), false);
  assert.deepEqual(metadata.exports, {});
  assert.deepEqual(metadata.bin, { normproof: `./${installedExecutablePath}` });
  // The mandatory syntax parser is pinned; native terminal packages remain in devDependencies.
  assert.deepEqual(metadata.dependencies, { typescript: "5.9.3", yaml: "2.8.3" });
  return { archivePath, extractedPackage, record };
}

export class InstalledProcess {
  readonly child: ChildProcessWithoutNullStreams;
  #stdout = "";
  #stderr = "";
  #closed = false;
  #close: Promise<ExitStatus>;
  #resolveClose!: (status: ExitStatus) => void;
  #spawnError: Error | null = null;
  #stdoutFinished: Promise<void>;
  #stderrFinished: Promise<void>;
  #maxBuffer: number;

  constructor(
    executable: string,
    args: readonly string[],
    cwd: string,
    environment: NodeJS.ProcessEnv,
    maxBuffer = 16 * 1024 * 1024
  ) {
    this.#maxBuffer = maxBuffer;
    this.child = spawn(executable, [...args], {
      cwd,
      env: environment,
      detached: true,
      stdio: ["pipe", "pipe", "pipe"]
    });
    activeProcesses.add(this);
    this.#close = new Promise((resolveClose) => { this.#resolveClose = resolveClose; });
    this.child.stdout.setEncoding("utf8");
    this.child.stderr.setEncoding("utf8");
    this.child.stdout.on("data", this.#onStdout);
    this.child.stderr.on("data", this.#onStderr);
    this.#stdoutFinished = finished(this.child.stdout, { cleanup: true }).catch(() => undefined);
    this.#stderrFinished = finished(this.child.stderr, { cleanup: true }).catch(() => undefined);
    this.child.once("error", this.#onError);
    this.child.once("close", this.#onClose);
  }

  stdout(): string { return this.#stdout; }
  stderr(): string { return this.#stderr; }

  async wait(timeoutMs = deadlineMs): Promise<ExitStatus> {
    const status = await this.#bounded(this.#close, timeoutMs, "installed command exit").catch(async (error) => {
      await this.reap();
      throw new Error(`${String(error)}; stdout=${this.#stdout}; stderr=${this.#stderr}`);
    });
    if (!await this.#groupExitsWithin(reapDeadlineMs)) {
      await this.reap();
      throw new Error(`process group remained after leader close; stdout=${this.#stdout}; stderr=${this.#stderr}`);
    }
    await Promise.all([this.#stdoutFinished, this.#stderrFinished]);
    this.#cleanup();
    if (this.#spawnError !== null) throw this.#spawnError;
    return status;
  }

  async waitForText(expected: string, timeoutMs = deadlineMs): Promise<void> {
    const started = Date.now();
    while (!this.#stdout.includes(expected) && !this.#stderr.includes(expected)) {
      if (this.#closed) {
        throw new Error(`installed command closed before ${expected}; stdout=${this.#stdout}; stderr=${this.#stderr}`);
      }
      if (Date.now() - started >= timeoutMs) {
        await this.reap();
        throw new Error(`installed command did not emit ${expected}; stdout=${this.#stdout}; stderr=${this.#stderr}`);
      }
      await new Promise((resolveWait) => setTimeout(resolveWait, 20));
    }
  }

  async reap(): Promise<void> {
    if (!this.#closed || this.#groupExists()) this.#signalGroup("SIGTERM");
    let settled = await this.#settlesWithin(reapDeadlineMs);
    if (!settled) {
      this.#signalGroup("SIGKILL");
      settled = await this.#settlesWithin(reapDeadlineMs);
    }
    if (!settled) {
      throw new Error(`process group settlement was not observed; stdout=${this.#stdout}; stderr=${this.#stderr}`);
    }
    await Promise.all([this.#stdoutFinished, this.#stderrFinished]);
    this.#cleanup();
  }

  #bounded<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
    return new Promise((resolveBounded, reject) => {
      const timer = setTimeout(() => reject(new Error(`${label} exceeded ${timeoutMs}ms`)), timeoutMs);
      promise.then(
        (value) => { clearTimeout(timer); resolveBounded(value); },
        (error) => { clearTimeout(timer); reject(error); }
      );
    });
  }

  async #settlesWithin(timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (!this.#closed || this.#groupExists()) {
      if (Date.now() >= deadline) return false;
      await new Promise((resolveWait) => setTimeout(resolveWait, 20));
    }
    return true;
  }

  async #groupExitsWithin(timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (this.#groupExists()) {
      if (Date.now() >= deadline) return false;
      await new Promise((resolveWait) => setTimeout(resolveWait, 20));
    }
    return true;
  }

  #groupExists(): boolean {
    const pid = this.child.pid;
    if (pid === undefined) return false;
    try {
      process.kill(-pid, 0);
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ESRCH") return false;
      throw error;
    }
  }

  #signalGroup(signal: NodeJS.Signals): void {
    const pid = this.child.pid;
    if (pid === undefined) return;
    try {
      process.kill(-pid, signal);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
    }
  }

  #cleanup(): void {
    if (!this.#closed) return;
    this.child.stdin.destroy();
    this.child.stdout.destroy();
    this.child.stderr.destroy();
    this.child.stdin.removeAllListeners();
    this.child.stdout.removeAllListeners();
    this.child.stderr.removeAllListeners();
    this.child.removeAllListeners();
    activeProcesses.delete(this);
  }

  #appendOutput(current: string, chunk: string, stream: "stdout" | "stderr"): string {
    const combined = Buffer.from(`${current}${chunk}`);
    if (combined.byteLength <= this.#maxBuffer) return combined.toString("utf8");
    if (this.#spawnError === null) {
      this.#spawnError = new Error(`${stream} exceeded ${this.#maxBuffer} retained bytes`);
      this.#signalGroup("SIGTERM");
    }
    return combined.subarray(0, this.#maxBuffer).toString("utf8");
  }

  #onStdout = (chunk: string): void => { this.#stdout = this.#appendOutput(this.#stdout, chunk, "stdout"); };
  #onStderr = (chunk: string): void => { this.#stderr = this.#appendOutput(this.#stderr, chunk, "stderr"); };
  #onError = (error: Error): void => { this.#spawnError = error; };
  #onClose = (code: number | null, signal: NodeJS.Signals | null): void => {
    this.#closed = true;
    this.#resolveClose({ code, signal });
  };
}

export async function installArchive(
  root: string,
  archivePath: string,
  npmEnvironment: NodeJS.ProcessEnv
): Promise<{ bin: string; consumerRoot: string; packageRoot: string }> {
  const consumerRoot = join(root, "consumer install 雪");
  await mkdir(consumerRoot);
  await writeFile(join(consumerRoot, "package.json"), `${JSON.stringify({
    private: true,
    type: "module"
  }, null, 2)}\n`);
  await command(npmCommand, [
    "install",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    "--package-lock=false",
    "--omit=dev",
    archivePath
  ], { cwd: consumerRoot, env: npmEnvironment });
  const packageRoot = join(consumerRoot, "node_modules", "normproof");
  const bin = join(
    consumerRoot,
    "node_modules",
    ".bin",
    process.platform === "win32" ? `${installedCommandName}.cmd` : installedCommandName
  );
  await access(bin, fsConstants.X_OK);
  const metadata = JSON.parse(await readFile(join(packageRoot, "package.json"), "utf8")) as {
    dependencies?: unknown;
  };
  // Verify the mandatory parser in the isolated production-only consumer.
  const parser = JSON.parse(await readFile(join(consumerRoot, "node_modules/typescript/package.json"), "utf8"));
  assert.equal(parser.version, "5.9.3");
  const workspaceParser = JSON.parse(await readFile(join(consumerRoot, "node_modules/yaml/package.json"), "utf8"));
  assert.equal(workspaceParser.version, "2.8.3");
  assert.deepEqual(metadata.dependencies, { typescript: "5.9.3", yaml: "2.8.3" });
  for (const dependency of ["tsx", "vitest", "@types/node", "@lydell"]) {
    await assert.rejects(
      access(join(consumerRoot, "node_modules", dependency)),
      `consumer install pulled in ${dependency}`
    );
  }
  return { bin, consumerRoot, packageRoot };
}

async function verifyForbiddenImports(consumerRoot: string): Promise<void> {
  // `exports: {}` closes every subpath, so these fail even though the files ship. That is the point:
  // the package is an executable surface, not a library, and a consumer reaching into `dist/` would
  // bind to internals that carry no compatibility promise.
  for (const specifier of [
    "normproof",
    "normproof/package.json",
    `normproof/${installedExecutablePath}`,
    "normproof/dist/adapters/sidecar-file/cli.js",
    "normproof/dist/adapters/write-gate/hook.js",
    "normproof/dist/engine/proof/norm-engine.js"
  ]) {
    const child = new InstalledProcess(process.execPath, [
      "--input-type=module",
      "--eval",
      `await import(${JSON.stringify(specifier)})`
    ], consumerRoot, { ...process.env });
    const status = await child.wait();
    assert.notEqual(status.code, 0, `forbidden import succeeded: ${specifier}`);
    assert.match(child.stderr(), /ERR_PACKAGE_PATH_NOT_EXPORTED/);
  }
}

/**
 * The installed command, exercised the way a consumer would.
 *
 * `docs/product-direction/product-thesis.md` names a user who configures nothing, and every step below
 * is one that user takes: ask what the command does, generate a configuration, judge, and let a host
 * gate a write. None of it may require a path typed by hand, and none of it runs from this repository —
 * the workspaces are built outside both the repository and the consumer's own install, because a
 * generator that works only where NormProof's own files are present is not a generator.
 *
 * What replaced what: this function previously drove `np attach` and `np control`, the terminal
 * supervisor whose transport D2 retired. Its installed surface, its PTY acceptance, and its publication
 * acceptance were retired with the `bin` entry rather than left asserting a command the package no
 * longer ships.
 */
async function verifyInstalledCommands(input: {
  root: string;
  bin: string;
  environment: NodeJS.ProcessEnv;
}): Promise<string[]> {
  const scenarios: string[] = [];

  /** Runs the installed command. Stdin is always closed: the gate tiers read it and would otherwise wait. */
  const run = async (
    cwd: string,
    args: readonly string[],
    stdin = ""
  ): Promise<{ code: number | null; stdout: string; stderr: string }> => {
    const child = new InstalledProcess(input.bin, args, cwd, input.environment);
    child.child.stdin.end(stdin);
    const status = await child.wait();
    assert.equal(status.signal, null, `installed command was signalled: ${args.join(" ")}`);
    return { code: status.code, stdout: child.stdout(), stderr: child.stderr() };
  };

  const foreign = async (name: string, files: Record<string, string>): Promise<string> => {
    const workspaceRoot = join(input.root, name);
    externalWorkspaces.add(workspaceRoot);
    for (const [relativePath, contents] of Object.entries(files)) {
      const absolutePath = join(workspaceRoot, relativePath);
      await mkdir(dirname(absolutePath), { recursive: true });
      await writeFile(absolutePath, contents, "utf8");
    }
    return workspaceRoot;
  };

  const help = await run(input.root, ["--help"]);
  assert.equal(help.code, 0);
  for (const advertised of [
    "normproof init",
    "normproof judge",
    "normproof gate write",
    "normproof gate stop"
  ]) {
    assert.ok(help.stdout.includes(advertised), `help omits ${advertised}: ${help.stdout}`);
  }
  // The retired transport must not be advertised by the command that replaced it.
  assert.doesNotMatch(help.stdout, /\battach\b|\bcontrol\b|\bhandoff\b/);
  scenarios.push("installed_help");

  const version = await run(input.root, ["--version"]);
  assert.equal(version.code, 0);
  assert.match(version.stdout.trim(), /^\d+\.\d+\.\d+/);
  scenarios.push("installed_version");

  // A typo must not exit 0. A host hook reads a zero exit as permission to proceed, so a mistyped gate
  // command that succeeded would be a silent allow in the one place this project promises not to have one.
  const unknown = await run(input.root, ["jugde"]);
  assert.notEqual(unknown.code, 0, "unknown subcommand exited 0");
  assert.match(unknown.stderr, /unknown command 'jugde'/);
  const missingTier = await run(input.root, ["gate"]);
  assert.notEqual(missingTier.code, 0, "gate without a tier exited 0");
  scenarios.push("installed_unknown_command_denied");

  const sourceFiles = {
    "lib/api/handler.ts": `import { /* ${"binding ".repeat(80)} */ format } from '../shared/format.js';\nexport const handle = format;\n`,
    "lib/shared/format.ts": "export function format<T>(value: T): T { return value; }\n",
    "package.json": "{\"name\":\"consumer-workspace\",\"private\":true}\n"
  };

  // Judging before configuring is "could not judge", never "not proven". A check runner has to tell an
  // unproven workspace from a judge that never reached a decision, so the two must not share a code.
  const unconfigured = await foreign("unconfigured workspace 雪", sourceFiles);
  const withoutConfig = await run(unconfigured, ["judge"]);
  assert.equal(withoutConfig.code, 1, `expected could-not-judge; stderr=${withoutConfig.stderr}`);
  assert.match(withoutConfig.stderr, /normproof init/);
  scenarios.push("installed_judge_without_configuration");

  const clean = await foreign("clean workspace 雪", sourceFiles);
  const initialized = await run(clean, ["init"]);
  assert.equal(initialized.code, 0, `init failed: ${initialized.stderr}`);
  for (const generated of [
    ".normproof/evidence-manifest.json",
    ".normproof/judge-input.json",
    ".normproof/write-rules.json",
    ".normproof/.gitignore",
    ".normproof/norm-packs/software-structure-v0/profile.json"
  ]) {
    assert.ok(initialized.stdout.includes(`created  ${generated}`), `init did not create ${generated}: ${initialized.stdout}`);
    await access(join(clean, generated), fsConstants.R_OK);
  }
  // The hook wiring is printed for the user to paste. A host's configuration file belongs to the host,
  // may be shared across projects, and writing it unasked is the class of action that needs consent.
  assert.match(initialized.stdout, /PreToolUse/);
  assert.match(initialized.stdout, /normproof gate write/);
  assert.match(initialized.stdout, /normproof baseline accept\n  normproof prose --sync\n  normproof judge/);
  for (const hostConfig of [".claude", ".codex", ".claude.json", "settings.json"]) {
    await assert.rejects(access(join(clean, hostConfig)), `init wrote a host configuration: ${hostConfig}`);
  }
  scenarios.push("installed_init_generates_configuration");

  const acceptance = await run(clean, ["baseline", "accept", "--json"]);
  assert.equal(acceptance.code, 0, acceptance.stderr);
  assert.equal(JSON.parse(acceptance.stdout).version, 2);
  const acceptedBytes = await readFile(join(clean, ".normproof/baseline.json"), "utf8");
  const acceptedBaseline = JSON.parse(acceptedBytes);
  assert.equal(acceptedBaseline.moduleFunctionSeed, 20);
  assert.deepEqual(acceptedBaseline.moduleFunctionCeilings, {
    "lib/api/handler.ts": 0, "lib/shared/format.ts": 1
  });
  const acceptedAgain = await run(clean, ["baseline", "accept", "--json"]);
  assert.equal(acceptedAgain.code, 0);
  assert.equal(JSON.parse(acceptedAgain.stdout).status, "replayed");
  assert.equal(await readFile(join(clean, ".normproof/baseline.json"), "utf8"), acceptedBytes);
  scenarios.push("installed_baseline_accept_and_replay");

  const judged = await run(clean, ["judge"]);
  assert.equal(judged.code, 0, `judge did not reach a clean verdict: ${judged.stdout}${judged.stderr}`);
  const result = JSON.parse(judged.stdout) as { verdictStatus: unknown; errors: unknown[] };
  assert.deepEqual(result.errors, []);
  assert.ok(
    result.verdictStatus === "proven" || result.verdictStatus === "partial",
    `unexpected verdict: ${String(result.verdictStatus)}`
  );
  await access(join(clean, ".normproof", "out", "verdict.json"), fsConstants.R_OK);
  const installedLedger = JSON.parse(await readFile(join(clean, ".normproof/out/ledger.json"), "utf8"));
  const moduleCaptures = Object.values(installedLedger.evidenceEnvelope.captures) as Array<{
    sourceKind: string; collector: { parser?: { name: string; version: string; dependencyVersion: string } }
  }>;
  for (const capture of moduleCaptures.filter(item => ["module-graph", "module-functions"].includes(item.sourceKind))) {
    assert.equal(capture.collector.parser?.name, "typescript");
    assert.equal(capture.collector.parser?.version, "5.9.3");
    assert.equal(capture.collector.parser?.dependencyVersion, "5.9.3");
  }
  assert.equal(acceptedBaseline.values.moduleEdgeCount, 1);
  scenarios.push("installed_ast_parser_and_long_import");
  scenarios.push("installed_judge_reaches_verdict");

  // Nothing is overwritten, and re-running is safe. A user who edited their manifest said something
  // about their project that a generator cannot know.
  const rerun = await run(clean, ["init"]);
  assert.equal(rerun.code, 0);
  assert.match(rerun.stdout, /kept {5}\.normproof\/evidence-manifest\.json \(already present\)/);
  assert.doesNotMatch(rerun.stdout, /^created/m);
  scenarios.push("installed_init_is_idempotent");

  const monorepo = await foreign("workspace packages", {
    "pnpm-workspace.yaml": 'packages: ["packages/*", "apps/example"]\n',
    "packages/ui/package.json": '{"name":"@example/ui","exports":"./view.tsx","imports":{"#value":"./value.ts"}}\n',
    "packages/ui/view.tsx": 'export { value } from "#value";\n',
    "packages/ui/value.ts": 'export function value() { return "ready"; }\n',
    "apps/example/package.json": '{"name":"@example/app","exports":"./entry.ts"}\n',
    "apps/example/entry.ts": 'import { value } from "@example/ui";\nimport { label } from "@aliases/label";\nexport const entry = label + value();\n',
    "apps/example/label.ts": 'export const label = "example";\n',
    "apps/example/entry.ts.snap": 'snapshot data',
    "tsconfig.json": '{"extends":"./tsconfig.base.json"}\n',
    "tsconfig.base.json": '{"compilerOptions":{"paths":{"@aliases/*":["apps/example/*"]}}}\n'
  });
  const monorepoInit = await run(monorepo, ["init", "--host", "codex", "--ci", "github"]);
  assert.equal(monorepoInit.code, 0, monorepoInit.stderr);
  assert.match(monorepoInit.stdout, /\[\[hooks\.Stop\.hooks\]\]\n[\s\S]*timeout = 20/);
  assert.match(monorepoInit.stdout, /run: normproof judge --format sarif/);
  await assert.rejects(access(join(monorepo, ".codex")));
  await assert.rejects(access(join(monorepo, ".github")));
  const hooks = await run(monorepo, ["init", "--host", "cheers"]);
  assert.equal(hooks.code, 0, hooks.stderr);
  const configuration = JSON.parse(hooks.stdout.slice(hooks.stdout.indexOf('{\n  "hooks"')));
  const artifact = configuration.hooks.PreToolUse[0].hooks[0].writeGate;
  const cli = await readFile(await realpath(input.bin));
  assert.equal(artifact.sha256, createHash("sha256").update(cli).digest("hex"));
  assert.equal(artifact.protocolVersion, 2);
  await assert.rejects(access(join(monorepo, ".agents")));
  const monorepoBaseline = await run(monorepo, ["baseline", "accept", "--json"]);
  assert.equal(monorepoBaseline.code, 0, monorepoBaseline.stderr);
  const monorepoJudge = await run(monorepo, ["judge"]);
  assert.equal(monorepoJudge.code, 0, monorepoJudge.stderr);
  assert.equal(JSON.parse(monorepoJudge.stdout).verdictStatus, "proven");
  const monorepoCycle = await run(monorepo, ["gate", "write", "--emit-result"], JSON.stringify({
    cwd: monorepo, tool_name: "Write", tool_input: {
      file_path: "packages/ui/value.ts",
      content: 'import { entry } from "@example/app";\nexport function value() { return entry; }\n'
    }
  }));
  assert.equal(monorepoCycle.code, 0, monorepoCycle.stderr);
  assert.match(monorepoCycle.stdout, /source_graph_is_acyclic/);
  scenarios.push("installed_init_workspace_packages");

  // A refuted obligation names the offending paths in *this* workspace. With the cycle rule advisory
  // (D19), the refutation surfaces in the ledger's proof gaps rather than as an exit-2 blocking list —
  // but the paths must still be what a person acts on. Graph soundness stays blocking: a workspace whose
  // imports do not resolve gets exit 2.
  const cyclic = await foreign("cyclic workspace 雪", {
    "lib/api/handler.ts": "import { shared } from '../shared/format.js';\nexport const handle = shared;\n",
    "lib/shared/format.ts": "import { handle } from '../api/handler.js';\nexport const shared = handle;\n",
    "package.json": "{\"name\":\"cyclic-workspace\",\"private\":true}\n"
  });
  assert.equal((await run(cyclic, ["init"])).code, 0);
  const refuted = await run(cyclic, ["judge"]);
  assert.equal(refuted.code, 0, `advisory findings must not refuse: stdout=${refuted.stdout}`);
  const judgedVerdict = JSON.parse(refuted.stdout) as { verdictStatus: string };
  assert.equal(judgedVerdict.verdictStatus, "partial", `expected partial; got ${judgedVerdict.verdictStatus}`);
  const ledger = JSON.parse(await readFile(
    join(cyclic, ".normproof", "out", "ledger.json"),
    "utf8"
  )) as { proofGaps: { obligationId: string; kind: string; reason: string }[] };
  const cycle = (ledger.proofGaps ?? []).find(
    (gap) => gap.obligationId === "source_graph_is_acyclic"
  );
  assert.ok(cycle, `cycle gap is missing: ${JSON.stringify(ledger.proofGaps)}`);
  assert.equal(cycle.kind, "contradictory_evidence");
  for (const named of ["lib/api/handler.ts", "lib/shared/format.ts"]) {
    assert.ok(cycle.reason.includes(named), `reason omits ${named}: ${cycle.reason}`);
  }
  scenarios.push("installed_judge_reports_refutation");

  // Graph soundness stays blocking (D19): a workspace whose imports do not resolve must refuse
  // with exit 2, because every graph rule's verdict is only as good as the graph it read.
  const unresolved = await foreign("workspace with unresolved imports", {
    "src/app.ts": "import { ghost } from './does-not-exist.js';\nexport const app = ghost;\n",
    "src/entry.ts": "import { app } from './app.js';\nexport const main = app;\n",
    "package.json": "{\"name\":\"unresolved-workspace\",\"private\":true}\n"
  });
  assert.equal((await run(unresolved, ["init"])).code, 0);
  const refused = await run(unresolved, ["judge"]);
  assert.equal(refused.code, 2, `unresolved specifiers must refuse: stdout=${refused.stdout}`);
  const refusedVerdict = JSON.parse(refused.stdout) as { verdictStatus: string };
  assert.equal(refusedVerdict.verdictStatus, "failed", `expected failed; got ${refusedVerdict.verdictStatus}`);
  scenarios.push("installed_judge_reports_unresolved_specifiers");

  /**
   * The exit policy and the report format, driven the way a person drives them.
   *
   * An advisory-only verdict exits 0 — asserted just above — so a default continuous-integration wiring shows
   * green while the cycle sits in the report. That is the finding the user-path study named, and
   * `--fail-on advisory` is the answer. It was unreachable from the installed command: the argument resolver
   * read the flag's *value* as an input document, skipped filling in the workspace configuration, and the run
   * died with the internal entry's usage text. `--format sarif` had been unreachable the same way since it
   * shipped. Both are exercised here, on the workspace already built above, because both were invisible to
   * every test that called the library entry directly.
   */
  const advisoryRefused = await run(cyclic, ["judge", "--fail-on", "advisory"]);
  assert.equal(
    advisoryRefused.code,
    2,
    `--fail-on advisory must refuse an advisory-only verdict: code=${advisoryRefused.code} stderr=${advisoryRefused.stderr}`
  );
  scenarios.push("installed_judge_fail_on_advisory_refuses");

  const sarifRun = await run(cyclic, ["judge", "--format", "sarif"]);
  assert.equal(sarifRun.code, 0, `--format sarif must reach the entry: stderr=${sarifRun.stderr}`);
  await access(join(cyclic, ".normproof", "out", "sarif.json"));
  scenarios.push("installed_judge_format_sarif_writes_report");

  const generatedRules = JSON.parse(await readFile(join(clean, ".normproof/write-rules.json"), "utf8"));
  assert.equal(generatedRules.version, "0.2.0");
  assert.equal(generatedRules.graphPattern, "lib/**/*.ts");
  assert.deepEqual(generatedRules.rules.map(({ kind }: { kind: string }) => kind), [
    "noNewCycle", "breakingExportImpact", "moduleFunctionBaseline"
  ]);
  const format = sourceFiles["lib/shared/format.ts"];
  const overSeedFormat = `${format}${Array.from({ length: 20 }, (_, index) => `export function extra${index}() {}\n`).join("")}`;
  for (const candidate of [
    { path: "lib/ordinary.ts", content: "export const x = 1;" },
    { path: "lib/shared/format.ts", content: `import type { handle } from '../api/handler.js';\n${format}` },
    { path: "lib/shared/format.ts", content: `${format}export function extra() {}\n` },
    { path: "lib/shared/format.ts", content: "export const renamed = (value: string) => value;",
      advisory: 'lib/api/handler.ts references "format"' },
    { path: "lib/shared/format.ts", content: `import '../api/handler.js';\n${format}`, violation: "source_graph_is_acyclic" },
    { path: "lib/shared/format.ts", content: overSeedFormat, violation: "declared_functions_within_module_ceiling" }
  ]) {
    const write = await run(clean, ["gate", "write", "--emit-result"], JSON.stringify({ cwd: clean, tool_name: "Write",
      tool_input: { file_path: join(clean, candidate.path), content: candidate.content }
    }));
    assert.equal(write.code, 0, write.stderr);
    const decision = JSON.parse(write.stdout);
    if (candidate.violation) {
      assert.equal(decision.decision, "block");
      assert.ok(decision.reason.includes(candidate.violation), decision.reason);
    } else if (candidate.advisory) {
      assert.equal(decision.decision, "allow_with_advisory");
      assert.ok(decision.reason.includes(candidate.advisory), decision.reason);
    } else {
      assert.equal(decision.decision, "allow");
      assert.equal(decision.reasonCode, "no_violation");
    }
  }
  scenarios.push("installed_generated_write_rules_decide");

  // Author a pack-backed per-write rule for this fixture; preserve actual deny/allow acceptance.
  const profilePath = join(clean, ".normproof/norm-packs/software-structure-v0/profile.json");
  const configuredProfile = JSON.parse(await readFile(profilePath, "utf8"));
  configuredProfile.obligationTemplates.push({
    id: "filename_discipline", title: "Use stable filenames", severity: "blocking",
    requiredWhen: { kind: "always" }, requiredEvidence: ["source_names"], requiredAuthority: "A0",
    expression: { kind: "none", evidenceId: "source_names", matches: "**/*-v2.ts" }
  });
  await writeFile(profilePath, JSON.stringify(configuredProfile));
  const manifestPath = join(clean, ".normproof/evidence-manifest.json");
  const configuredManifest = JSON.parse(await readFile(manifestPath, "utf8"));
  configuredManifest.entries.push({ id: "source_names", source: { kind: "file-set", pattern: "lib/**/*.ts" } });
  await writeFile(manifestPath, JSON.stringify(configuredManifest));
  await writeFile(join(clean, ".normproof/write-rules.json"), JSON.stringify({ version: "0.1.0", rules: [{
    kind: "filenameTokens", id: "filename_discipline", message: "Use stable filenames.",
    tokens: ["-v2"], pattern: "lib/**/*.ts"
  }] }));

  // The gate tiers are invoked by a host with a payload on stdin, so they are driven that way here.
  const denied = await run(clean, ["gate", "write"], `${JSON.stringify({
    cwd: clean,
    tool_name: "Write",
    tool_input: { file_path: join(clean, "lib", "handler-v2.ts"), content: "export const two = 2;\n" }
  })}\n`);
  assert.equal(denied.code, 0, `write gate failed: ${denied.stderr}`);
  const deniedOutput = JSON.parse(denied.stdout) as {
    hookSpecificOutput?: { permissionDecision?: unknown; permissionDecisionReason?: unknown };
  };
  assert.equal(deniedOutput.hookSpecificOutput?.permissionDecision, "deny");
  assert.match(String(deniedOutput.hookSpecificOutput?.permissionDecisionReason), /handler-v2\.ts/);

  const allowed = await run(clean, ["gate", "write"], `${JSON.stringify({
    cwd: clean,
    tool_name: "Write",
    tool_input: { file_path: join(clean, "lib", "handler.ts"), content: "export const one = 1;\n" }
  })}\n`);
  assert.equal(allowed.code, 0);
  // Allowing is silence or an empty document, never a denial. A gate that denied an ordinary write
  // would be turned off, and a gate that is off has no effect.
  assert.doesNotMatch(allowed.stdout, /"permissionDecision"\s*:\s*"deny"/);
  scenarios.push("installed_write_gate_decides");

  const stopped = await run(unconfigured, ["gate", "stop"], `${JSON.stringify({
    cwd: unconfigured,
    stop_hook_active: false
  })}\n`);
  assert.equal(stopped.code, 0, `completion gate failed: ${stopped.stderr}`);
  // An unconfigured workspace is not gated, and that is not an error. Stdout stays parseable either way.
  if (stopped.stdout.trim().length > 0) {
    const decision = JSON.parse(stopped.stdout) as { decision?: unknown };
    assert.notEqual(decision.decision, "block");
  }
  scenarios.push("installed_completion_gate_allows_unconfigured");

  // The harness verifying itself, not the product: a child that spawns a descendant ignoring SIGTERM
  // must still be reaped, or a leaked process group would outlive the run and the "repository state
  // unchanged" assertion below would be measuring a tree something else is still writing to.
  const stubborn = new InstalledProcess(process.execPath, [
    "-e",
    "const {spawn}=require('node:child_process'); spawn(process.execPath,['-e',\"process.on('SIGTERM',()=>{}); setInterval(()=>{},1000)\"],{stdio:'ignore'}); process.stdout.write('stubborn-ready\\n'); process.on('SIGTERM',()=>process.exit(0)); setInterval(()=>{},1000)"
  ], input.root, input.environment);
  await stubborn.waitForText("stubborn-ready");
  await stubborn.reap();
  scenarios.push("stubborn_group_cleanup");

  return scenarios;
}

async function cleanup(): Promise<void> {
  const processSettlements = await Promise.allSettled(
    [...activeProcesses].map((processValue) => processValue.reap())
  );
  const processFailures = processSettlements
    .filter((settlement): settlement is PromiseRejectedResult => settlement.status === "rejected")
    .map(({ reason }) => reason);
  if (processFailures.length > 0) {
    throw new AggregateError(processFailures, "package acceptance process cleanup failed");
  }
  const workspaceSettlements = await Promise.allSettled([
    ...[...externalWorkspaces].map(async (workspace) => {
      externalWorkspaces.delete(workspace);
      await rm(workspace, { recursive: true, force: true });
    })
  ]);
  const failures = workspaceSettlements
    .filter((settlement): settlement is PromiseRejectedResult => settlement.status === "rejected")
    .map(({ reason }) => reason);
  if (failures.length > 0) throw new AggregateError(failures, "package acceptance cleanup failed");
}

async function main(): Promise<void> {
  assert.equal(process.platform, "linux", "installed package acceptance currently requires Linux");
  const beforeStatus = await gitStatus();
  const root = await mkdtemp(join(tmpdir(), "normproof-package-acceptance-"));
  const npmEnvironment = {
    ...process.env,
    NPM_CONFIG_CACHE: join(root, "npm-cache"),
    NPM_CONFIG_AUDIT: "false",
    NPM_CONFIG_FUND: "false"
  };
  const installedEnvironment = {
    ...process.env,
    NODE_OPTIONS: "--trace-deprecation"
  };
  let archiveEntries = 0;
  let scenarios: string[] = [];
  let executionFailure: unknown;
  try {
    const archive = await createAndInspectArchive(root, npmEnvironment);
    archiveEntries = archive.record.entryCount;
    if (!process.argv.includes("--archive-only")) {
      const installation = await installArchive(root, archive.archivePath, npmEnvironment);
      await verifyForbiddenImports(installation.consumerRoot);
      scenarios.push("forbidden_imports");
      if (!process.argv.includes("--imports-only")) {
        scenarios = scenarios.concat(await verifyInstalledCommands({
          root,
          bin: installation.bin,
          environment: installedEnvironment
        }));
      }
    }
  } catch (error) {
    executionFailure = error;
  }
  const cleanupSettlements = await Promise.allSettled([cleanup()]);
  const rootSettlements: PromiseSettledResult<void>[] = cleanupSettlements[0]?.status === "fulfilled"
    ? await Promise.allSettled([rm(root, { recursive: true, force: true })])
    : [];
  const afterStatus = await gitStatus();
  const failures = [
    ...(executionFailure === undefined ? [] : [executionFailure]),
    ...cleanupSettlements
      .filter((settlement): settlement is PromiseRejectedResult => settlement.status === "rejected")
      .map(({ reason }) => reason),
    ...rootSettlements
      .filter((settlement): settlement is PromiseRejectedResult => settlement.status === "rejected")
      .map(({ reason }) => reason),
    ...(afterStatus === beforeStatus ? [] : [new Error("package acceptance changed repository state")])
  ];
  if (failures.length > 0) throw new AggregateError(failures, "package acceptance failed");
  process.stdout.write(`${JSON.stringify({ archiveEntries, scenarios })}\n`);
}

export {
  cleanup as cleanupInstalledProcesses,
  command as runCommand,
  gitStatus
};

if (
  process.argv[1] !== undefined
  && pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  await main();
}
