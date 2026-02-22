import * as ts from "typescript";

const exportModifier = ts.factory.createModifier(ts.SyntaxKind.ExportKeyword);
const keywordTypeMap: Record<string, ts.KeywordTypeSyntaxKind> = {
  any: ts.SyntaxKind.AnyKeyword,
  unknown: ts.SyntaxKind.UnknownKeyword,
  never: ts.SyntaxKind.NeverKeyword,
  void: ts.SyntaxKind.VoidKeyword,
  undefined: ts.SyntaxKind.UndefinedKeyword,
  string: ts.SyntaxKind.StringKeyword,
  number: ts.SyntaxKind.NumberKeyword,
  boolean: ts.SyntaxKind.BooleanKeyword,
  object: ts.SyntaxKind.ObjectKeyword,
  bigint: ts.SyntaxKind.BigIntKeyword,
  symbol: ts.SyntaxKind.SymbolKeyword,
};
const identifierRegex = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export function createIdentifier(name: string): ts.Identifier {
  return ts.factory.createIdentifier(name);
}

export function createStringLiteral(value: string): ts.StringLiteral {
  return ts.factory.createStringLiteral(value);
}

export function createPropertyName(name: string): ts.PropertyName {
  return identifierRegex.test(name)
    ? createIdentifier(name)
    : createStringLiteral(name);
}

export function createTypeFromName(name: string): ts.TypeNode {
  if (name === "null") {
    return ts.factory.createLiteralTypeNode(ts.factory.createNull());
  }
  if (name === "this") {
    return ts.factory.createThisTypeNode();
  }
  const keyword = keywordTypeMap[name];
  if (keyword) {
    return ts.factory.createKeywordTypeNode(keyword);
  }
  return ts.factory.createTypeReferenceNode(name, undefined);
}

export function createTypeReference(
  name: string,
  typeArguments?: ts.TypeNode[],
): ts.TypeNode {
  if (!typeArguments || typeArguments.length === 0) {
    return createTypeFromName(name);
  }
  return ts.factory.createTypeReferenceNode(name, typeArguments);
}

export function createTypeQuery(name: string): ts.TypeNode {
  return ts.factory.createTypeQueryNode(createIdentifier(name));
}

export function createLiteralType(
  value: string | number | boolean,
): ts.TypeNode {
  if (typeof value === "string") {
    return ts.factory.createLiteralTypeNode(createStringLiteral(value));
  }
  if (typeof value === "number") {
    return ts.factory.createLiteralTypeNode(ts.factory.createNumericLiteral(value));
  }
  return ts.factory.createLiteralTypeNode(
    value ? ts.factory.createTrue() : ts.factory.createFalse(),
  );
}

export function createArrayType(elementType: ts.TypeNode): ts.TypeNode {
  return ts.factory.createArrayTypeNode(elementType);
}

export function createUnionType(types: ts.TypeNode[]): ts.TypeNode {
  if (types.length === 0) {
    return createTypeFromName("never");
  }
  if (types.length === 1) {
    return types[0] ?? createTypeFromName("never");
  }
  return ts.factory.createUnionTypeNode(types);
}

export function createIntersectionType(types: ts.TypeNode[]): ts.TypeNode {
  if (types.length === 0) {
    return createTypeFromName("never");
  }
  if (types.length === 1) {
    return types[0] ?? createTypeFromName("never");
  }
  return ts.factory.createIntersectionTypeNode(types);
}

export function createRecordType(valueType: ts.TypeNode): ts.TypeNode {
  return createTypeReference("Record", [createTypeFromName("string"), valueType]);
}

export function createTypeLiteral(
  properties: ts.PropertySignature[],
): ts.TypeLiteralNode {
  return ts.factory.createTypeLiteralNode(properties);
}

export function createPropertySignature(
  name: string,
  type: ts.TypeNode,
  isOptional: boolean,
): ts.PropertySignature {
  return ts.factory.createPropertySignature(
    undefined,
    createPropertyName(name),
    isOptional ? ts.factory.createToken(ts.SyntaxKind.QuestionToken) : undefined,
    type,
  );
}

export function createImportDeclaration(
  names: string[],
  moduleSpecifier: string,
): ts.ImportDeclaration {
  const specifiers = names.map((name) =>
    ts.factory.createImportSpecifier(false, undefined, createIdentifier(name)),
  );
  const namedBindings = ts.factory.createNamedImports(specifiers);
  const clause = ts.factory.createImportClause(
    undefined,
    undefined,
    namedBindings,
  );
  return ts.factory.createImportDeclaration(
    undefined,
    clause,
    createStringLiteral(moduleSpecifier),
  );
}

export function createImportDeclarationWithAliases(
  names: Array<{ name: string; alias?: string }>,
  moduleSpecifier: string,
): ts.ImportDeclaration {
  const specifiers = names.map(({ name, alias }) =>
    ts.factory.createImportSpecifier(
      false,
      alias ? createIdentifier(name) : undefined,
      createIdentifier(alias ?? name),
    ),
  );
  const namedBindings = ts.factory.createNamedImports(specifiers);
  const clause = ts.factory.createImportClause(
    undefined,
    undefined,
    namedBindings,
  );
  return ts.factory.createImportDeclaration(
    undefined,
    clause,
    createStringLiteral(moduleSpecifier),
  );
}

export function createExportedTypeAlias(
  name: string,
  type: ts.TypeNode,
): ts.TypeAliasDeclaration {
  return ts.factory.createTypeAliasDeclaration(
    [exportModifier],
    name,
    undefined,
    type,
  );
}

export function createConstDeclaration(
  name: string,
  initializer: ts.Expression,
  isExported: boolean = false,
): ts.VariableStatement {
  const declaration = ts.factory.createVariableDeclaration(
    name,
    undefined,
    undefined,
    initializer,
  );
  return ts.factory.createVariableStatement(
    isExported ? [exportModifier] : undefined,
    ts.factory.createVariableDeclarationList(
      [declaration],
      ts.NodeFlags.Const,
    ),
  );
}

export function createFunctionDeclaration(
  name: string,
  parameters: ts.ParameterDeclaration[],
  returnType: ts.TypeNode | undefined,
  statements: ts.Statement[],
  isExported: boolean = false,
): ts.FunctionDeclaration {
  return ts.factory.createFunctionDeclaration(
    isExported ? [exportModifier] : undefined,
    undefined,
    name,
    undefined,
    parameters,
    returnType,
    ts.factory.createBlock(statements, true),
  );
}

export function createNamespaceDeclaration(
  name: string,
  statements: ts.Statement[],
): ts.ModuleDeclaration {
  return ts.factory.createModuleDeclaration(
    [exportModifier],
    createIdentifier(name),
    ts.factory.createModuleBlock(statements),
    ts.NodeFlags.Namespace,
  );
}

export function createPropertyAccessExpression(
  expression: ts.Expression,
  name: string,
): ts.PropertyAccessExpression {
  return ts.factory.createPropertyAccessExpression(expression, name);
}

export function createCallExpression(
  expression: ts.Expression,
  args: ts.Expression[],
): ts.CallExpression {
  return ts.factory.createCallExpression(expression, undefined, args);
}

export function createReturnStatement(
  expression: ts.Expression,
): ts.ReturnStatement {
  return ts.factory.createReturnStatement(expression);
}

export function createAsConst(expression: ts.Expression): ts.Expression {
  return ts.factory.createAsExpression(
    expression,
    ts.factory.createTypeReferenceNode("const", undefined),
  );
}

export function createJsDocComment<T extends ts.Node>(
  node: T,
  description?: string,
): T {
  if (!description) {
    return node;
  }
  const normalized = description
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\*\//g, "*\\/"))
    .join("\n * ")
    .trim();

  if (normalized.length === 0) {
    return node;
  }

  ts.addSyntheticLeadingComment(
    node,
    ts.SyntaxKind.MultiLineCommentTrivia,
    `* ${normalized} `,
    true,
  );
  return node;
}

export function printStatements(statements: ts.Statement[]): string {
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
