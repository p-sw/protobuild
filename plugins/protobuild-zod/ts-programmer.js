import * as ts from "typescript";

const exportModifier = ts.factory.createModifier(ts.SyntaxKind.ExportKeyword);
const identifierRegex = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export function createIdentifier(name) {
  return ts.factory.createIdentifier(name);
}

export function createStringLiteral(value) {
  return ts.factory.createStringLiteral(value);
}

export function createPropertyName(name) {
  return identifierRegex.test(name)
    ? createIdentifier(name)
    : createStringLiteral(name);
}

export function createImportDeclaration(names, moduleSpecifier) {
  const specifiers = names.map((name) =>
    ts.factory.createImportSpecifier(false, undefined, createIdentifier(name)),
  );
  const namedBindings = ts.factory.createNamedImports(specifiers);
  const clause = ts.factory.createImportClause(undefined, undefined, namedBindings);

  return ts.factory.createImportDeclaration(
    undefined,
    clause,
    createStringLiteral(moduleSpecifier),
  );
}

export function createConstDeclaration(name, initializer, isExported = false) {
  const declaration = ts.factory.createVariableDeclaration(
    name,
    undefined,
    undefined,
    initializer,
  );

  return ts.factory.createVariableStatement(
    isExported ? [exportModifier] : undefined,
    ts.factory.createVariableDeclarationList([declaration], ts.NodeFlags.Const),
  );
}

export function createNamespaceDeclaration(name, statements) {
  return ts.factory.createModuleDeclaration(
    [exportModifier],
    createIdentifier(name),
    ts.factory.createModuleBlock(statements),
    ts.NodeFlags.Namespace,
  );
}

export function createPropertyAccessExpression(expression, name) {
  return ts.factory.createPropertyAccessExpression(expression, name);
}

export function createCallExpression(expression, args) {
  return ts.factory.createCallExpression(expression, undefined, args);
}

export function printStatements(statements) {
  if (statements.length === 0) {
    return "";
  }

  const sourceFile = ts.createSourceFile(
    "generated.ts",
    "",
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TS,
  );
  const printer = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed });

  return printer.printList(
    ts.ListFormat.MultiLine,
    ts.factory.createNodeArray(statements),
    sourceFile,
  );
}
