import ts from "typescript";
import { GRAPH_SAFETY } from "../../contracts/sidecar/graph-budget.js";
import { isModuleGraphField, type ModuleDependencyKind } from "../../contracts/sidecar/module-graph.js";
import type { ModuleSymbols, SymbolGap, SymbolKind, SymbolReexport, SymbolReference } from "../../contracts/sidecar/module-symbols.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

type LocalBinding =
  | { origin: "local"; kind: SymbolKind }
  | { origin: "import"; reference: SymbolReference };

function modifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  return ts.canHaveModifiers(node) && (ts.getModifiers(node)?.some(item => item.kind === kind) ?? false);
}

function declarationBindings(statement: ts.Statement): ReadonlyArray<readonly [string, SymbolKind]> {
  if (ts.isFunctionDeclaration(statement)) {
    return statement.name ? [[statement.name.text, "value"]] : [];
  }
  if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) {
    return [[statement.name.text, "type-only"]];
  }
  if (ts.isClassDeclaration(statement) || ts.isEnumDeclaration(statement) || ts.isModuleDeclaration(statement)) {
    return statement.name && ts.isIdentifier(statement.name) ? [[statement.name.text, "both"]] : [];
  }
  if (!ts.isVariableStatement(statement)) return [];

  const bindings: Array<[string, SymbolKind]> = [];
  const pending = statement.declarationList.declarations.map(declaration => declaration.name).reverse();
  while (pending.length > 0) {
    const name = pending.pop()!;
    if (ts.isIdentifier(name)) {
      bindings.push([name.text, "value"]);
      continue;
    }
    for (const element of [...name.elements].reverse()) {
      if (!ts.isOmittedExpression(element)) pending.push(element.name);
    }
  }
  return bindings;
}

function mergeKind(names: Map<string, SymbolKind>, name: string, kind: SymbolKind): void {
  const previous = names.get(name);
  names.set(name, previous === undefined || previous === kind ? kind : "both");
}

function literalSpecifier(node: ts.Node | undefined): string | undefined {
  return node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : undefined;
}

function isSymbolName(name: string): boolean {
  return Buffer.byteLength(name) <= GRAPH_SAFETY.specifierBytes && isModuleGraphField(name);
}

function importBindings(declaration: ts.ImportDeclaration): ReadonlyArray<readonly [string, SymbolReference]> {
  const clause = declaration.importClause;
  const specifier = literalSpecifier(declaration.moduleSpecifier);
  if (!clause || specifier === undefined) return [];

  const kind = clause.isTypeOnly ? "type-only" : "value";
  const bindings: Array<[string, SymbolReference]> = [];
  if (clause.name) bindings.push([clause.name.text, { specifier, name: "default", kind }]);
  const named = clause.namedBindings;
  if (named && ts.isNamespaceImport(named)) {
    bindings.push([named.name.text, { specifier, name: null, kind }]);
  } else if (named && ts.isNamedImports(named)) {
    for (const element of named.elements) {
      bindings.push([element.name.text, {
        specifier,
        name: (element.propertyName ?? element.name).text,
        kind: element.isTypeOnly ? "type-only" : kind
      }]);
    }
  }
  return bindings;
}

function addExport(
  name: string,
  binding: LocalBinding,
  typeOnly: boolean,
  exports: Map<string, SymbolKind>,
  reexports: SymbolReexport[]
): void {
  if (binding.origin === "local") {
    mergeKind(exports, name, typeOnly ? "type-only" : binding.kind);
    return;
  }
  const reference = binding.reference;
  const kind = typeOnly ? "type-only" : reference.kind;
  if (reference.name === null) {
    reexports.push({ specifier: reference.specifier, form: "namespace", exported: name, kind });
  } else {
    reexports.push({ specifier: reference.specifier, form: "named", name: reference.name, exported: name, kind });
  }
}

function commonJsTarget(expression: ts.Expression): boolean {
  let current = expression;
  while (ts.isPropertyAccessExpression(current) || ts.isElementAccessExpression(current)) {
    const member = ts.isPropertyAccessExpression(current) ? current.name.text : literalSpecifier(current.argumentExpression);
    current = current.expression;
    if (ts.isIdentifier(current) && current.text === "module" && (member === "exports" || member === undefined)) return true;
  }
  return ts.isIdentifier(current) && current.text === "exports";
}

function isCommonJsMutation(node: ts.Node): boolean {
  if (ts.isBinaryExpression(node) &&
      node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
      node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
    return commonJsTarget(node.left);
  }
  return ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
    ts.isIdentifier(node.expression.expression) && node.expression.expression.text === "Object" &&
    ["assign", "defineProperties", "defineProperty"].includes(node.expression.name.text) &&
    node.arguments[0] !== undefined && commonJsTarget(node.arguments[0]);
}

function importTypeName(qualifier: ts.EntityName | undefined): string | null {
  if (!qualifier) return null;
  let left = qualifier;
  while (ts.isQualifiedName(left)) left = left.left;
  return left.text;
}

/**
 * Syntactic symbol facts share the AST used by graph collection. Unsupported forms retain source
 * scope for the write gate without guessing about symbol uses or compiler emit settings.
 */
export function collectSymbols(file: ts.SourceFile) {
  const exports = new Map<string, SymbolKind>();
  const imports: SymbolReference[] = [];
  const reexports: SymbolReexport[] = [];
  const gaps = new Map<string, SymbolGap>();
  const importedBindings = new Map<string, SymbolReference>();
  const declaredBindings = new Map<string, SymbolKind>();

  const gap = (fact: SymbolGap) => { gaps.set(JSON.stringify(fact), fact); };
  const validName = (name: string, specifier?: string) => {
    if (isSymbolName(name)) return true;
    gap({ kind: "unsupported-name", ...(specifier === undefined ? {} : { specifier }) });
    return false;
  };
  const localBinding = (name: string): LocalBinding | undefined => {
    const reference = importedBindings.get(name);
    if (reference) return { origin: "import", reference };
    const kind = declaredBindings.get(name);
    return kind === undefined ? undefined : { origin: "local", kind };
  };

  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) {
      for (const [local, reference] of importBindings(statement)) {
        if (reference.name !== null && !validName(reference.name, reference.specifier)) continue;
        imports.push(reference);
        importedBindings.set(local, reference);
      }
    }
    for (const [name, kind] of declarationBindings(statement)) mergeKind(declaredBindings, name, kind);
  }
  for (const statement of file.statements) {
    if (ts.isExportDeclaration(statement)) {
      const specifier = literalSpecifier(statement.moduleSpecifier);
      const kind: ModuleDependencyKind = statement.isTypeOnly ? "type-only" : "value";
      const clause = statement.exportClause;
      if (clause && ts.isNamedExports(clause)) {
        for (const element of clause.elements) {
          const name = (element.propertyName ?? element.name).text;
          const exported = element.name.text;
          if (!validName(name, specifier) || !validName(exported, specifier)) continue;
          const typeOnly = kind === "type-only" || element.isTypeOnly;
          if (specifier !== undefined) {
            reexports.push({ specifier, form: "named", name, exported, kind: typeOnly ? "type-only" : "value" });
          } else {
            const binding = localBinding(name);
            if (binding) addExport(exported, binding, typeOnly, exports, reexports);
            else gap({ kind: "local-export", name: exported });
          }
        }
      } else if (specifier !== undefined && clause && ts.isNamespaceExport(clause)) {
        if (validName(clause.name.text, specifier)) {
          reexports.push({ specifier, form: "namespace", exported: clause.name.text, kind });
        }
      } else if (specifier !== undefined && !clause) {
        reexports.push({ specifier, form: "star", kind });
      }
    } else if (ts.isExportAssignment(statement)) {
      if (statement.isExportEquals) gap({ kind: "commonjs-export" });
      else {
        const binding = ts.isIdentifier(statement.expression) ? localBinding(statement.expression.text) : undefined;
        addExport("default", binding ?? { origin: "local", kind: "value" }, false, exports, reexports);
      }
    } else if (ts.isImportEqualsDeclaration(statement) && modifier(statement, ts.SyntaxKind.ExportKeyword) &&
        !ts.isExternalModuleReference(statement.moduleReference)) {
      if (validName(statement.name.text)) gap({ kind: "local-export", name: statement.name.text });
    } else if (ts.isModuleDeclaration(statement) && ts.isStringLiteral(statement.name)) {
      gap({ kind: "ambient-module" });
    } else if (modifier(statement, ts.SyntaxKind.ExportKeyword)) {
      if (modifier(statement, ts.SyntaxKind.DefaultKeyword)) {
        mergeKind(exports, "default", ts.isFunctionDeclaration(statement) ? "value" :
          ts.isInterfaceDeclaration(statement) ? "type-only" : "both");
      } else {
        for (const [name, kind] of declarationBindings(statement)) {
          if (validName(name)) mergeKind(exports, name, kind);
        }
      }
    }
  }

  const observe = (node: ts.Node) => {
    switch (node.kind) {
      case ts.SyntaxKind.ImportType: {
        const { argument, qualifier } = node as ts.ImportTypeNode;
        if (!ts.isLiteralTypeNode(argument)) return;
        const specifier = literalSpecifier(argument.literal);
        const name = importTypeName(qualifier);
        if (specifier !== undefined && (name === null || validName(name, specifier))) {
          imports.push({ specifier, name, kind: "type-only" });
        }
        return;
      }
      case ts.SyntaxKind.ImportEqualsDeclaration: {
        const declaration = node as ts.ImportEqualsDeclaration;
        if (!ts.isExternalModuleReference(declaration.moduleReference)) return;
        const specifier = literalSpecifier(declaration.moduleReference.expression);
        const exported = modifier(declaration, ts.SyntaxKind.ExportKeyword) && validName(declaration.name.text, specifier);
        gap({ kind: "import-equals", ...(exported ? { name: declaration.name.text } : {}),
          ...(specifier === undefined ? {} : { specifier }) });
        return;
      }
      case ts.SyntaxKind.CallExpression: {
        const call = node as ts.CallExpression;
        if (call.expression.kind === ts.SyntaxKind.ImportKeyword) {
          const specifier = literalSpecifier(call.arguments[0]);
          gap({ kind: "dynamic-import", ...(specifier === undefined ? {} : { specifier }) });
        } else if (isCommonJsMutation(call)) {
          gap({ kind: "commonjs-export" });
        }
        return;
      }
      case ts.SyntaxKind.BinaryExpression:
        if (isCommonJsMutation(node)) gap({ kind: "commonjs-export" });
    }
  };

  const recordRuntimeRequire = (specifier: string | undefined) => {
    gap({ kind: "runtime-require", ...(specifier === undefined ? {} : { specifier }) });
  };

  const finish = (): ModuleSymbols => ({
    exports: [...exports].sort(([left], [right]) => compareUnicodeCodeUnits(left, right)).map(([name, kind]) => ({ name, kind })),
    imports,
    reexports,
    gaps: [...gaps.values()]
  });
  return { observe, recordRuntimeRequire, finish };
}
