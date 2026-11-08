import ts from "typescript";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

/** The installed compiler is mandatory; there is no optional parser or regex fallback. */
export const SOURCE_PARSER = {
  name: "typescript", version: ts.version, dependencyVersion: "5.9.3",
  lockfileHash: "sha256:8ec56cda9494e9d03d08bae820b49d491e5f98f3becb21dee5b7e9c17c1d0f06"
} as const;
export const SOURCE_BUNDLE = { name: "normproof", version: "0.1.0", collectorVersion: "2" } as const;

export type RequireBinding = "global-unknown" | "local-shadow" | "create-require" | "unknown-loader";
export type RequireArgument = "literal" | "computed" | "missing" | "multiple";
export type RequireFact = {
  binding: RequireBinding;
  argument: RequireArgument;
  specifier?: string;
  supported: boolean;
};

export type ParsedSource = {
  status: "parsed";
  functions: readonly string[];
  specifiers: readonly string[];
  /** Valid syntax whose dependency target cannot be established from a literal. */
  unresolved: readonly string[];
  /** Bounded require provenance and argument facts; this never grants proof authority. */
  requireFacts: readonly RequireFact[];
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

type BindingKind = "local" | "factory" | "loader-supported" | "loader-unknown";
type Binding = {
  name: string;
  kind: BindingKind;
  scope: ts.Node;
  declaration: ts.Node;
  hoisted: boolean;
};

type VariableBinding = {
  name: string;
  declaration: ts.VariableDeclaration;
  scope: ts.Node;
  initializer: ts.Expression | undefined;
  isConst: boolean;
};

function isFunctionLikeNode(node: ts.Node): node is ts.FunctionLikeDeclaration {
  return ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) || ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node) ||
    ts.isConstructorDeclaration(node);
}

function isScopeNode(node: ts.Node): boolean {
  return ts.isSourceFile(node) || ts.isBlock(node) || ts.isModuleBlock(node) || ts.isCaseBlock(node);
}

function nearestLexicalScope(node: ts.Node): ts.Node {
  let current = node.parent;
  while (current !== undefined) {
    if (isScopeNode(current)) return current;
    current = current.parent;
  }
  return node.getSourceFile();
}

function scopeChain(node: ts.Node): readonly ts.Node[] {
  const scopes: ts.Node[] = [];
  let current: ts.Node | undefined = node;
  while (current !== undefined) {
    if (isScopeNode(current) || isFunctionLikeNode(current)) scopes.push(current);
    current = current.parent;
  }
  return scopes;
}

function bindingName(node: ts.BindingName): string | undefined {
  return ts.isIdentifier(node) ? node.text : undefined;
}

function isImportMetaUrl(node: ts.Expression | undefined): boolean {
  if (!node || !ts.isPropertyAccessExpression(node) || node.name.text !== "url") return false;
  const meta = node.expression;
  return ts.isMetaProperty(meta) &&
    meta.keywordToken === ts.SyntaxKind.ImportKeyword &&
    meta.name.text === "meta";
}

function isStringArgument(node: ts.Expression | undefined): node is ts.StringLiteral | ts.NoSubstitutionTemplateLiteral {
  return node !== undefined && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node));
}

function collectBindings(file: ts.SourceFile): readonly Binding[] {
  const bindings: Binding[] = [];
  const variables: VariableBinding[] = [];
  const pending: ts.Node[] = [file];

  while (pending.length > 0) {
    const node = pending.pop()!;
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const moduleName = ts.isStringLiteral(node.moduleSpecifier) ? node.moduleSpecifier.text : undefined;
      if (!clause || clause.isTypeOnly) continue;
      const named = clause.namedBindings;
      if (named && ts.isNamedImports(named)) {
        for (const element of named.elements) {
          if (element.isTypeOnly) continue;
          const imported = element.propertyName?.text ?? element.name.text;
          bindings.push({
            name: element.name.text,
            kind: moduleName === "node:module" && imported === "createRequire" ? "factory" : "local",
            scope: file,
            declaration: element,
            hoisted: true
          });
        }
      } else if (named && ts.isNamespaceImport(named)) {
        bindings.push({ name: named.name.text, kind: "local", scope: file, declaration: named, hoisted: true });
      }
      if (clause.name) {
        bindings.push({ name: clause.name.text, kind: "local", scope: file, declaration: clause.name, hoisted: true });
      }
      continue;
    }

    if (ts.isFunctionDeclaration(node) && node.name) {
      bindings.push({
        name: node.name.text,
        kind: "local",
        scope: nearestLexicalScope(node),
        declaration: node.name,
        hoisted: true
      });
    }
    if (isFunctionLikeNode(node)) {
      for (const parameter of node.parameters) {
        const name = bindingName(parameter.name);
        if (name !== undefined) {
          bindings.push({
            name,
            kind: "local",
            scope: node,
            declaration: parameter.name,
            hoisted: true
          });
        }
      }
      if (ts.isFunctionExpression(node) && node.name) {
        bindings.push({ name: node.name.text, kind: "local", scope: node, declaration: node.name, hoisted: true });
      }
    }

    if (ts.isVariableDeclaration(node)) {
      const name = bindingName(node.name);
      if (name !== undefined) {
        variables.push({
          name,
          declaration: node,
          scope: nearestLexicalScope(node),
          initializer: node.initializer,
          isConst: ts.isVariableDeclarationList(node.parent) &&
            (node.parent.flags & ts.NodeFlags.Const) !== 0
        });
      }
    }

    const children: ts.Node[] = [];
    ts.forEachChild(node, child => { children.push(child); });
    for (let i = children.length - 1; i >= 0; i -= 1) pending.push(children[i]);
  }

  for (const variable of variables) {
    bindings.push({
      name: variable.name,
      kind: "local",
      scope: variable.scope,
      declaration: variable.declaration.name,
      hoisted: false
    });
  }

  for (const variable of variables) {
    const initializer = variable.initializer;
    if (!initializer || !ts.isCallExpression(initializer)) continue;
    const expression = initializer.expression;
    const factory = ts.isIdentifier(expression)
      ? resolveBinding(expression.text, initializer, bindings)
      : undefined;
    const exactShape = initializer.arguments.length === 1 && isImportMetaUrl(initializer.arguments[0]) &&
      ts.isIdentifier(expression);
    const factoryLike = exactShape || factory?.kind === "factory" ||
      (ts.isPropertyAccessExpression(expression) && expression.name.text === "createRequire");
    if (!factoryLike) continue;
    const supported = exactShape && factory?.kind === "factory" && variable.isConst;
    bindings.splice(
      bindings.findIndex(binding => binding.name === variable.name &&
        binding.declaration === variable.declaration.name),
      1,
      {
        name: variable.name,
        kind: supported ? "loader-supported" : "loader-unknown",
        scope: variable.scope,
        declaration: variable.declaration.name,
        hoisted: false
      }
    );
  }

  return bindings;
}

function resolveBinding(name: string, use: ts.Node, bindings: readonly Binding[]): Binding | undefined {
  const scopes = scopeChain(use);
  for (const scope of scopes) {
    const candidates = bindings
      .filter(binding => binding.name === name && binding.scope === scope)
      .sort((left, right) => right.declaration.getStart(use.getSourceFile()) - left.declaration.getStart(use.getSourceFile()));
    if (candidates.length === 0) continue;
    const candidate = candidates[0];
    if (candidate.hoisted || candidate.declaration.getStart(use.getSourceFile()) <= use.getStart(use.getSourceFile())) {
      return candidate;
    }
    // A lexical declaration that appears later is still a binding, but a call before its
    // initialization cannot be treated as a proven loader. Preserve a typed gap instead of
    // dropping the call and manufacturing a clean graph.
    return candidate.kind === "loader-supported" ? { ...candidate, kind: "loader-unknown" } : candidate;
  }
  return undefined;
}

function requireArgument(call: ts.CallExpression): { argument: RequireArgument; specifier?: string } {
  if (call.arguments.length === 0) return { argument: "missing" };
  if (call.arguments.length !== 1) return { argument: "multiple" };
  const argument = call.arguments[0];
  if (isStringArgument(argument)) return { argument: "literal", specifier: argument.text };
  return { argument: "computed" };
}

function formatRequireGap(fact: RequireFact): string {
  if (fact.binding === "global-unknown" && fact.argument === "literal") return "<runtime-require>";
  return `<runtime-require:${fact.binding}/${fact.argument}>`;
}

/** Parses captured bytes only. No type checking, resolution, filesystem reads or user configuration. */
export function parseModuleSource(source: string, path = "module.ts"): ParsedSource | SourceFailure {
  const kind = scriptKind(path);
  if (kind === undefined) return { status: "unsupported", failure: "unsupported: parser does not support this source extension" };
  try {
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, kind);
    // TypeScript exposes syntactic diagnostics on SourceFile at runtime, but omits the member from
    // its public interface. The pinned package and the malformed-source corpus lock this boundary.
    const diagnostics = (file as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics;
    if (!Array.isArray(diagnostics) || diagnostics.length > 0) {
      return { status: "invalid", failure: "invalid: source has parser diagnostics" };
    }

    const functions = new Set<string>();
    const specifiers = new Set<string>();
    const unresolved = new Set<string>();
    const requireFacts: { start: number; fact: RequireFact }[] = [];
    const bindings = collectBindings(file);

    const addSpecifier = (node: ts.Node | undefined): void => {
      if (node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))) specifiers.add(node.text);
      else unresolved.add("<computed-dependency>");
    };
    const addRequireFact = (call: ts.CallExpression, binding: RequireBinding): void => {
      const argument = requireArgument(call);
      const fact: RequireFact = {
        binding,
        argument: argument.argument,
        ...(argument.specifier === undefined ? {} : { specifier: argument.specifier }),
        supported: binding === "create-require" && argument.argument === "literal"
      };
      requireFacts.push({ start: call.getStart(file), fact });
      if (!fact.supported) unresolved.add(formatRequireGap(fact));
      else if (argument.specifier !== undefined) specifiers.add(argument.specifier);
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
      } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const binding = resolveBinding(node.expression.text, node, bindings);
        if (node.expression.text === "require") {
          addRequireFact(node, binding?.kind === "local"
            ? "local-shadow"
            : binding?.kind === "loader-supported"
              ? "create-require"
              : binding?.kind === "loader-unknown"
                ? "unknown-loader"
                : "global-unknown");
        } else if (binding?.kind === "loader-supported" || binding?.kind === "loader-unknown") {
          addRequireFact(node, binding.kind === "loader-supported" ? "create-require" : "unknown-loader");
        }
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
    if ([...functions, ...specifiers].some(value => value.length === 0 || /[\r\n]| -> /.test(value)) ||
        requireFacts.some(({ fact }) => fact.specifier !== undefined &&
          (fact.specifier.length === 0 || /[\r\n]| -> /.test(fact.specifier)))) {
      return { status: "invalid", failure: "invalid: source name cannot be represented in module evidence" };
    }
    requireFacts.sort((left, right) => left.start - right.start);
    return {
      status: "parsed",
      functions: [...functions].sort(compareUnicodeCodeUnits),
      specifiers: [...specifiers],
      unresolved: [...unresolved],
      requireFacts: requireFacts.map(item => item.fact)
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
