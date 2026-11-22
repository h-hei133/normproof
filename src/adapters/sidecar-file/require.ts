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

function isMetaLoader(call: ts.CallExpression): boolean {
  return ts.isIdentifier(call.expression) && call.arguments.length === 1 && isImportMetaUrl(call.arguments[0]);
}

function isFactoryProperty(expression: ts.Expression): boolean {
  return ts.isPropertyAccessExpression(expression) && expression.name.text === "createRequire";
}

function isFactoryImport(moduleName: string | undefined, element: ts.ImportSpecifier): boolean {
  return !element.isTypeOnly && moduleName === "node:module" &&
    (element.propertyName ?? element.name).text === "createRequire";
}

function isStringArgument(node: ts.Expression | undefined): node is ts.StringLiteral | ts.NoSubstitutionTemplateLiteral {
  return node !== undefined && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node));
}

function collectBindings(file: ts.SourceFile) {
  const bindings = new Map<string, Binding[]>();
  const addBinding = (binding: Binding): void => {
    const candidates = bindings.get(binding.name);
    if (candidates) candidates.push(binding);
    else bindings.set(binding.name, [binding]);
  };
  const namedOccurrences = new Map<string, number>();
  const factories = new Set<string>();
  const loaders = new Set<string>();
  const variables: VariableBinding[] = [];
  const pending: ts.Node[] = [file];
  const children: ts.Node[] = [];
  const enqueueChild = (child: ts.Node) => { children.push(child); };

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
          const factory = isFactoryImport(moduleName, element);
          if (factory) factories.add(element.name.text);
          addBinding({
            name: element.name.text,
            kind: factory ? "factory" : "local",
            scope: file,
            declaration: element,
            hoisted: true
          });
        }
      } else if (named && ts.isNamespaceImport(named)) {
        addBinding({ name: named.name.text, kind: "local", scope: file, declaration: named, hoisted: true });
      }
      if (clause.name) {
        addBinding({ name: clause.name.text, kind: "local", scope: file, declaration: clause.name, hoisted: true });
      }
    }

    if (ts.isFunctionDeclaration(node) && node.name) {
      addBinding({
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
          addBinding({
            name,
            kind: "local",
            scope: node,
            declaration: parameter.name,
            hoisted: true
          });
        }
      }
      if (ts.isFunctionExpression(node) && node.name) {
        addBinding({ name: node.name.text, kind: "local", scope: node, declaration: node.name, hoisted: true });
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

    ts.forEachChild(node, enqueueChild);
    for (let i = children.length - 1; i >= 0; i -= 1) pending.push(children[i]);
    children.length = 0;
  }

  for (const variable of variables) {
    addBinding({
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
    const exactShape = isMetaLoader(initializer);
    const factory = ts.isIdentifier(expression) && factories.has(expression.text)
      ? resolveBinding(expression.text, initializer, bindings)
      : undefined;
    const factoryLike = exactShape || factory?.kind === "factory" || isFactoryProperty(expression);
    if (!factoryLike) continue;
    loaders.add(variable.name);
    const supported = exactShape && factory?.kind === "factory" && variable.isConst;
    const candidates = bindings.get(variable.name)!;
    const index = candidates.findIndex(binding => binding.declaration === variable.declaration.name);
    candidates[index] = {
      ...candidates[index]!,
      kind: supported ? "loader-supported" : "loader-unknown",
      ...(supported && factory ? { factoryName: factory.name } : {})
    };
  }

  return { bindings, namedOccurrences, loaders };
}

function resolveBinding(name: string, use: ts.Node, bindings: ReadonlyMap<string, readonly Binding[]>): Binding | undefined {
  const choices = bindings.get(name);
  if (choices === undefined) return undefined;
  const file = use.getSourceFile();
  for (const scope of scopeChain(use)) {
    let candidate: Binding | undefined;
    let start = -1;
    for (const binding of choices) {
      if (binding.scope !== scope) continue;
      const position = binding.declaration.getStart(file);
      if (candidate === undefined || position > start) {
        candidate = binding;
        start = position;
      }
    }
    if (candidate === undefined) continue;
    if (candidate.hoisted || start <= use.getStart(file)) {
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
  bindings: ReadonlyMap<string, readonly Binding[]>,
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

export function mightUseRequire(file: ts.SourceFile): boolean {
  const source = file.text;
  // Escapes can spell a loader name, a property or an import name.
  if (!source.includes("\\") && !/\b(?:require|createRequire)\b/.test(source) &&
      !(source.includes("import") && source.includes("meta") && source.includes("url"))) return false;

  const calls = new Set<string>(), factories = new Set<string>(), loaders = new Set<string>();
  const candidates: { name: string; factory: string }[] = [];
  const pending: ts.Node[] = [file];
  const enqueueChild = (child: ts.Node) => { pending.push(child); };
  while (pending.length > 0) {
    const node = pending.pop()!;
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const name = node.expression.text;
      if (name === "require") return true;
      calls.add(name);
    } else if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      const named = clause?.namedBindings;
      if (clause && !clause.isTypeOnly && named && ts.isNamedImports(named)) {
        const moduleName = node.moduleSpecifier.text;
        for (const element of named.elements) if (isFactoryImport(moduleName, element)) factories.add(element.name.text);
      }
    } else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) &&
        node.initializer && ts.isCallExpression(node.initializer)) {
      const call = node.initializer;
      const name = node.name.text;
      if (isMetaLoader(call) || isFactoryProperty(call.expression)) loaders.add(name);
      else if (ts.isIdentifier(call.expression)) candidates.push({ name, factory: call.expression.text });
    }
    ts.forEachChild(node, enqueueChild);
  }
  for (const name of loaders) if (calls.has(name)) return true;
  return candidates.some(({ name, factory }) => calls.has(name) && factories.has(factory));
}

export function analyzeRequires(file: ts.SourceFile): (call: ts.CallExpression) => RequireFact | undefined {
  let collected: ReturnType<typeof collectBindings> | undefined;
  return call => {
    if (!ts.isIdentifier(call.expression)) return undefined;
    const { bindings, namedOccurrences, loaders } = collected ??= collectBindings(file);
    const name = call.expression.text;
    if (name !== "require" && !loaders.has(name)) return undefined;
    const binding = resolveBinding(name, call, bindings);
    let provenance: RequireBinding;
    if (binding?.kind === "loader-supported") provenance = "create-require";
    else if (binding?.kind === "loader-unknown") provenance = "unknown-loader";
    else if (name === "require") provenance = binding?.kind === "local" ? "local-shadow" : "global-unknown";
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
