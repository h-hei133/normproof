import ts from "typescript";
import { isModuleGraphField, type ModuleDependencyKind } from "../../contracts/sidecar/module-graph.js";
import type { ModuleSymbols } from "../../contracts/sidecar/module-symbols.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";
import { analyzeRequires, formatRequireGap, mightUseRequire, type RequireFact } from "./require.js";
import { collectSymbols } from "./symbols.js";

/** The installed compiler is mandatory; there is no optional parser or regex fallback. */
export const SOURCE_PARSER = {
  name: "typescript", version: ts.version, dependencyVersion: "5.9.3",
  lockfileHash: "sha256:8ec56cda9494e9d03d08bae820b49d491e5f98f3becb21dee5b7e9c17c1d0f06"
} as const;
export const SOURCE_BUNDLE = { name: "normproof", version: "0.1.0", collectorVersion: "3" } as const;

export type DeclaredDependency = { specifier: string; kind: ModuleDependencyKind };

export type ParsedSource = {
  status: "parsed";
  functions: readonly string[];
  specifiers: readonly string[];
  dependencies: readonly DeclaredDependency[];
  /** Valid syntax whose dependency target cannot be established from a literal. */
  unresolved: readonly string[];
  /** Bounded require provenance and argument facts; this never grants proof authority. */
  requireFacts: readonly RequireFact[];
};
export type SourceFailure = { status: "invalid" | "unsupported"; failure: string };
type SourceWithSymbols = ParsedSource & { symbols: ModuleSymbols };
export type SourceDiagnostic = Readonly<{ path: string; line: number; column: number; code: number }>;
export type SourceDiagnosticObserver = (diagnostic: SourceDiagnostic) => void;
type ParseOptions = { symbols?: true; onDiagnostic?: SourceDiagnosticObserver };

// The pinned compiler uses this runtime helper for createSourceFile(..., true).
const { setParentRecursive } = ts as typeof ts & { setParentRecursive(file: ts.SourceFile, incremental: boolean): void };

function scriptKind(path: string): ts.ScriptKind | undefined {
  if (/\.[cm]?ts$/.test(path)) return ts.ScriptKind.TS;
  if (/\.[cm]?js$/.test(path)) return ts.ScriptKind.JS;
  if (/\.tsx$/.test(path)) return ts.ScriptKind.TSX;
  if (/\.jsx$/.test(path)) return ts.ScriptKind.JSX;
  return undefined;
}

function declarationName(name: ts.DeclarationName | undefined): string | undefined {
  return name && ts.isIdentifier(name) ? name.text : undefined;
}

function importDependencyKind(declaration: ts.ImportDeclaration): ModuleDependencyKind {
  const clause = declaration.importClause;
  if (!clause) return "value";
  if (clause.isTypeOnly) return "type-only";
  const bindings = clause.namedBindings;
  return !clause.name && bindings && ts.isNamedImports(bindings) && bindings.elements.length > 0 &&
    bindings.elements.every(element => element.isTypeOnly) ? "type-only" : "value";
}

function exportDependencyKind(declaration: ts.ExportDeclaration): ModuleDependencyKind {
  if (declaration.isTypeOnly) return "type-only";
  const clause = declaration.exportClause;
  return clause && ts.isNamedExports(clause) && clause.elements.length > 0 &&
    clause.elements.every(element => element.isTypeOnly) ? "type-only" : "value";
}

/** Parses captured bytes only. No type checking, resolution, filesystem reads or user configuration. */
export function parseModuleSource(source: string, path: string, options: ParseOptions & { symbols: true }): SourceWithSymbols | SourceFailure;
export function parseModuleSource(source: string, path?: string, options?: ParseOptions): (ParsedSource & { symbols?: ModuleSymbols }) | SourceFailure;
export function parseModuleSource(
  source: string,
  path = "module.ts",
  options?: ParseOptions
): (ParsedSource & { symbols?: ModuleSymbols }) | SourceFailure {
  const kind = scriptKind(path);
  if (kind === undefined) return { status: "unsupported", failure: "unsupported: parser does not support this source extension" };
  try {
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, false, kind);
    // TypeScript exposes syntactic diagnostics on SourceFile at runtime, but omits the member from
    // its public interface. The pinned package and the malformed-source corpus lock this boundary.
    const diagnostics = (file as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics;
    if (!Array.isArray(diagnostics) || diagnostics.length > 0) {
      const first = diagnostics?.[0];
      if (options?.onDiagnostic && first?.start !== undefined) {
        const { line, character } = file.getLineAndCharacterOfPosition(first.start);
        try { options.onDiagnostic({ path, line: line + 1, column: character + 1, code: first.code }); }
        catch { /* Diagnostic transport does not change the source failure. */ }
      }
      return { status: "invalid", failure: "invalid: source has parser diagnostics" };
    }

    const functions = new Set<string>();
    const dependencies = new Map<string, ModuleDependencyKind>();
    const unresolved = new Set<string>();
    const requireFacts: { start: number; fact: RequireFact }[] = [];
    let readRequire;
    if (mightUseRequire(file)) {
      setParentRecursive(file, true);
      readRequire = analyzeRequires(file);
    }
    const symbols = options?.symbols ? collectSymbols(file) : undefined;

    const addDependency = (specifier: string, kind: ModuleDependencyKind): void => {
      if (kind === "value" || !dependencies.has(specifier)) dependencies.set(specifier, kind);
    };
    const addSpecifier = (node: ts.Node | undefined, kind: ModuleDependencyKind): void => {
      if (node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))) addDependency(node.text, kind);
      else unresolved.add("<computed-dependency>");
    };
    const pending: ts.Node[] = [file];
    const children: ts.Node[] = [];
    const enqueueChild = (child: ts.Node) => { children.push(child); };
    while (pending.length > 0) {
      const node = pending.pop()!;
      if (ts.isImportDeclaration(node)) {
        addSpecifier(node.moduleSpecifier, importDependencyKind(node));
      } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
        addSpecifier(node.moduleSpecifier, exportDependencyKind(node));
      } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
        addSpecifier(node.moduleReference.expression, node.isTypeOnly ? "type-only" : "value");
      } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        addSpecifier(node.arguments[0], "value");
      } else if (readRequire && ts.isCallExpression(node)) {
        const require = readRequire(node);
        if (require) {
          requireFacts.push({ start: node.getStart(file), fact: require });
          if (!require.supported) unresolved.add(formatRequireGap(require));
          else if (require.specifier !== undefined) addDependency(require.specifier, "value");
          symbols?.recordRuntimeRequire(require.specifier);
        }
      } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
        addSpecifier(node.argument.literal, "type-only");
      }
      symbols?.observe(node);

      let name: string | undefined;
      if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
        name = declarationName(node.name);
      } else if (ts.isVariableDeclaration(node) && node.initializer &&
          (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
        name = declarationName(node.name);
      }
      if (name !== undefined) functions.add(name);
      ts.forEachChild(node, enqueueChild);
      for (let i = children.length - 1; i >= 0; i -= 1) pending.push(children[i]);
      children.length = 0;
    }

    // The line-based evidence format cannot represent these names losslessly. Refuse instead of
    // letting a source literal forge an additional evidence record.
    if ([...functions, ...dependencies.keys()].some(value => !isModuleGraphField(value)) ||
        requireFacts.some(({ fact }) => fact.specifier !== undefined &&
          !isModuleGraphField(fact.specifier))) {
      return { status: "invalid", failure: "invalid: source name cannot be represented in module evidence" };
    }
    requireFacts.sort((left, right) => left.start - right.start);
    return {
      status: "parsed",
      functions: [...functions].sort(compareUnicodeCodeUnits),
      specifiers: [...dependencies.keys()],
      dependencies: Array.from(dependencies, ([specifier, kind]) => ({ specifier, kind })),
      unresolved: [...unresolved],
      requireFacts: requireFacts.map(item => item.fact),
      ...(symbols === undefined ? {} : { symbols: symbols.finish() })
    };
  } catch {
    return { status: "invalid", failure: "invalid: source parser could not complete" };
  }
}

/** Array helpers preserve their existing successful contract; failure never becomes an empty array. */
export class SourceParseError extends Error {
  constructor(readonly status: SourceFailure["status"], message: string) { super(message); }
}

export function requireParsedSource(source: string, path?: string): ParsedSource {
  const result = parseModuleSource(source, path);
  if (result.status !== "parsed") throw new SourceParseError(result.status, result.failure);
  return result;
}
