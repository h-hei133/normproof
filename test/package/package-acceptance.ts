import assert from "node:assert/strict";
import { constants as fsConstants } from "node:fs";
import {
  access,
  chmod,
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
import { seedAdmittedPublicationCandidate } from "../adapters/cli-supervisor/proof-publication-process-fixture.js";
import { PublicationProcess } from "../adapters/cli-supervisor/proof-publication-process-harness.js";
import { spawn as spawnPty } from "@lydell/node-pty";
import { AGENT_PROTOCOL_VERSION } from "../../src/contracts/v2/agent-protocol/index.js";
import {
  inspectLinuxProcessIdentity,
  inspectLinuxProcessSession,
  inspectProcessPresence
} from "../../src/adapters/cli-supervisor/session-lifecycle/lease.js";

export const repositoryRoot = process.cwd();
export const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const deadlineMs = 30_000;
export const installedProcessDeadlineMs = deadlineMs;
export const externalCommandDeadlineMs = 120_000;
const reapDeadlineMs = 5_000;

export type ExitStatus = Readonly<{ code: number | null; signal: NodeJS.Signals | null }>;
export type PackFile = Readonly<{ path: string; size: number; mode: number }>;
export type PackRecord = Readonly<{
  filename: string;
  files: readonly PackFile[];
  entryCount: number;
}>;

const ptyRuntimeVersion = "1.2.0-beta.14";

const activeProcesses = new Set<InstalledProcess>();
const publicationProcesses = new Set<PublicationProcess>();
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
  runtimeArchivePaths: string[];
}> {
  const runtimeArchiveRoot = join(root, "pty runtime archives");
  await mkdir(runtimeArchiveRoot);
  const runtimePackages = [
    {
      name: "@lydell/node-pty",
      root: join(repositoryRoot, "node_modules", "@lydell", "node-pty"),
      requiredPath: "index.js"
    },
    {
      name: `@lydell/node-pty-linux-${process.arch}`,
      root: join(repositoryRoot, "node_modules", "@lydell", `node-pty-linux-${process.arch}`),
      requiredPath: `prebuilds/linux-${process.arch}/pty.node`
    }
  ];
  const runtimeArchivePaths: string[] = [];
  for (const runtimePackage of runtimePackages) {
    const metadata = JSON.parse(await readFile(join(runtimePackage.root, "package.json"), "utf8")) as {
      name?: unknown;
      version?: unknown;
      scripts?: unknown;
    };
    assert.equal(metadata.name, runtimePackage.name);
    assert.equal(metadata.version, ptyRuntimeVersion);
    assert.equal(metadata.scripts, undefined);
    const packed = await command(npmCommand, [
      "pack",
      runtimePackage.root,
      "--json",
      "--pack-destination",
      runtimeArchiveRoot
    ], { cwd: root, env: npmEnvironment });
    const runtimeRecord = parsePackRecord(packed.stdout);
    assert.equal(runtimeRecord.files.some(({ path }) => path === runtimePackage.requiredPath), true);
    runtimeArchivePaths.push(join(runtimeArchiveRoot, runtimeRecord.filename));
  }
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
    assert.match(path, /^(README\.md|package\.json|dist\/.*\.js|norm-packs\/[^/]+\/profile\.json)$/);
    assert.doesNotMatch(path, /(^|\/)(test|fixtures|benchmark|coverage|\.cache)(\/|$)/i);
    assert.doesNotMatch(path, /\.(?:ts|tsx|map|tgz|log)$/i);
    assert.doesNotMatch(path, /(^|\/)(?:\.env|\.DS_Store|npm-debug\.log|node_modules)(\/|$)/);
  }
  assert.deepEqual(
    [...new Set(archivePaths.map((path) => path.split("/")[0]))].sort(),
    ["README.md", "dist", "norm-packs", "package.json"]
  );
  assert.equal(archivePaths.includes("dist/adapters/cli-supervisor/np.js"), true);
  assert.equal(archivePaths.includes("package.json"), true);
  for (const requiredLocalControlPath of [
    "dist/adapters/cli-supervisor/control-execution.js",
    "dist/adapters/cli-supervisor/local-control/endpoint.js",
    "dist/adapters/cli-supervisor/local-control/protocol.js",
    "dist/adapters/cli-supervisor/local-control/server.js",
    "dist/adapters/cli-supervisor/local-control/client.js"
  ]) {
    assert.equal(
      archivePaths.includes(requiredLocalControlPath),
      true,
      `archive is missing local-control runtime file: ${requiredLocalControlPath}`
    );
  }

  const requiredResources = (await filesBelow(join(repositoryRoot, "norm-packs")))
    .filter((path) => path.endsWith("/profile.json"))
    .map((path) => `norm-packs/${path}`);
  assert.deepEqual(
    archivePaths.filter((path) => path.startsWith("norm-packs/")).sort(),
    requiredResources
  );

  const executable = record.files.find(({ path }) => path === "dist/adapters/cli-supervisor/np.js");
  assert.equal(executable?.mode, 0o755, "archive executable target must be mode 0755");
  for (const file of record.files) {
    if (file.path === "dist/adapters/cli-supervisor/np.js") continue;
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
      packagePath === "dist/adapters/cli-supervisor/np.js" ? "-rwxr-xr-x" : "-rw-r--r--",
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
      path === "dist/adapters/cli-supervisor/np.js" ? 0o755 : 0o644,
      `unexpected extracted file mode: ${path}`
    );
  }
  const metadata = JSON.parse(await readFile(join(extractedPackage, "package.json"), "utf8")) as {
    private?: unknown;
    exports?: unknown;
    bin?: unknown;
    dependencies?: unknown;
  };
  assert.equal(metadata.private, true);
  assert.deepEqual(metadata.exports, {});
  assert.deepEqual(metadata.bin, { np: "./dist/adapters/cli-supervisor/np.js" });
  assert.deepEqual(metadata.dependencies, {
    "@lydell/node-pty": "1.2.0-beta.14"
  });
  return { archivePath, extractedPackage, record, runtimeArchivePaths };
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

export function jsonRecords(text: string): Array<Record<string, unknown>> {
  return text.trimEnd().split("\n").filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>);
}

export function completeJsonRecords(text: string): Array<Record<string, unknown>> {
  const completeEnd = text.lastIndexOf("\n");
  return completeEnd < 0 ? [] : jsonRecords(text.slice(0, completeEnd));
}

async function writeManifest(input: {
  workspace: string;
  taskId: string;
  defaultManifest?: boolean;
  workspaceValue?: string;
  verificationDelayMs?: number;
  verificationFails?: boolean;
}): Promise<string> {
  const manifestPath = input.defaultManifest
    ? join(input.workspace, ".normproof", "task.json")
    : join(input.workspace, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await command("git", ["init", "-q"], { cwd: input.workspace });
  await command("git", ["config", "user.email", "package-acceptance@example.com"], { cwd: input.workspace });
  await command("git", ["config", "user.name", "NormProof Package Acceptance"], { cwd: input.workspace });
  await writeFile(manifestPath, `${JSON.stringify({
    version: "0.5",
    taskId: input.taskId,
    mode: "software-dev",
    goal: "Exercise the installed command boundary.",
    workspace: input.workspaceValue ?? "..",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [[
        process.execPath,
        "-e",
        input.verificationDelayMs === undefined
          ? `process.exit(${input.verificationFails === true ? 1 : 0})`
          : `setTimeout(() => process.exit(1), ${input.verificationDelayMs})`
      ]]
    },
    repairControl: {
      maximumRounds: 2,
      maximumElapsedMs: 120000,
      maximumVerificationDurationMs: 60000,
      maximumRepeatedGateDecisions: 2,
      maximumConsecutiveNoProgressRounds: 2,
      maximumStorageBytes: 1000000,
      approvalBoundary: "never"
    }
  }, null, 2)}\n`);
  await command("git", ["add", "--", relative(input.workspace, manifestPath)], { cwd: input.workspace });
  await command("git", ["commit", "-qm", "acceptance workspace"], { cwd: input.workspace });
  return manifestPath;
}

export async function installArchive(
  root: string,
  archivePath: string,
  npmEnvironment: NodeJS.ProcessEnv,
  runtimeArchivePaths: string[]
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
    "--offline",
    ...runtimeArchivePaths,
    archivePath
  ], { cwd: consumerRoot, env: npmEnvironment });
  const packageRoot = join(consumerRoot, "node_modules", "normproof");
  const bin = join(consumerRoot, "node_modules", ".bin", process.platform === "win32" ? "np.cmd" : "np");
  await access(bin, fsConstants.X_OK);
  const metadata = JSON.parse(await readFile(join(packageRoot, "package.json"), "utf8")) as {
    dependencies?: unknown;
  };
  assert.deepEqual(metadata.dependencies, {
    "@lydell/node-pty": "1.2.0-beta.14"
  });
  await access(join(consumerRoot, "node_modules", "@lydell", "node-pty", "index.js"));
  await access(join(
    consumerRoot,
    "node_modules",
    "@lydell",
    `node-pty-linux-${process.arch}`,
    "package.json"
  ));
  for (const dependency of ["tsx", "vitest", "typescript", "@types/node"]) {
    await assert.rejects(access(join(consumerRoot, "node_modules", dependency)));
  }
  return { bin, consumerRoot, packageRoot };
}

async function verifyForbiddenImports(consumerRoot: string): Promise<void> {
  for (const specifier of [
    "normproof",
    "normproof/package.json",
    "normproof/dist/adapters/cli-supervisor/internal-attach/session-start.js",
    "normproof/dist/runtime/proof-publication-store/store.js",
    "normproof/dist/adapters/cli-supervisor/local-control/client.js",
    "normproof/dist/adapters/cli-supervisor/local-control/server.js"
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

async function verifyInstalledCommands(input: {
  root: string;
  bin: string;
  packageRoot: string;
  environment: NodeJS.ProcessEnv;
}): Promise<string[]> {
  const scenarios: string[] = [];
  const invocationRoot = join(input.root, "outside invocation space 雪");
  await mkdir(invocationRoot);
  const start = (cwd: string, args: readonly string[]) =>
    new InstalledProcess(input.bin, args, cwd, input.environment);
  const completed = async (
    cwd: string,
    args: readonly string[],
    expectedCode: number,
    label: string
  ): Promise<InstalledProcess> => {
    const child = start(cwd, args);
    assert.deepEqual(await child.wait(), { code: expectedCode, signal: null });
    assert.doesNotMatch(child.stderr(), /DEP\d+|FileHandle/);
    scenarios.push(label);
    return child;
  };

  const help = await completed(invocationRoot, ["--help"], 0, "help");
  assert.match(help.stdout(), /np attach/);
  assert.match(help.stdout(), /np control --help/);
  assert.match(help.stdout(), /np control --manifest path -- \/np status/);
  const attachHelp = await completed(invocationRoot, ["attach", "--help"], 0, "attach_help");
  assert.match(attachHelp.stdout(), /np attach/);
  const version = await completed(invocationRoot, ["--version"], 0, "version");
  const packageMetadata = JSON.parse(await readFile(join(input.packageRoot, "package.json"), "utf8")) as {
    version: string;
  };
  assert.equal(version.stdout(), `${packageMetadata.version}\n`);

  const explicitWorkspace = join(invocationRoot, "explicit");
  await mkdir(explicitWorkspace);
  const explicitManifest = await writeManifest({
    workspace: explicitWorkspace,
    taskId: "installed_explicit"
  });
  const relativeCommand = await completed(explicitWorkspace, [
    "attach", "--manifest", relative(explicitWorkspace, explicitManifest), "--",
    process.execPath, "-e", "process.exit(0)"
  ], 0, "relative_manifest");
  assert.doesNotMatch(relativeCommand.stderr(), /DEP\d+|FileHandle/);
  assert.equal(await leaseExists(explicitWorkspace, "installed_explicit"), false);

  const absoluteWorkspace = join(invocationRoot, "absolute");
  await mkdir(absoluteWorkspace);
  const absoluteManifest = await writeManifest({
    workspace: absoluteWorkspace,
    taskId: "installed_absolute"
  });
  await completed(absoluteWorkspace, [
    "attach", "--manifest", absoluteManifest, "--", process.execPath, "-e", "process.exit(0)"
  ], 0, "absolute_manifest");
  assert.equal(await leaseExists(absoluteWorkspace, "installed_absolute"), false);

  const defaultWorkspace = join(invocationRoot, "default");
  await mkdir(defaultWorkspace);
  await writeManifest({
    workspace: defaultWorkspace,
    taskId: "installed_default",
    defaultManifest: true
  });
  const expectedArgs = ["", "two words", "雪", "--child-option", "--"];
  const exact = await completed(defaultWorkspace, [
    "attach", "--json", "--", process.execPath, "-e",
    "process.stdout.write(JSON.stringify(process.argv.slice(1))); process.stderr.write('installed-error')",
    ...expectedArgs
  ], 0, "default_manifest_exact_argv_json");
  const records = jsonRecords(exact.stdout());
  assert.equal(records.every(({ schema }) => schema === "normproof.attach.event"), true);
  const childText = records.filter(({ event }) => event === "child_stdout")
    .map(({ data }) => (data as { text?: string }).text ?? "").join("");
  assert.deepEqual(JSON.parse(childText), expectedArgs);
  const childError = records.filter(({ event }) => event === "child_stderr")
    .map(({ data }) => (data as { text?: string }).text ?? "").join("");
  assert.equal(childError, "installed-error");
  assert.equal(exact.stderr(), "");
  assert.equal(await leaseExists(defaultWorkspace, "installed_default"), false);

  const pipeControlWorkspace = join(invocationRoot, "pipe-control");
  await mkdir(pipeControlWorkspace);
  const pipeControlManifest = await writeManifest({
    workspace: pipeControlWorkspace,
    taskId: "installed_pipe_control"
  });
  const pipeControlAttach = start(pipeControlWorkspace, [
    "attach", "--json", "--manifest", pipeControlManifest, "--", process.execPath, "-e",
    "process.stdout.write('pipe-control-ready\\n'); process.stdin.setEncoding('utf8'); process.stdin.on('data', data => process.stdout.write('pipe-control-input:' + Buffer.from(data).toString('hex') + '\\n')); process.stdin.resume(); setInterval(() => {}, 1000)"
  ]);
  try {
    await pipeControlAttach.waitForText("pipe-control-ready");
    const pipeRunRoot = join(pipeControlWorkspace, ".normproof", "runs", "installed_pipe_control");
    const pipeDescriptorPath = join(pipeRunRoot, "local-control-endpoint.json");
    const pipeDescriptor = JSON.parse(await readFile(pipeDescriptorPath, "utf8")) as { socketPath: string };
    const pipeSocketPath = pipeDescriptor.socketPath;
    const pipeEndpointDirectory = dirname(pipeSocketPath);
    assert.equal((await lstat(pipeDescriptorPath)).isFile(), true);
    assert.equal((await lstat(pipeSocketPath)).isSocket(), true);
    const pipeStatus = await completed(pipeControlWorkspace, [
      "control", "--json", "--manifest", pipeControlManifest, "--", "/np", "status"
    ], 0, "installed_pipe_control_status");
    const statusRecord = jsonRecords(pipeStatus.stdout());
    assert.equal(statusRecord.length, 1);
    assert.deepEqual(
      { status: statusRecord[0]?.status, operation: statusRecord[0]?.operation },
      { status: "completed", operation: "status" }
    );
    const statusGuidance = statusRecord[0]?.guidance as Record<string, unknown> | undefined;
    assert.deepEqual(
      {
        workflowPhase: statusGuidance?.workflowPhase,
        operatorCondition: statusGuidance?.operatorCondition,
        actionKind: statusGuidance?.actionKind,
        recommendedCommand: statusGuidance?.recommendedCommand,
        requiresExternalInput: statusGuidance?.requiresExternalInput,
        blockingClass: statusGuidance?.blockingClass,
        sourceOwner: statusGuidance?.sourceOwner,
        previewAvailable: statusGuidance?.previewAvailable,
        publicationAvailable: statusGuidance?.publicationAvailable,
        proofEvidence: statusGuidance?.proofEvidence,
        proofTruth: statusGuidance?.proofTruth,
        finalizationAllowed: statusGuidance?.finalizationAllowed
      },
      {
        workflowPhase: "task_handoff",
        operatorCondition: "task_handoff_required",
        actionKind: "run_command",
        recommendedCommand: "/np handoff task",
        requiresExternalInput: false,
        blockingClass: "operator_input",
        sourceOwner: "operator-handoff",
        previewAvailable: false,
        publicationAvailable: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }
    );

    const pipeTask = await completed(pipeControlWorkspace, [
      "control", "--json", "--manifest", pipeControlManifest, "--", "/np", "send", "task"
    ], 0, "installed_pipe_control_task");
    const taskRecord = jsonRecords(pipeTask.stdout());
    assert.equal(taskRecord.length, 1);
    assert.deepEqual(
      { status: taskRecord[0]?.status, operation: taskRecord[0]?.operation, mutation: taskRecord[0]?.mutation },
      { status: "completed", operation: "send", mutation: "completed" }
    );
    await pipeControlAttach.waitForText("pipe-control-input:");

    const pipeExit = await completed(pipeControlWorkspace, [
      "control", "--json", "--manifest", pipeControlManifest, "--", "/np", "exit"
    ], 0, "installed_pipe_control_exit");
    assert.deepEqual(
      { status: jsonRecords(pipeExit.stdout())[0]?.status, operation: jsonRecords(pipeExit.stdout())[0]?.operation },
      { status: "completed", operation: "exit" }
    );
    assert.deepEqual(await pipeControlAttach.wait(), { code: 0, signal: null });
    assert.equal(await leaseExists(pipeControlWorkspace, "installed_pipe_control"), false);
    await assert.rejects(access(pipeDescriptorPath));
    await assert.rejects(access(pipeSocketPath));
    await assert.rejects(access(pipeEndpointDirectory));
  } finally {
    if (!pipeControlAttach.child.killed) await pipeControlAttach.reap();
  }

  const malformedWorkspace = join(invocationRoot, "malformed-endpoint");
  await mkdir(malformedWorkspace);
  const malformedManifest = await writeManifest({
    workspace: malformedWorkspace,
    taskId: "installed_malformed_endpoint"
  });
  const malformedAttach = start(malformedWorkspace, [
    "attach", "--json", "--manifest", malformedManifest, "--", process.execPath, "-e",
    "process.stdout.write('malformed-ready\\n'); process.stdin.resume(); setInterval(() => {}, 1000)"
  ]);
  const malformedRunRoot = join(malformedWorkspace, ".normproof", "runs", "installed_malformed_endpoint");
  const malformedDescriptorPath = join(malformedRunRoot, "local-control-endpoint.json");
  let malformedDescriptor: string | null = null;
  try {
    await malformedAttach.waitForText("malformed-ready");
    malformedDescriptor = await readFile(malformedDescriptorPath, "utf8");
    await writeFile(malformedDescriptorPath, "{not-json\n");
    const staleControl = await completed(malformedWorkspace, [
      "control", "--json", "--manifest", malformedManifest, "--", "/np", "status"
    ], 65, "installed_malformed_endpoint_rejection");
    assert.deepEqual(
      { status: jsonRecords(staleControl.stdout())[0]?.status, operation: jsonRecords(staleControl.stdout())[0]?.operation },
      { status: "endpoint_stale", operation: "status" }
    );
    await writeFile(malformedDescriptorPath, malformedDescriptor);
    const malformedExit = await completed(malformedWorkspace, [
      "control", "--json", "--manifest", malformedManifest, "--", "/np", "exit"
    ], 0, "installed_malformed_endpoint_exit");
    assert.equal(jsonRecords(malformedExit.stdout())[0]?.operation, "exit");
    assert.deepEqual(await malformedAttach.wait(), { code: 0, signal: null });
    assert.equal(await leaseExists(malformedWorkspace, "installed_malformed_endpoint"), false);
  } finally {
    if (malformedDescriptor !== null) {
      try { await writeFile(malformedDescriptorPath, malformedDescriptor); } catch { /* cleanup owns the workspace */ }
    }
    if (!malformedAttach.child.killed) await malformedAttach.reap();
  }

  const uncertaintyWorkspace = join(invocationRoot, "uncertainty-control");
  await mkdir(uncertaintyWorkspace);
  const uncertaintyManifest = await writeManifest({
    workspace: uncertaintyWorkspace,
    taskId: "installed_control_uncertainty",
    verificationDelayMs: 2_500
  });
  const uncertaintyAttach = start(uncertaintyWorkspace, [
    "attach", "--json", "--manifest", uncertaintyManifest, "--", process.execPath, "-e",
    "process.stdout.write('uncertainty-ready\\n'); process.stdin.resume(); setInterval(() => {}, 1000)"
  ]);
  try {
    await uncertaintyAttach.waitForText("uncertainty-ready");
    const uncertaintyControl = await completed(uncertaintyWorkspace, [
      "control", "--json", "--manifest", uncertaintyManifest, "--", "/np", "verify", "1"
    ], 70, "installed_control_execution_uncertainty");
    const uncertaintyRecord = jsonRecords(uncertaintyControl.stdout())[0] ?? {};
    assert.deepEqual(
      {
        status: uncertaintyRecord.status,
        operation: uncertaintyRecord.operation,
        mutation: uncertaintyRecord.mutation
      },
      { status: "execution_uncertain", operation: "verify", mutation: "uncertain" }
    );
    const uncertaintyExit = await completed(uncertaintyWorkspace, [
      "control", "--json", "--manifest", uncertaintyManifest, "--", "/np", "exit"
    ], 0, "installed_control_uncertainty_exit");
    assert.equal(jsonRecords(uncertaintyExit.stdout())[0]?.operation, "exit");
    assert.deepEqual(await uncertaintyAttach.wait(), { code: 0, signal: null });
    assert.equal(await leaseExists(uncertaintyWorkspace, "installed_control_uncertainty"), false);
  } finally {
    if (!uncertaintyAttach.child.killed) await uncertaintyAttach.reap();
  }

  const blockedWorkspace = join(invocationRoot, "blocked-control");
  await mkdir(blockedWorkspace);
  const blockedManifest = await writeManifest({
    workspace: blockedWorkspace,
    taskId: "installed_blocked_control"
  });
  const blockedRunRoot = join(blockedWorkspace, ".normproof", "runs", "installed_blocked_control");
  await mkdir(blockedRunRoot, { recursive: true });
  await writeFile(join(blockedRunRoot, "current-proof-publication.json"), "{not-json\n");
  const blockedAttach = start(blockedWorkspace, [
    "attach", "--json", "--manifest", blockedManifest, "--", process.execPath, "-e", "process.stdin.resume()"
  ]);
  try {
    await blockedAttach.waitForText("control-only");
    const blockedControl = await completed(blockedWorkspace, [
      "control", "--json", "--manifest", blockedManifest, "--", "/np", "checkpoint"
    ], 70, "installed_blocked_control_projection");
    assert.deepEqual(
      {
        status: jsonRecords(blockedControl.stdout())[0]?.status,
        operation: jsonRecords(blockedControl.stdout())[0]?.operation,
        mutation: jsonRecords(blockedControl.stdout())[0]?.mutation
      },
      { status: "blocked", operation: "checkpoint", mutation: "not_started" }
    );
    const blockedExit = await completed(blockedWorkspace, [
      "control", "--json", "--manifest", blockedManifest, "--", "/np", "exit"
    ], 0, "installed_blocked_control_exit");
    assert.equal(jsonRecords(blockedExit.stdout())[0]?.operation, "exit");
    assert.deepEqual(await blockedAttach.wait(), { code: 0, signal: null });
    assert.equal(await leaseExists(blockedWorkspace, "installed_blocked_control"), false);
  } finally {
    if (!blockedAttach.child.killed) await blockedAttach.reap();
  }

  const humanWorkspace = join(invocationRoot, "human-streams");
  await mkdir(humanWorkspace);
  const humanManifest = await writeManifest({
    workspace: humanWorkspace,
    taskId: "installed_human_streams"
  });
  const human = await completed(humanWorkspace, [
    "attach", "--manifest", humanManifest, "--", process.execPath, "-e",
    "process.stdout.write('installed-human-out'); process.stderr.write('installed-human-error')"
  ], 0, "human_streams");
  assert.equal(human.stdout(), "installed-human-out");
  assert.match(human.stderr(), /installed-human-error$/);
  assert.doesNotMatch(human.stdout(), /installed-human-error/);
  assert.doesNotMatch(human.stderr(), /installed-human-out/);
  assert.equal(await leaseExists(humanWorkspace, "installed_human_streams"), false);

  const nonzeroWorkspace = join(invocationRoot, "nonzero");
  await mkdir(nonzeroWorkspace);
  const nonzeroManifest = await writeManifest({ workspace: nonzeroWorkspace, taskId: "installed_nonzero" });
  await completed(nonzeroWorkspace, [
    "attach", "--manifest", nonzeroManifest, "--", process.execPath, "-e", "process.exit(23)"
  ], 23, "nonzero_child");
  assert.equal(await leaseExists(nonzeroWorkspace, "installed_nonzero"), false);

  const childSignalWorkspace = join(invocationRoot, "child-signal");
  await mkdir(childSignalWorkspace);
  const childSignalManifest = await writeManifest({
    workspace: childSignalWorkspace,
    taskId: "installed_child_signal"
  });
  await completed(childSignalWorkspace, [
    "attach", "--json", "--manifest", childSignalManifest, "--",
    process.execPath, "-e", "process.kill(process.pid, 'SIGTERM')"
  ], 143, "child_signal");
  assert.equal(await leaseExists(childSignalWorkspace, "installed_child_signal"), false);

  for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]] as const) {
    const workspace = join(invocationRoot, signal.toLowerCase());
    await mkdir(workspace);
    const taskId = `installed_${signal.toLowerCase()}`;
    const manifestPath = await writeManifest({ workspace, taskId });
    const child = start(workspace, [
      "attach", "--json", "--manifest", manifestPath, "--", process.execPath, "-e",
      "process.stdout.write('installed-ready\\n'); process.stdin.resume(); setInterval(() => {}, 1000)"
    ]);
    await child.waitForText("installed-ready");
    child.child.kill(signal);
    assert.deepEqual(await child.wait(), { code, signal: null });
    assert.equal(await leaseExists(workspace, taskId), false);
    assert.doesNotMatch(child.stderr(), /DEP\d+|FileHandle/);
    scenarios.push(signal.toLowerCase());
  }

  const invalidInvocation = await completed(invocationRoot, ["attach"], 64, "invalid_invocation");
  assert.match(invalidInvocation.stderr(), /invalid_invocation|child_command_missing/);

  const invalidWorkspace = join(invocationRoot, "invalid-workspace");
  await mkdir(invalidWorkspace);
  const invalidManifest = await writeManifest({
    workspace: invalidWorkspace,
    taskId: "installed_invalid_workspace",
    workspaceValue: "../../outside"
  });
  await completed(invalidWorkspace, [
    "attach", "--json", "--manifest", invalidManifest, "--", process.execPath, "-e", "process.exit(0)"
  ], 65, "invalid_workspace");
  await assert.rejects(access(join(
    invalidWorkspace,
    ".normproof",
    "runs",
    "installed_invalid_workspace"
  )));

  const resourcePath = join(input.packageRoot, "norm-packs", "software-completion-v0", "profile.json");
  const resource = await readFile(resourcePath);
  await rm(resourcePath);
  try {
    const missingWorkspace = join(invocationRoot, "missing-resource");
    await mkdir(missingWorkspace);
    const missingManifest = await writeManifest({
      workspace: missingWorkspace,
      taskId: "installed_missing_resource"
    });
    const missing = await completed(missingWorkspace, [
      "attach", "--json", "--manifest", missingManifest, "--", process.execPath, "-e", "process.exit(0)"
    ], 65, "missing_resource");
    assert.match(missing.stdout(), /norm_context_resolution_failed|profile/);
    assert.equal(await leaseExists(missingWorkspace, "installed_missing_resource"), false);
  } finally {
    await writeFile(resourcePath, resource);
    await chmod(resourcePath, 0o644);
  }
  const stubborn = new InstalledProcess(process.execPath, [
    "-e",
    "const {spawn}=require('node:child_process'); spawn(process.execPath,['-e',\"process.on('SIGTERM',()=>{}); setInterval(()=>{},1000)\"],{stdio:'ignore'}); process.stdout.write('stubborn-ready\\n'); process.on('SIGTERM',()=>process.exit(0)); setInterval(()=>{},1000)"
  ], invocationRoot, input.environment);
  await stubborn.waitForText("stubborn-ready");
  await stubborn.reap();
  scenarios.push("stubborn_group_cleanup");
  return scenarios;
}

export async function verifyInstalledTerminal(input: {
  root: string;
  bin: string;
  environment: NodeJS.ProcessEnv;
}): Promise<string[]> {
  const workspace = join(input.root, "installed terminal 雪");
  await mkdir(workspace);
  const taskId = "installed_native_terminal";
  const manifestPath = await writeManifest({ workspace, taskId });
  const expectedArgs = ["", "two words", "雪", "--child-option"];
  const program = [
    "process.stdin.setRawMode(true);",
    "process.stdout.write('STATE:' + JSON.stringify({",
    "  stdin: process.stdin.isTTY, stdout: process.stdout.isTTY, stderr: process.stderr.isTTY,",
    "  argv: process.argv.slice(1), cwd: process.cwd(),",
    "  columns: process.stdout.columns, rows: process.stdout.rows",
    "}) + '\\r\\n');",
    "process.on('SIGWINCH', () => process.stdout.write(`RESIZE:${process.stdout.columns}x${process.stdout.rows}\\r\\n`));",
    "process.stdin.once('data', data => {",
    "  process.stdout.write(`RAW:${data.toString('hex')}\\r\\n`);",
    "  process.exit(19);",
    "});"
  ].join("");
  const terminal = spawnPty(input.bin, [
    "attach", "--terminal", "--manifest", manifestPath, "--",
    process.execPath, "-e", program, ...expectedArgs
  ], {
    cwd: workspace,
    env: { ...input.environment },
    cols: 92,
    rows: 32,
    encoding: null
  });
  let output = "";
  terminal.onData((data) => {
    output += Buffer.isBuffer(data) ? data.toString("utf8") : data;
  });
  const exit = new Promise<{ exitCode: number; signal?: number }>((resolveExit) => {
    terminal.onExit(resolveExit);
  });
  const waitFor = async (expected: string): Promise<void> => {
    const deadline = Date.now() + installedProcessDeadlineMs;
    while (!output.includes(expected)) {
      if (Date.now() >= deadline) {
        throw new Error(`installed terminal did not emit ${expected}; output=${output}`);
      }
      await new Promise((resolvePromise) => setImmediate(resolvePromise));
    }
  };
  try {
    await waitFor("STATE:");
    const stateLine = output.split(/\r?\n/).find((line) => line.startsWith("STATE:"));
    assert.ok(stateLine);
    assert.deepEqual(JSON.parse(stateLine.slice("STATE:".length)), {
      stdin: true,
      stdout: true,
      stderr: true,
      argv: expectedArgs,
      cwd: workspace,
      columns: 92,
      rows: 32
    });

    terminal.resize(104, 43);
    await waitFor("RESIZE:104x43");
    const raw = "雪/np exit\u001b[A";
    terminal.write(raw);
    const settled = await Promise.race([
      exit,
      new Promise<never>((_resolve, reject) => setTimeout(
        () => reject(new Error(`installed terminal did not exit; output=${output}`)),
        installedProcessDeadlineMs
      ))
    ]);
    assert.deepEqual(settled, { exitCode: 19, signal: 0 });
    assert.match(output, new RegExp(`RAW:${Buffer.from(raw).toString("hex")}`));
    assert.equal(await leaseExists(workspace, taskId), false);
  } catch (error) {
    try { terminal.kill("SIGKILL"); } catch { /* already settled */ }
    throw error;
  }

  const controlWorkspace = join(input.root, "installed terminal control 雪");
  await mkdir(controlWorkspace);
  const controlTaskId = "installed_terminal_control";
  const controlManifestPath = await writeManifest({
    workspace: controlWorkspace,
    taskId: controlTaskId,
    verificationFails: true
  });
  const controlProgram = [
    "process.stdin.setRawMode(true);",
    "process.stdout.write('CONTROL_STATE\\r\\n');",
    "process.stdin.once('data', data => { process.stdout.write('CONTROL_RAW:' + data.toString('hex') + '\\r\\n'); process.exit(19); });"
  ].join("");
  const controlShell = [
    '"$NORMPROOF_BIN" attach --terminal --manifest "$NORMPROOF_MANIFEST" -- "$NORMPROOF_NODE" -e "$NORMPROOF_PROGRAM"',
    "attach_status=$?",
    "printf 'SHELL_ALIVE:%s\\r\\n' \"$attach_status\"",
    "printf 'SHELL_AFTER_PID:%s\\r\\n' \"$$\""
  ].join("\n");
  const controlTerminal = spawnPty("/bin/sh", ["-c", controlShell], {
    cwd: controlWorkspace,
    env: {
      ...input.environment,
      NORMPROOF_BIN: input.bin,
      NORMPROOF_MANIFEST: controlManifestPath,
      NORMPROOF_NODE: process.execPath,
      NORMPROOF_PROGRAM: controlProgram
    },
    cols: 92,
    rows: 32,
    encoding: null
  });
  let controlOutput = "";
  controlTerminal.onData((data) => {
    controlOutput += Buffer.isBuffer(data) ? data.toString("utf8") : data;
  });
  const controlExit = new Promise<{ exitCode: number; signal?: number }>((resolveExit) => {
    controlTerminal.onExit(resolveExit);
  });
  const controlOutputReady = /CONTROL_STATE\r*\n$/;
  const waitForControl = async (): Promise<void> => {
    const deadline = Date.now() + installedProcessDeadlineMs;
    while (!controlOutputReady.test(controlOutput)) {
      if (Date.now() >= deadline) {
        throw new Error(`installed terminal control fixture did not emit a complete CONTROL_STATE line; output=${controlOutput}`);
      }
      await new Promise((resolvePromise) => setImmediate(resolvePromise));
    }
  };
  const runControl = async (
    args: readonly string[],
    label: string,
    expectedCode = 0
  ): Promise<Record<string, unknown>> => {
    const control = new InstalledProcess(
      input.bin,
      ["control", "--json", "--manifest", controlManifestPath, "--", ...args],
      controlWorkspace,
      input.environment
    );
    assert.deepEqual(
      await control.wait(),
      { code: expectedCode, signal: null },
      `${label} exit: stdout=${control.stdout()} stderr=${control.stderr()}`
    );
    assert.equal(control.stderr(), "", `${label} stderr`);
    const records = jsonRecords(control.stdout());
    assert.equal(records.length, 1, `${label} must return one response`);
    return records[0] ?? {};
  };
  const runHumanControl = async (
    args: readonly string[],
    label: string,
    expectedCode = 0
  ): Promise<string> => {
    const control = new InstalledProcess(
      input.bin,
      ["control", "--manifest", controlManifestPath, "--", ...args],
      controlWorkspace,
      input.environment
    );
    assert.deepEqual(
      await control.wait(),
      { code: expectedCode, signal: null },
      `${label} exit: stdout=${control.stdout()} stderr=${control.stderr()}`
    );
    assert.equal(control.stderr(), "", `${label} stderr`);
    return control.stdout();
  };
  try {
    await waitForControl();
    const controlRunRoot = join(controlWorkspace, ".normproof", "runs", controlTaskId);
    const controlDescriptorPath = join(controlRunRoot, "local-control-endpoint.json");
    const controlDescriptor = JSON.parse(await readFile(controlDescriptorPath, "utf8")) as {
      runId: string;
      sessionId: string;
      processId: number;
      processStartIdentity: number;
      endpointId: string;
      socketPath: string;
    };
    const controlLeasePath = join(controlRunRoot, "session-lease.json");
    const controlLease = JSON.parse(await readFile(controlLeasePath, "utf8")) as {
      sessionId: string;
      processId: number;
      childProcessId: number;
      controlledProcessGroupId: number;
      controlledSessionId: number;
    };
    const controlSocketPath = controlDescriptor.socketPath;
    const controlEndpointDirectory = dirname(controlSocketPath);
    assert.equal((await lstat(controlDescriptorPath)).isFile(), true);
    assert.equal((await lstat(controlSocketPath)).isSocket(), true);
    assert.deepEqual(
      {
        runId: controlDescriptor.runId,
        sessionId: controlDescriptor.sessionId,
        processId: controlDescriptor.processId,
        endpointId: controlDescriptor.endpointId.length > 0
      },
      {
        runId: controlTaskId,
        sessionId: controlLease.sessionId,
        processId: controlLease.processId,
        endpointId: true
      }
    );
    assert.equal(controlDescriptor.processStartIdentity > 0, true);

    const outerShellProcessId = controlTerminal.pid;
    const presentIdentity = (label: string, processId: number) => {
      const inspection = inspectLinuxProcessIdentity(processId);
      assert.equal(inspection.status, "present", `${label} identity: ${JSON.stringify(inspection)}`);
      if (inspection.status !== "present") throw new Error(`${label} identity is not observable`);
      return inspection.identity;
    };
    const outerShellIdentity = presentIdentity("outer shell", outerShellProcessId);
    const attachIdentity = presentIdentity("attach process", controlLease.processId);
    const managedLeaderIdentity = presentIdentity("managed PTY leader", controlLease.childProcessId);
    const managedSessionInspection = inspectLinuxProcessSession(controlLease.controlledSessionId);
    assert.equal(
      managedSessionInspection.status,
      "present",
      `managed process session: ${JSON.stringify(managedSessionInspection)}`
    );
    if (managedSessionInspection.status !== "present") {
      throw new Error("managed process session is not observable");
    }
    const managedProcessIdentityRecord = {
      outerShell: outerShellIdentity,
      attach: attachIdentity,
      managedLeader: managedLeaderIdentity,
      managedProcessGroupId: controlLease.controlledProcessGroupId,
      managedSessionId: controlLease.controlledSessionId,
      managedSession: managedSessionInspection
    };
    assert.notEqual(outerShellIdentity.sessionId, controlLease.controlledSessionId, JSON.stringify(managedProcessIdentityRecord));
    assert.notEqual(outerShellIdentity.processGroupId, controlLease.controlledProcessGroupId, JSON.stringify(managedProcessIdentityRecord));
    assert.notEqual(attachIdentity.processGroupId, controlLease.controlledProcessGroupId, JSON.stringify(managedProcessIdentityRecord));
    assert.notEqual(attachIdentity.sessionId, controlLease.controlledSessionId, JSON.stringify(managedProcessIdentityRecord));
    assert.equal(managedLeaderIdentity.processGroupId, controlLease.controlledProcessGroupId, JSON.stringify(managedProcessIdentityRecord));
    assert.equal(managedLeaderIdentity.sessionId, controlLease.controlledSessionId, JSON.stringify(managedProcessIdentityRecord));
    assert.equal(managedSessionInspection.processGroupIds.includes(controlLease.controlledProcessGroupId), true, JSON.stringify(managedProcessIdentityRecord));
    assert.equal(inspectProcessPresence(-controlLease.controlledProcessGroupId).status, "present", JSON.stringify(managedProcessIdentityRecord));
    const outputBeforeControl = controlOutput;
    const terminalStatus = await runControl(["/np", "status"], "installed terminal status");
    assert.deepEqual(
      { status: terminalStatus.status, operation: terminalStatus.operation },
      { status: "completed", operation: "status" }
    );
    assert.equal(controlOutput, outputBeforeControl, "status control must not change PTY bytes");

    const terminalDelivery = await runControl(
      ["/np", "send", "task"],
      "installed terminal delivery",
      70
    );
    assert.deepEqual(
      {
        status: terminalDelivery.status,
        operation: terminalDelivery.operation,
        mutation: terminalDelivery.mutation
      },
      { status: "handoff_required", operation: "send", mutation: "not_started" }
    );
    assert.equal(controlOutput, outputBeforeControl, "handoff control must not change PTY bytes");

    const taskHandoff = await runControl(["/np", "handoff", "task"], "installed terminal task handoff");
    assert.deepEqual(
      {
        status: taskHandoff.status,
        operation: taskHandoff.operation,
        mutation: taskHandoff.mutation,
        handoffState: (taskHandoff.handoff as Record<string, unknown> | undefined)?.state,
        handoffKind: (taskHandoff.handoff as Record<string, unknown> | undefined)?.kind
      },
      {
        status: "completed",
        operation: "prepare_handoff",
        mutation: "completed",
        handoffState: "prepared",
        handoffKind: "task"
      }
    );
    const handoffId = String((taskHandoff.handoff as Record<string, unknown>).handoffId);
    const taskPacketHash = String((taskHandoff.handoff as Record<string, unknown>).packetHash);
    assert.match(handoffId, /^handoff_[a-f0-9]{64}$/);
    assert.match(taskPacketHash, /^[a-f0-9]{64}$/);
    assert.equal(controlOutput, outputBeforeControl, "task preparation must not change PTY bytes");

    const taskConfirmation = await runControl(
      ["/np", "confirm", "handoff", handoffId],
      "installed terminal task handoff confirmation"
    );
    assert.deepEqual(
      {
        status: taskConfirmation.status,
        operation: taskConfirmation.operation,
        mutation: taskConfirmation.mutation,
        handoffState: (taskConfirmation.handoff as Record<string, unknown> | undefined)?.state
      },
      {
        status: "completed",
        operation: "confirm_handoff",
        mutation: "completed",
        handoffState: "confirmed"
      }
    );
    assert.match(
      String((taskConfirmation.handoff as Record<string, unknown>).confirmationId),
      /^confirmation_[a-f0-9]{64}$/
    );
    assert.equal(controlOutput, outputBeforeControl, "task confirmation must not change PTY bytes");

    const taskConfirmationReplay = await runControl(
      ["/np", "confirm", "handoff", handoffId],
      "installed terminal task handoff confirmation replay"
    );
    assert.deepEqual(
      {
        status: taskConfirmationReplay.status,
        operation: taskConfirmationReplay.operation,
        mutation: taskConfirmationReplay.mutation,
        handoffState: (taskConfirmationReplay.handoff as Record<string, unknown> | undefined)?.state,
        reused: (taskConfirmationReplay.handoff as Record<string, unknown> | undefined)?.reused
      },
      {
        status: "completed",
        operation: "confirm_handoff",
        mutation: "not_started",
        handoffState: "reused",
        reused: true
      }
    );
    assert.equal(controlOutput, outputBeforeControl, "handoff replay must not change PTY bytes");

    const outputBeforeRepairHandoff = controlOutput;
    for (const [command, operation] of [
      [["/np", "checkpoint"], "checkpoint"],
      [["/np", "verify", "1"], "verify"],
      [["/np", "gate"], "gate"],
      [["/np", "start"], "start"],
      [["/np", "next"], "next"],
      [["/np", "repair"], "repair"],
      [["/np", "next"], "next"]
    ] as const) {
      const result = await runControl(command, `installed terminal repair ${operation}`);
      assert.deepEqual(
        { status: result.status, operation: result.operation },
        { status: "completed", operation }
      );
    }

    const repairReadyStatus = await runControl(["/np", "status"], "installed terminal repair ready status");
    assert.match(
      String(repairReadyStatus.message),
      /repairControlStateKind=delivery_ready/,
      `repair-ready status: ${JSON.stringify(repairReadyStatus)}`
    );
    assert.match(
      String(repairReadyStatus.message),
      /repairControlLoopId=(?!none)/,
      `repair-ready loop status: ${JSON.stringify(repairReadyStatus)}`
    );
    assert.match(
      String(repairReadyStatus.message),
      /repairControlActiveRoundNumber=(?!none)/,
      `repair-ready round status: ${JSON.stringify(repairReadyStatus)}`
    );
    assert.match(
      String(repairReadyStatus.message),
      /currentRepairRoundId=(?!none)/,
      `repair-ready generation status: ${JSON.stringify(repairReadyStatus)}`
    );

    const repairHandoff = await runControl(
      ["/np", "handoff", "repair"],
      "installed terminal repair handoff"
    );
    assert.deepEqual(
      {
        status: repairHandoff.status,
        operation: repairHandoff.operation,
        mutation: repairHandoff.mutation,
        handoffState: (repairHandoff.handoff as Record<string, unknown> | undefined)?.state,
        handoffKind: (repairHandoff.handoff as Record<string, unknown> | undefined)?.kind
      },
      {
        status: "completed",
        operation: "prepare_handoff",
        mutation: "completed",
        handoffState: "prepared",
        handoffKind: "repair"
      }
    );
    const repairHandoffDetail = repairHandoff.handoff as Record<string, unknown>;
    const repairHandoffId = String(repairHandoffDetail.handoffId);
    const repairPacketHash = String(repairHandoffDetail.packetHash);
    assert.match(repairHandoffId, /^handoff_[a-f0-9]{64}$/);
    assert.match(repairPacketHash, /^[a-f0-9]{64}$/);
    const repairConfirmation = await runControl(
      ["/np", "confirm", "handoff", repairHandoffId],
      "installed terminal repair handoff confirmation"
    );
    assert.deepEqual(
      {
        status: repairConfirmation.status,
        operation: repairConfirmation.operation,
        mutation: repairConfirmation.mutation,
        handoffState: (repairConfirmation.handoff as Record<string, unknown> | undefined)?.state
      },
      {
        status: "completed",
        operation: "confirm_handoff",
        mutation: "completed",
        handoffState: "confirmed"
      }
    );
    const repairConfirmationId = String(
      (repairConfirmation.handoff as Record<string, unknown>).confirmationId
    );
    assert.match(repairConfirmationId, /^confirmation_[a-f0-9]{64}$/);

    const dispatch = await runControl(
      ["/np", "next"],
      "installed terminal repair handoff dispatch"
    );
    assert.deepEqual(
      { status: dispatch.status, operation: dispatch.operation, mutation: dispatch.mutation },
      { status: "completed", operation: "next", mutation: "completed" }
    );

    const packetPath = String(repairHandoffDetail.packetPath);
    const repairPacket = JSON.parse(
      await readFile(join(controlRunRoot, packetPath), "utf8")
    ) as {
      repairPacketId: string;
      targetCheckpointId: string;
      instructions: Array<{ kind: string }>;
    };
    await writeFile(join(controlWorkspace, "result.txt"), "complete\n", "utf8");
    await writeFile(join(controlWorkspace, "repair-result.json"), `${JSON.stringify({
      type: "normproof.repair_result",
      version: AGENT_PROTOCOL_VERSION,
      runId: controlTaskId,
      repairPacketId: repairPacket.repairPacketId,
      checkpointId: repairPacket.targetCheckpointId,
      status: "applied",
      completedInstructionKinds: repairPacket.instructions.map(({ kind }) => kind)
    })}\n`, "utf8");
    const repairIntake = await runControl(
      [
        "/np", "intake", "repair", "handoff", repairHandoffId,
        repairConfirmationId, "repair-result.json"
      ],
      "installed terminal repair result handoff intake"
    );
    assert.deepEqual(
      { status: repairIntake.status, operation: repairIntake.operation, mutation: repairIntake.mutation },
      { status: "completed", operation: "intake_repair", mutation: "completed" }
    );
    const repairResultEntries = await readdir(join(controlRunRoot, "repair-result"));
    const repairResultId = repairResultEntries
      .find((entry) => entry.endsWith(".meta.json"))
      ?.slice(0, -".meta.json".length);
    assert.match(repairResultId ?? "", /^repair_result_(?:delivery|confirmation)_[a-f0-9]{64}$/);
    const reconciliationReady = await runControl(
      ["/np", "next"],
      "installed terminal repair reconciliation readiness"
    );
    assert.deepEqual(
      { status: reconciliationReady.status, operation: reconciliationReady.operation },
      { status: "completed", operation: "next" }
    );
    const reconciliation = await runControl(
      ["/np", "reconcile", "repair", repairResultId!],
      "installed terminal repair handoff reconciliation"
    );
    assert.deepEqual(
      { status: reconciliation.status, operation: reconciliation.operation, mutation: reconciliation.mutation },
      { status: "completed", operation: "reconcile_repair", mutation: "completed" }
    );
    const completionCandidate = await runControl(
      ["/np", "next"],
      "installed terminal repair handoff completion candidate"
    );
    assert.deepEqual(
      { status: completionCandidate.status, operation: completionCandidate.operation },
      { status: "completed", operation: "next" }
    );

    const completeJsonStatus = await runControl(["/np", "status"], "installed terminal complete JSON status");
    const completeJsonMessage = String(completeJsonStatus.message);
    const completeGuidance = completeJsonStatus.guidance as Record<string, unknown> | undefined;
    assert.deepEqual(
      {
        workflowPhase: completeGuidance?.workflowPhase,
        operatorCondition: completeGuidance?.operatorCondition,
        actionKind: completeGuidance?.actionKind,
        recommendedCommand: completeGuidance?.recommendedCommand,
        requiresExternalInput: completeGuidance?.requiresExternalInput,
        blockingClass: completeGuidance?.blockingClass,
        sourceOwner: completeGuidance?.sourceOwner,
        previewAvailable: completeGuidance?.previewAvailable,
        publicationAvailable: completeGuidance?.publicationAvailable,
        proofEvidence: completeGuidance?.proofEvidence,
        proofTruth: completeGuidance?.proofTruth,
        finalizationAllowed: completeGuidance?.finalizationAllowed
      },
      {
        workflowPhase: "repair_control",
        operatorCondition: "repair_packet_required",
        actionKind: "run_command",
        recommendedCommand: "/np execute",
        requiresExternalInput: false,
        blockingClass: "repair_control",
        sourceOwner: "repair-control",
        previewAvailable: false,
        publicationAvailable: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }
    );
    assert.equal(
      Buffer.byteLength(completeJsonMessage, "utf8") > 4096,
      true,
      `complete status must exceed the retired text bound: ${Buffer.byteLength(completeJsonMessage, "utf8")}`
    );
    for (const field of [
      `operatorHandoffTaskPacketHash=${taskPacketHash}`,
      `operatorHandoffRepairPacketHash=${repairPacketHash}`,
      "operatorHandoffProofEvidence=false",
      "operatorHandoffProofTruth=false",
      "operatorHandoffFinalizationAllowed=false",
      "durableStateValid=true",
      "durableStateInvalidReason=none",
      "mutationsBlocked=false",
      "publicationState=none",
      "ownershipCleanupStatus=not_applicable"
    ]) {
      assert.match(completeJsonMessage, new RegExp(field.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")));
    }
    assert.match(completeJsonMessage, /\nnote=[^\n]+$/);
    const completeHumanStatus = await runHumanControl(["/np", "status"], "installed terminal complete human status");
    for (const field of [
      "guidance.workflowPhase=repair_control",
      "guidance.operatorCondition=repair_packet_required",
      "guidance.actionKind=run_command",
      "guidance.recommendedCommand=/np execute",
      "guidance.requiresExternalInput=false",
      "guidance.blockingClass=repair_control",
      "guidance.sourceOwner=repair-control",
      "guidance.proofEvidence=false",
      "guidance.proofTruth=false",
      "guidance.finalizationAllowed=false"
    ]) {
      assert.match(completeHumanStatus, new RegExp(field.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")));
    }
    assert.match(completeHumanStatus, /\nnote=[^\n]+\r?\n$/);
    assert.equal(completeHumanStatus.trimEnd(), completeJsonMessage, "human and JSON status messages must match");

    assert.equal(controlOutput, outputBeforeRepairHandoff, "repair handoff workflow must not change PTY bytes");

    const terminalExit = await runControl(["/np", "exit"], "installed terminal exit");
    assert.deepEqual(
      { status: terminalExit.status, operation: terminalExit.operation },
      { status: "completed", operation: "exit" }
    );
    const shellAfterReady = /SHELL_AFTER_PID:\d+\r*\n/;
    const shellAfterDeadline = Date.now() + installedProcessDeadlineMs;
    while (!shellAfterReady.test(controlOutput)) {
      if (Date.now() >= shellAfterDeadline) {
        throw new Error(`installed terminal control did not emit a complete shell identity line; output=${controlOutput}`);
      }
      await new Promise((resolvePromise) => setImmediate(resolvePromise));
    }
    const controlSettled = await Promise.race([
      controlExit,
      new Promise<never>((_resolve, reject) => setTimeout(
        () => reject(new Error(`installed terminal control did not exit; output=${controlOutput}`)),
        installedProcessDeadlineMs
      ))
    ]);
    assert.deepEqual(controlSettled, { exitCode: 0, signal: 0 });
    assert.match(controlOutput, /SHELL_ALIVE:0\r*\n/);
    const shellAfterPid = controlOutput.match(/SHELL_AFTER_PID:(\d+)\r*\n/)?.[1];
    assert.equal(shellAfterPid, String(outerShellProcessId));
    assert.doesNotMatch(controlOutput, /CONTROL_RAW:/);
    assert.equal(await leaseExists(controlWorkspace, controlTaskId), false);
    const waitForAbsence = async (label: string, absent: () => boolean): Promise<void> => {
      const deadline = Date.now() + installedProcessDeadlineMs;
      while (!absent()) {
        if (Date.now() >= deadline) {
          throw new Error(`${label} did not become absent: ${JSON.stringify(managedProcessIdentityRecord)}`);
        }
        await new Promise((resolvePromise) => setImmediate(resolvePromise));
      }
    };
    await waitForAbsence(
      "managed PTY leader",
      () => inspectLinuxProcessIdentity(controlLease.childProcessId).status === "absent"
    );
    await waitForAbsence(
      "managed process group",
      () => inspectProcessPresence(-controlLease.controlledProcessGroupId).status === "absent"
    );
    await waitForAbsence(
      "managed process session",
      () => inspectLinuxProcessSession(controlLease.controlledSessionId).status === "absent"
    );
    await waitForAbsence(
      "attach process",
      () => inspectLinuxProcessIdentity(controlLease.processId).status === "absent"
    );
    await assert.rejects(access(controlDescriptorPath));
    await assert.rejects(access(controlSocketPath));
    await assert.rejects(access(controlEndpointDirectory));
    await assert.rejects(access(controlLeasePath));
    const closedControl = new InstalledProcess(
      input.bin,
      ["control", "--json", "--manifest", controlManifestPath, "--", "/np", "status"],
      controlWorkspace,
      input.environment
    );
    assert.deepEqual(
      await closedControl.wait(),
      { code: 65, signal: null },
      `closed endpoint control exit: stdout=${closedControl.stdout()} stderr=${closedControl.stderr()}`
    );
    const closedRecords = jsonRecords(closedControl.stdout());
    assert.deepEqual(
      {
        status: closedRecords[0]?.status,
        operation: closedRecords[0]?.operation,
        mutation: closedRecords[0]?.mutation
      },
      { status: "endpoint_unavailable", operation: "status", mutation: "not_started" }
    );
  } catch (error) {
    try { controlTerminal.kill("SIGKILL"); } catch { /* already settled */ }
    throw error;
  }
  return ["native_terminal", "installed_terminal_control"];
}

export async function leaseExists(workspace: string, taskId: string): Promise<boolean> {
  try {
    await access(join(workspace, ".normproof", "runs", taskId, "session-lease.json"));
    return true;
  } catch {
    return false;
  }
}

async function verifyInstalledPublication(input: {
  bin: string;
  environment: NodeJS.ProcessEnv;
}): Promise<string[]> {
  const scenarios: string[] = [];
  const publishFixture = await seedAdmittedPublicationCandidate("installed_publication");
  externalWorkspaces.add(publishFixture.workspace);
  const publish = new InstalledProcess(input.bin, [
    "attach", "--json", "--manifest", publishFixture.manifestPath, "--",
    process.execPath, "-e", "process.stdout.write('installed-ready\\n'); process.stdin.resume(); setInterval(() => {}, 1000)"
  ], publishFixture.workspace, input.environment);
  await publish.waitForText("installed-ready");
  publish.child.stdin.write("/np status\n");
  await publish.waitForText('"operation":"status"');
  publish.child.stdin.write("/np publish\n");
  await publish.waitForText('"operation":"publish"');
  publish.child.stdin.write("/np exit\n");
  assert.deepEqual(await publish.wait(120_000), { code: 0, signal: null });
  const publishRecords = jsonRecords(publish.stdout());
  const status = publishRecords.find(({ event, data }) =>
    event === "command_result" && (data as { operation?: string }).operation === "status");
  assert.deepEqual(status?.data, { operation: "status", outcome: "completed" });
  const publication = publishRecords.find(({ event, data }) =>
    event === "command_result" && (data as { operation?: string }).operation === "publish");
  assert.ok(publication);
  const publicationData = publication.data as Record<string, unknown>;
  assert.deepEqual(Object.keys(publicationData).sort(), [
    "allowedPublicationCommand", "durableMutationMayHaveOccurred", "durableMutationPerformed",
    "inspectionStatus", "manualIntervention", "mutationRestriction", "mutationsBlocked", "operation",
    "operatorAction", "operatorCondition", "outcome", "proofAuthorityExists", "recoveryRequired",
    "retrySafety", "storeReason", "storeStatus"
  ].sort());
  assert.deepEqual({
    operation: publicationData.operation,
    outcome: publicationData.outcome,
    storeStatus: publicationData.storeStatus,
    storeReason: publicationData.storeReason,
    inspectionStatus: publicationData.inspectionStatus,
    mutationRestriction: publicationData.mutationRestriction,
    recoveryRequired: publicationData.recoveryRequired,
    durableMutationPerformed: publicationData.durableMutationPerformed,
    operatorCondition: publicationData.operatorCondition,
    operatorAction: publicationData.operatorAction,
    proofAuthorityExists: publicationData.proofAuthorityExists,
    mutationsBlocked: publicationData.mutationsBlocked,
    durableMutationMayHaveOccurred: publicationData.durableMutationMayHaveOccurred,
    allowedPublicationCommand: publicationData.allowedPublicationCommand,
    retrySafety: publicationData.retrySafety,
    manualIntervention: publicationData.manualIntervention
  }, {
    operation: "publish",
    outcome: "succeeded",
    storeStatus: "published",
    storeReason: "publication_committed",
    inspectionStatus: "valid",
    mutationRestriction: "published_terminal",
    recoveryRequired: false,
    durableMutationPerformed: true,
    operatorCondition: "valid_settled_current",
    operatorAction: "accept_current_authority",
    proofAuthorityExists: true,
    mutationsBlocked: true,
    durableMutationMayHaveOccurred: true,
    allowedPublicationCommand: "none",
    retrySafety: "not_needed",
    manualIntervention: "none"
  });
  await access(join(publishFixture.runRoot, "current-proof-publication.json"), fsConstants.R_OK);
  assert.equal(await leaseExists(publishFixture.workspace, "installed_publication"), false);
  assert.equal(publish.stderr(), "");
  scenarios.push("publication");

  const recoveryFixture = await seedAdmittedPublicationCandidate("installed_recovery");
  externalWorkspaces.add(recoveryFixture.workspace);
  const publisher = new PublicationProcess({
    mode: "publish",
    manifestPath: recoveryFixture.manifestPath,
    profileResourceRoot: recoveryFixture.profileResourceRoot,
    boundaries: ["uncertainty_durable"]
  });
  publicationProcesses.add(publisher);
  publisher.sendStart();
  await publisher.killAt("uncertainty_durable");

  const recovery = new InstalledProcess(input.bin, [
    "attach", "--json", "--manifest", recoveryFixture.manifestPath, "--",
    process.execPath, "-e", "process.stdin.resume()"
  ], recoveryFixture.workspace, input.environment);
  await recovery.waitForText("control-only");
  recovery.child.stdin.write("/np recover publication\n");
  await recovery.waitForText('"operation":"recover_publication"');
  recovery.child.stdin.write("/np exit\n");
  assert.deepEqual(await recovery.wait(120_000), { code: 0, signal: null });
  const recoveryResult = jsonRecords(recovery.stdout()).find(({ event, data }) =>
    event === "command_result" && (data as { operation?: string }).operation === "recover_publication");
  const recoveryData = recoveryResult?.data as Record<string, unknown>;
  assert.deepEqual(Object.keys(recoveryData).sort(), Object.keys(publicationData).sort());
  assert.deepEqual({
    operation: recoveryData.operation,
    outcome: recoveryData.outcome,
    storeStatus: recoveryData.storeStatus,
    storeReason: recoveryData.storeReason,
    inspectionStatus: recoveryData.inspectionStatus,
    mutationRestriction: recoveryData.mutationRestriction,
    recoveryRequired: recoveryData.recoveryRequired,
    durableMutationPerformed: recoveryData.durableMutationPerformed,
    operatorCondition: recoveryData.operatorCondition,
    operatorAction: recoveryData.operatorAction,
    proofAuthorityExists: recoveryData.proofAuthorityExists,
    mutationsBlocked: recoveryData.mutationsBlocked,
    durableMutationMayHaveOccurred: recoveryData.durableMutationMayHaveOccurred,
    allowedPublicationCommand: recoveryData.allowedPublicationCommand,
    retrySafety: recoveryData.retrySafety,
    manualIntervention: recoveryData.manualIntervention
  }, {
    operation: "recover_publication",
    outcome: "succeeded",
    storeStatus: "not_attempted",
    storeReason: null,
    inspectionStatus: "valid",
    mutationRestriction: "published_terminal",
    recoveryRequired: false,
    durableMutationPerformed: true,
    operatorCondition: "valid_settled_current",
    operatorAction: "accept_current_authority",
    proofAuthorityExists: true,
    mutationsBlocked: true,
    durableMutationMayHaveOccurred: true,
    allowedPublicationCommand: "none",
    retrySafety: "not_needed",
    manualIntervention: "none"
  });
  await access(join(recoveryFixture.runRoot, "current-proof-publication.json"), fsConstants.R_OK);
  assert.equal(await leaseExists(recoveryFixture.workspace, "installed_recovery"), false);
  assert.equal(recovery.stderr(), "");
  scenarios.push("publication_recovery");
  return scenarios;
}

async function cleanup(): Promise<void> {
  const processSettlements = await Promise.allSettled([
    ...[...activeProcesses].map((processValue) => processValue.reap()),
    ...[...publicationProcesses].map(async (processValue) => {
      publicationProcesses.delete(processValue);
      await processValue.dispose();
    })
  ]);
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
  assert.equal(
    process.arch === "x64" || process.arch === "arm64",
    true,
    "installed terminal acceptance requires Linux x64 or arm64"
  );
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
      const installation = await installArchive(
        root,
        archive.archivePath,
        npmEnvironment,
        archive.runtimeArchivePaths
      );
      await verifyForbiddenImports(installation.consumerRoot);
      scenarios.push("forbidden_imports");
      if (!process.argv.includes("--imports-only")) {
        scenarios = scenarios.concat(await verifyInstalledCommands({
          root,
          bin: installation.bin,
          packageRoot: installation.packageRoot,
          environment: installedEnvironment
        }));
        scenarios = scenarios.concat(await verifyInstalledTerminal({
          root,
          bin: installation.bin,
          environment: installedEnvironment
        }));
        scenarios = scenarios.concat(await verifyInstalledPublication({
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
