import ts from "typescript";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

/** The installed compiler is mandatory; there is no optional parser or regex fallback. */
export const SOURCE_PARSER = {
  name: "typescript", version: ts.version, dependencyVersion: "5.9.3",
  lockfileHash: "sha256:8ec56cda9494e9d03d08bae820b49d491e5f98f3becb21dee5b7e9c17c1d0f06"
} as const;
export const SOURCE_BUNDLE = { name: "normproof", version: "0.1.0", collectorVersion: "2" } as const;

export type ParsedSource = {
  status: "parsed";
  functions: readonly string[];
  specifiers: readonly string[];
  /** Valid syntax whose dependency target cannot be established from a literal. */
  unresolved: readonly string[];
};
export type SourceFailure = { status: "invalid" | "unsupported"; failure: string };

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

/** Parses captured bytes only. No type checking, resolution, filesystem reads or user configuration. */
export function parseModuleSource(source: string, path = "module.ts"): ParsedSource | SourceFailure {
  const kind = scriptKind(path);
  if (kind === undefined) return { status: "unsupported", failure: "unsupported: parser does not support this source extension" };
  try {
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, false, kind);
    // TypeScript exposes syntactic diagnostics on SourceFile at runtime, but omits the member from
    // its public interface. The pinned package and the malformed-source corpus lock this boundary.
    const diagnostics = (file as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics;
    if (!Array.isArray(diagnostics) || diagnostics.length > 0) {
      return { status: "invalid", failure: "invalid: source has parser diagnostics" };
    }
    const functions = new Set<string>();
    const specifiers = new Set<string>();
    const unresolved = new Set<string>();
    const addSpecifier = (node: ts.Node | undefined): void => {
      if (node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))) specifiers.add(node.text);
      else unresolved.add("<computed-dependency>");
    };
    const pending: ts.Node[] = [file];
    while (pending.length > 0) {
      const node = pending.pop()!;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (node.moduleSpecifier) addSpecifier(node.moduleSpecifier);
      } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
        addSpecifier(node.moduleReference.expression);
      } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        addSpecifier(node.arguments[0]);
      } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "require") {
        // A call named require may be locally bound. Without name resolution it is not a proven edge.
        unresolved.add("<runtime-require>");
      } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
        addSpecifier(node.argument.literal);
      }
      let name: string | undefined;
      if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
        name = declarationName(node.name);
      } else if (ts.isVariableDeclaration(node) && node.initializer &&
          (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
        name = declarationName(node.name);
      }
      if (name !== undefined) functions.add(name);
      const children: ts.Node[] = [];
      ts.forEachChild(node, child => { children.push(child); });
      for (let i = children.length - 1; i >= 0; i -= 1) pending.push(children[i]);
    }
    // The line-based evidence format cannot represent these names losslessly. Refuse instead of
    // letting a source literal forge an additional evidence record.
    if ([...functions, ...specifiers].some(value => value.length === 0 || /[\r\n]| -> /.test(value))) {
      return { status: "invalid", failure: "invalid: source name cannot be represented in module evidence" };
    }
    return { status: "parsed", functions: [...functions].sort(compareUnicodeCodeUnits), specifiers: [...specifiers], unresolved: [...unresolved] };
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
