import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join, matchesGlob, resolve } from "node:path";
import ts from "typescript";
import { declaredFunctionNames, maskSource } from "./counter-legacy.js";
import { parseModuleSource, SOURCE_PARSER } from "../../src/adapters/sidecar-file/source-parser.js";
import { byteHash } from "../../src/adapters/sidecar-file/capture.js";

/** Audit utility, not an oracle: both instruments run on identical captured bytes per file. */
function explanations(source: string, path: string): Map<string, { syntax: string; explanation: string; line: number }> {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  const reasons = new Map<string, { syntax: string; explanation: string; line: number }>();
  const masked = maskSource(source).masked;
  const pending: ts.Node[] = [file];
  const priorities = new Map<string, number>();
  while (pending.length > 0) {
    const node = pending.pop()!;
    if ("name" in node && node.name && typeof node.name === "object" && "getText" in node.name) {
      const name = (node.name as ts.Node).getText(file).replace(/^['"]|['"]$/g, "");
      const counted = ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node) ||
        (ts.isVariableDeclaration(node) && node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer)));
      const priority = counted ? 2 : ts.isVariableDeclaration(node) ? 1 : 0;
      if ((priorities.get(name) ?? -1) > priority) { ts.forEachChild(node, child => { pending.push(child); }); continue; }
      priorities.set(name, priority);
      if (ts.isVariableDeclaration(node) || ts.isPropertyDeclaration(node) || ts.isPropertyAssignment(node)) {
        const functionValue = node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer));
        reasons.set(name, {
          line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1,
          syntax: `${ts.SyntaxKind[node.kind]}:${node.initializer ? ts.SyntaxKind[node.initializer.kind] : "no-initializer"}`,
          explanation: functionValue
            ? node.kind !== ts.SyntaxKind.VariableDeclaration ? "property functions are outside the metric" : node.type ? "typed variable binding is absent from the regex pattern" : "unparenthesized or generic arrow is absent from the regex pattern"
            : "parenthesized non-function initializer matched the regex variable branch"
        });
      } else if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
        reasons.set(name, {
          line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1,
          syntax: `${ts.SyntaxKind[node.kind]}${node.typeParameters?.length ? ":generic" : ""}`,
          explanation: node.name && masked.slice(node.name.getStart(file), node.name.end).trim().length === 0
            ? "legacy string/template masking hid a declaration in executable syntax"
            : node.typeParameters?.length ? "generic parameter list is absent from the regex pattern"
            : ts.isFunctionDeclaration(node) ? "legacy masking or textual matching lost this function declaration"
            : node.parameters.some(parameter => parameter.getText(file).includes(")")) ? "nested parameter syntax terminates the regex method pattern early"
            : "method layout or modifiers are outside the line-anchored regex pattern"
        });
      }
    }
    ts.forEachChild(node, child => { pending.push(child); });
  }
  return reasons;
}

const [rootArg, scope, output, revisionArg] = process.argv.slice(2);
if (!rootArg || !scope || !output) throw new Error("usage: counter-measurement <workspace> <git-pathspec> <output.json> [revision]");
const root = resolve(rootArg);
const revision = execFileSync("git", ["rev-parse", revisionArg ?? "HEAD"], { cwd: root, encoding: "utf8" }).trim();
const paths = execFileSync("git", revisionArg
  ? ["ls-tree", "-r", "-z", "--name-only", revision]
  : ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", scope], { cwd: root, encoding: "utf8" })
  .split("\0").filter(path => /\.(?:[cm]?[jt]s|[jt]sx)$/.test(path) && matchesGlob(path, scope.replace(/^:\(glob\)/, ""))).sort();
const files: unknown[] = [];
const failures: unknown[] = [];
const hashes: Record<string, string> = {};
let compared = 0, disagreement = 0, regexTotal = 0, astTotal = 0;
for (const path of [...new Set(paths)]) {
  const bytes = revisionArg ? execFileSync("git", ["show", `${revision}:${path}`], { cwd: root, maxBuffer: 4 * 1024 * 1024 }) : await readFile(join(root, path));
  hashes[path] = byteHash(bytes);
  const source = bytes.toString("utf8");
  const ast = parseModuleSource(source, path);
  const legacy = declaredFunctionNames(maskSource(source).masked);
  if (ast.status !== "parsed") { failures.push({ path, status: ast.status, failure: ast.failure }); continue; }
  compared += 1;
  regexTotal += legacy.length; astTotal += ast.functions.length;
  if (legacy.length !== ast.functions.length) disagreement += 1;
  const onlyLegacy = legacy.filter(name => !ast.functions.includes(name));
  const onlyAst = ast.functions.filter(name => !legacy.includes(name));
  if (onlyLegacy.length === 0 && onlyAst.length === 0) continue;
  const reasons = explanations(source, path);
  files.push({ path, regex: legacy.length, ast: ast.functions.length, countDisagrees: legacy.length !== ast.functions.length,
    regexOnly: onlyLegacy.map(name => ({ name, ...(reasons.get(name) ?? { syntax: "text-match-without-counted-declaration", explanation: "textual function or method match is outside the AST metric" }) })),
    astOnly: onlyAst.map(name => ({ name, ...(reasons.get(name) ?? { syntax: "declaration", explanation: "declaration is absent from the regex name set" }) })) });
}
const result = {
  classification: "instrument disagreement, not false positives or false negatives",
  workspace: root, scope, revision, sourceState: revisionArg ? "committed tree" : "captured working tree",
  sourceSnapshot: byteHash(JSON.stringify(hashes)),
  instrument: "NormProof source AST parser versus frozen pre-AST regex; no vendored bundle executed",
  parser: SOURCE_PARSER,
  denominator: "one readable, successfully parsed source file per path; includes tests and declarations inside the named source tree; parser failures separately reported",
  discovered: paths.length, compared, disagreement, percent: Number((100 * disagreement / compared).toFixed(4)), regexTotal, astTotal,
  capturedFiles: hashes, failures, files
};
await writeFile(output, `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify({workspace:root,scope,discovered:paths.length,compared,disagreement,percent:result.percent,failures:failures.length,regexTotal,astTotal}));
