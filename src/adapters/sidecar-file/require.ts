import ts from "typescript";

export type RequireBinding = "global-unknown" | "local-shadow" | "create-require" | "guarded-fallback" | "unknown-loader";
export type RequireArgument = "literal" | "computed" | "missing" | "multiple";
export type RequireFact = {
  binding: RequireBinding;
  argument: RequireArgument;
  specifier?: string;
  supported: boolean;
};

type BindingKind = "local" | "factory" | "loader-supported" | "loader-unknown";
type Binding = {
  name: string;
  kind: BindingKind;
  scope: ts.Node;
  declaration: ts.Node;
  hoisted: boolean;
  factoryName?: string;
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

function collectBindings(file: ts.SourceFile) {
  const bindings: Binding[] = [];
  const namedOccurrences = new Map<string, number>();
  const variables: VariableBinding[] = [];
  const pending: ts.Node[] = [file];

  while (pending.length > 0) {
    const node = pending.pop()!;
    // The paired form requires unique loader/factory declarations and no require declaration.
    // Count named nodes conservatively to reject even binding forms outside the bounded resolver.
    if (ts.isIdentifier(node) && node.parent && "name" in node.parent && node.parent.name === node) {
      namedOccurrences.set(node.text, (namedOccurrences.get(node.text) ?? 0) + 1);
    }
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
        hoisted: false,
        ...(supported && factory ? { factoryName: factory.name } : {})
      }
    );
  }

  return { bindings, namedOccurrences };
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

export function formatRequireGap(fact: RequireFact): string {
  if (fact.binding === "global-unknown" && fact.argument === "literal") return "<runtime-require>";
  return `<runtime-require:${fact.binding}/${fact.argument}>`;
}

function guardedFallback(
  call: ts.CallExpression,
  specifier: string,
  bindings: readonly Binding[],
  namedOccurrences: ReadonlyMap<string, number>
): boolean {
  const branch = call.parent;
  if (namedOccurrences.has("require") || call.questionDotToken ||
      !ts.isConditionalExpression(branch) || branch.whenTrue !== call) return false;
  const guard = branch.condition;
  if (!ts.isBinaryExpression(guard) || guard.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken ||
      !ts.isTypeOfExpression(guard.left) || !ts.isIdentifier(guard.left.expression) ||
      guard.left.expression.text !== "require" || !ts.isStringLiteral(guard.right) ||
      guard.right.text !== "function") return false;

  const fallback = branch.whenFalse;
  if (!ts.isCallExpression(fallback) || fallback.questionDotToken || !ts.isIdentifier(fallback.expression) ||
      namedOccurrences.get(fallback.expression.text) !== 1 || requireArgument(fallback).specifier !== specifier) return false;
  const loader = resolveBinding(fallback.expression.text, fallback, bindings);
  return loader?.kind === "loader-supported" && loader.factoryName !== undefined &&
    namedOccurrences.get(loader.factoryName) === 1;
}

export function analyzeRequires(file: ts.SourceFile): (call: ts.CallExpression) => RequireFact | undefined {
  const { bindings, namedOccurrences } = collectBindings(file);
  return call => {
    if (!ts.isIdentifier(call.expression)) return undefined;
    const binding = resolveBinding(call.expression.text, call, bindings);
    let provenance: RequireBinding;
    if (binding?.kind === "loader-supported") provenance = "create-require";
    else if (binding?.kind === "loader-unknown") provenance = "unknown-loader";
    else if (call.expression.text === "require") provenance = binding?.kind === "local" ? "local-shadow" : "global-unknown";
    else return undefined;

    const argument = requireArgument(call);
    if (binding === undefined && provenance === "global-unknown" && argument.specifier !== undefined &&
        guardedFallback(call, argument.specifier, bindings, namedOccurrences)) {
      provenance = "guarded-fallback";
    }
    return {
      binding: provenance,
      argument: argument.argument,
      ...(argument.specifier === undefined ? {} : { specifier: argument.specifier }),
      supported: (provenance === "create-require" || provenance === "guarded-fallback") && argument.argument === "literal"
    };
  };
}
