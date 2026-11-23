import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, version } from 'esbuild';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const entries = {
  write: 'src/adapters/write-gate/hook.ts',
  stop: 'src/adapters/completion-gate/hook.ts',
};
const archiveMembers = [
  'package/package.json',
  'package/dist/adapters/cli/normproof.js',
  'package/dist/adapters/sidecar-file/module-graph.js',
  'package/dist/contracts/sidecar/graph-budget.js',
  'package/dist/engine/proof/expression/evidence-readers.js',
];
const banner = [
  'import { createRequire as artifactRequire } from "node:module";',
  'import { dirname as artifactDirectory } from "node:path";',
  'import { fileURLToPath as artifactPath } from "node:url";',
  'const require = artifactRequire(import.meta.url);',
  'const __filename = artifactPath(import.meta.url);',
  'const __dirname = artifactDirectory(__filename);',
].join('\n');

function requireCleanCommit(commit) {
  if (!/^[0-9a-f]{40}$/.test(commit) || git('rev-parse', 'HEAD') !== commit
    || git('status', '--porcelain', '--untracked-files=normal')) {
    throw new Error('Package artifacts from a clean checkout at the specified commit.');
  }
}

async function bundleGate(gate, output, nodeFloor) {
  const entry = entries[gate];
  const result = await build({
    absWorkingDir: root, entryPoints: [path.join(root, entry)], bundle: true,
    platform: 'node', target: `node${nodeFloor}`, format: 'esm', write: false,
    metafile: true, banner: { js: banner }, minify: true, legalComments: 'eof',
  });
  const bytes = Buffer.from(result.outputFiles[0].text.replace(
    /\/\*! Bundled license information:[\s\S]*\*\/\s*$/,
    notice => notice.replace(/[ \t]+$/gm, '')));
  const inputs = Object.fromEntries(Object.keys(result.metafile.inputs).map(file => {
    const absolute = realpathSync(path.resolve(root, file));
    const relative = path.relative(root, absolute).split(path.sep).join('/');
    if (!relative || relative === '..' || relative.startsWith('../') || path.isAbsolute(relative)) {
      throw new Error('A bundled input is outside the source checkout.');
    }
    return [relative, sha256(readFileSync(absolute))];
  }).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  const file = `${gate}.mjs`;
  writeFileSync(path.join(output, file), bytes, { flag: 'wx' });
  return { file, sha256: sha256(bytes), entry, bundler: `esbuild@${version}`, inputs };
}

function packageArchive(output, name, version) {
  const file = `${name}-${version}.tgz`;
  execFileSync('npm', ['run', 'build'], { cwd: root, timeout: 120_000, stdio: ['ignore', 'ignore', 'pipe'] });
  execFileSync('npm', ['pack', '--ignore-scripts', '--pack-destination', output], { cwd: root, timeout: 120_000 });
  const archive = path.join(output, file);
  const sha = sha256(readFileSync(archive));
  const members = Object.fromEntries(archiveMembers.map(member => [member,
    sha256(execFileSync('tar', ['-xOzf', archive, member], { timeout: 30_000 }))]));
  return { file, sha256: sha, members };
}

const [commit, destination, extra] = process.argv.slice(2);
if (!commit || !destination || extra) {
  throw new Error('Usage: npm run package:artifacts -- <commit> <new-output-directory>');
}
requireCleanCommit(commit);
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json')));
const parserVersion = pkg.dependencies?.typescript;
const packageNodeEngine = pkg.engines?.node;
const nodeFloor = /^>=(\d+\.\d+\.\d+)$/.exec(packageNodeEngine)?.[1];
const installed = name => JSON.parse(readFileSync(path.join(root, 'node_modules', name, 'package.json'))).version;
if (pkg.name !== 'normproof' || !/^\d+\.\d+\.\d+$/.test(pkg.version)
  || !nodeFloor || Object.entries(pkg.dependencies).some(([name, expected]) => installed(name) !== expected)
  || pkg.devDependencies?.esbuild !== version) {
  throw new Error('The package identity or installed build dependencies do not match the checkout.');
}
const output = path.resolve(destination);
mkdirSync(output, { mode: 0o700 });
try {
  const archive = packageArchive(output, pkg.name, pkg.version);
  const write = await bundleGate('write', output, nodeFloor);
  const stop = await bundleGate('stop', output, nodeFloor);
  requireCleanCommit(commit);
  const record = { version: 1, package: pkg.name, packageVersion: pkg.version, sourceCommit: commit,
    nodeFloor, packageNodeEngine, parserVersion, archive, write, stop };
  writeFileSync(path.join(output, 'artifacts.json'), JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
} catch (error) {
  rmSync(output, { recursive: true, force: true });
  throw error;
}
