import ts from "typescript";
import { posix } from "node:path";
import { collectionFailure, parseCanonicalRecords, CANONICAL_RECORD_LIMIT, CONFIG_SOURCE_LIMITS,
  type CapturedConfigSource, type CanonicalCollection, type CanonicalRecord, type SourceLocation } from "../../../contracts/proof/canonical-records.js";
import { isModuleIdentity } from "../../../contracts/proof/baseline.js";
import { compareUnicodeCodeUnits } from "../../../utils/canonical-json.js";

const isTest = (path: string): boolean => /(?:^|\/)(?:test|tests|__tests__)(?:\/|$)|\.(?:test|spec)\.ts$/.test(path);

function location(node: ts.Node): SourceLocation {
  return { path: node.getSourceFile().fileName, start: node.getStart(), end: node.end };
}

/** Pinned compiler, closed in-memory host: no default library, tsconfig, package or ambient reads. */
export function collectConfigConsumers(sources: readonly CapturedConfigSource[], declarationPath: string): CanonicalCollection {
  const fail = collectionFailure;
  if (sources.length > CONFIG_SOURCE_LIMITS.files) return fail("oversized", "config_file_limit");
  if (!isModuleIdentity(declarationPath) || isTest(declarationPath)) return fail("invalid", "config_declaration_path_invalid");
  const files = new Map<string, ts.SourceFile>();
  let bytes = 0;
  try {
    for (const source of [...sources].sort((a, b) => compareUnicodeCodeUnits(a.path, b.path))) {
      if (!isModuleIdentity(source.path) || source.path.length > 256 || files.has(source.path)) return fail("invalid", "config_source_path_invalid");
      if (!source.path.endsWith(".ts") || source.path.endsWith(".d.ts")) return fail("unsupported", "config_source_extension");
      const size = Buffer.byteLength(source.content);
      bytes += size;
      if (size > CONFIG_SOURCE_LIMITS.fileBytes || bytes > CONFIG_SOURCE_LIMITS.totalBytes) return fail("oversized", "config_byte_limit");
      files.set(source.path, ts.createSourceFile(source.path, source.content, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS));
    }
    if (!files.has(declarationPath)) return fail("missing", "config_declaration_file_missing");
    let unresolved = false;
    const host: ts.CompilerHost = {
      getSourceFile: name => files.get(name), getDefaultLibFileName: () => "",
      writeFile: () => {}, getCurrentDirectory: () => "", getDirectories: () => [],
      fileExists: name => files.has(name), readFile: name => files.get(name)?.text,
      getCanonicalFileName: name => name, useCaseSensitiveFileNames: () => true, getNewLine: () => "\n",
      resolveModuleNames: (names, containingFile) => names.map(name => {
        const path = posix.normalize(posix.join(posix.dirname(containingFile), name.replace(/\.js$/, ".ts")));
        if (!name.startsWith(".") || !isModuleIdentity(path) || !files.has(path)) { unresolved = true; return undefined; }
        return { resolvedFileName: path, extension: ts.Extension.Ts };
      })
    };
    const program = ts.createProgram([...files.keys()], { noLib: true, noEmit: true, strict: true, target: ts.ScriptTarget.ES2022 }, host);
    const syntaxFailure = program.getSyntacticDiagnostics()[0];
    if (syntaxFailure) return fail("invalid", "config_parse_diagnostics", syntaxFailure.file ? {
      path: syntaxFailure.file.fileName, start: syntaxFailure.start ?? 0,
      end: (syntaxFailure.start ?? 0) + Math.max(1, syntaxFailure.length ?? 1)
    } : null);
    if (unresolved) return fail("unsupported", "config_import_outside_capture");
    const nodes: ts.Node[] = [];
    const pending = [...files.values()].map(node => ({ node: node as ts.Node, depth: 0 }));
    while (pending.length > 0) {
      const { node, depth } = pending.pop()!;
      if (nodes.length >= CONFIG_SOURCE_LIMITS.nodes || depth > CONFIG_SOURCE_LIMITS.depth) return fail("oversized", "config_ast_limit");
      nodes.push(node);
      ts.forEachChild(node, child => { pending.push({ node: child, depth: depth + 1 }); });
    }
    const declarations = nodes.filter((node): node is ts.InterfaceDeclaration =>
      ts.isInterfaceDeclaration(node) && node.name.text === "RuntimeConfig" && node.getSourceFile().fileName === declarationPath);
    if (declarations.length === 0) return fail("missing", "config_interface_missing");
    if (declarations.length !== 1) return fail("unsupported", "config_interface_merge");
    const declaration = declarations[0];
    if (declaration.heritageClauses || declaration.typeParameters) return fail("unsupported", "config_interface_composition", location(declaration));
    if (declaration.members.length === 0) return fail("missing", "config_fields_missing", location(declaration));
    const checker = program.getTypeChecker();
    const fields = new Map<ts.Symbol, CanonicalRecord>();
    for (const member of declaration.members) {
      if (!ts.isPropertySignature(member) || !ts.isIdentifier(member.name) || !member.type) return fail("unsupported", "config_field_syntax", location(member));
      const symbol = checker.getSymbolAtLocation(member.name);
      if (!symbol || symbol.declarations?.length !== 1) return fail("invalid", "config_field_symbol", location(member));
      const id = `${declarationPath}#RuntimeConfig.${member.name.text}`;
      fields.set(symbol, { id, role: "declaration", source: location(member), declaredName: member.name.text,
        symbolId: id, references: [], authority: "A0", unsupportedReason: null });
    }
    if (program.getSemanticDiagnostics().length > 0) return fail("invalid", "config_semantic_diagnostics");
    const readers: CanonicalRecord[] = [];
    const hasConfigType = (node: ts.Node): boolean => checker.getTypeAtLocation(node).getProperties().some(symbol => fields.has(symbol));
    for (const node of nodes) {
      if (isTest(node.getSourceFile().fileName) || node.getSourceFile().fileName === declarationPath) continue;
      // These need separate extraction rules; never silently shrink the admitted relation.
      if ((ts.isElementAccessExpression(node) && hasConfigType(node.expression)) ||
          (ts.isVariableDeclaration(node) && !ts.isIdentifier(node.name) && node.initializer && hasConfigType(node.initializer)) ||
          (ts.isParameter(node) && !ts.isIdentifier(node.name) && hasConfigType(node)) ||
          (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
            ts.isObjectLiteralExpression(node.left) && hasConfigType(node.right)) ||
          ((ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) && hasConfigType(node.expression)) ||
          (ts.isSpreadAssignment(node) && hasConfigType(node.expression))) {
        return fail("unsupported", "config_indirect_access", location(node));
      }
      if (!ts.isPropertyAccessExpression(node)) continue;
      const symbol = checker.getSymbolAtLocation(node.name);
      const field = symbol && fields.get(symbol);
      if (!field) continue;
      if (node.questionDotToken) return fail("unsupported", "config_optional_access", location(node));
      let target: ts.Node = node;
      while (ts.isParenthesizedExpression(target.parent)) target = target.parent;
      const parent = target.parent;
      if ((ts.isBinaryExpression(parent) && parent.left === target && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) ||
          ts.isDeleteExpression(parent)) continue;
      // Type queries are declarations, not production reads.
      let ancestor: ts.Node | undefined = node.parent;
      let typeOnly = false;
      while (ancestor && !ts.isSourceFile(ancestor)) {
        if (ts.isTypeNode(ancestor)) typeOnly = true;
        if (ts.isBinaryExpression(ancestor) && ancestor.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
            ancestor.left.pos <= node.pos && node.end <= ancestor.left.end) {
          return fail("unsupported", "config_complex_assignment", location(node));
        }
        ancestor = ancestor.parent;
      }
      if (typeOnly) continue;
      const source = location(node);
      readers.push({ id: `${source.path}@${source.start}:${source.end}`, role: "reader", source,
        declaredName: field.declaredName, symbolId: field.id, references: [field.id], authority: "A0", unsupportedReason: null });
      if (fields.size + readers.length > CANONICAL_RECORD_LIMIT) return fail("oversized", "canonical_record_limit");
    }
    const records = [...fields.values()].map(field => ({ ...field,
      references: readers.filter(reader => reader.symbolId === field.id).map(reader => reader.id).sort(compareUnicodeCodeUnits) }));
    return parseCanonicalRecords({ schema: "canonical-records", version: 1,
      records: [...records, ...readers].sort((a, b) => compareUnicodeCodeUnits(a.id, b.id)) });
  } catch {
    return fail("invalid", "config_compiler_failure");
  }
}
