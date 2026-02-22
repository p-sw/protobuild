import * as ts from "typescript";
const exportModifier = ts.factory.createModifier(ts.SyntaxKind.ExportKeyword);
const keywordTypeMap = {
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
export function createTypeFromName(name) {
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
export function createTypeReference(name, typeArguments) {
    if (!typeArguments || typeArguments.length === 0) {
        return createTypeFromName(name);
    }
    return ts.factory.createTypeReferenceNode(name, typeArguments);
}
export function createTypeQuery(name) {
    return ts.factory.createTypeQueryNode(createIdentifier(name));
}
export function createLiteralType(value) {
    if (typeof value === "string") {
        return ts.factory.createLiteralTypeNode(createStringLiteral(value));
    }
    if (typeof value === "number") {
        return ts.factory.createLiteralTypeNode(ts.factory.createNumericLiteral(value));
    }
    return ts.factory.createLiteralTypeNode(value ? ts.factory.createTrue() : ts.factory.createFalse());
}
export function createArrayType(elementType) {
    return ts.factory.createArrayTypeNode(elementType);
}
export function createUnionType(types) {
    if (types.length === 0) {
        return createTypeFromName("never");
    }
    if (types.length === 1) {
        return types[0] ?? createTypeFromName("never");
    }
    return ts.factory.createUnionTypeNode(types);
}
export function createIntersectionType(types) {
    if (types.length === 0) {
        return createTypeFromName("never");
    }
    if (types.length === 1) {
        return types[0] ?? createTypeFromName("never");
    }
    return ts.factory.createIntersectionTypeNode(types);
}
export function createRecordType(valueType) {
    return createTypeReference("Record", [createTypeFromName("string"), valueType]);
}
export function createTypeLiteral(properties) {
    return ts.factory.createTypeLiteralNode(properties);
}
export function createPropertySignature(name, type, isOptional) {
    return ts.factory.createPropertySignature(undefined, createPropertyName(name), isOptional ? ts.factory.createToken(ts.SyntaxKind.QuestionToken) : undefined, type);
}
export function createImportDeclaration(names, moduleSpecifier) {
    const specifiers = names.map((name) => ts.factory.createImportSpecifier(false, undefined, createIdentifier(name)));
    const namedBindings = ts.factory.createNamedImports(specifiers);
    const clause = ts.factory.createImportClause(undefined, undefined, namedBindings);
    return ts.factory.createImportDeclaration(undefined, clause, createStringLiteral(moduleSpecifier));
}
export function createImportDeclarationWithAliases(names, moduleSpecifier) {
    const specifiers = names.map(({ name, alias }) => ts.factory.createImportSpecifier(false, alias ? createIdentifier(name) : undefined, createIdentifier(alias ?? name)));
    const namedBindings = ts.factory.createNamedImports(specifiers);
    const clause = ts.factory.createImportClause(undefined, undefined, namedBindings);
    return ts.factory.createImportDeclaration(undefined, clause, createStringLiteral(moduleSpecifier));
}
export function createExportedTypeAlias(name, type) {
    return ts.factory.createTypeAliasDeclaration([exportModifier], name, undefined, type);
}
export function createConstDeclaration(name, initializer, isExported = false) {
    const declaration = ts.factory.createVariableDeclaration(name, undefined, undefined, initializer);
    return ts.factory.createVariableStatement(isExported ? [exportModifier] : undefined, ts.factory.createVariableDeclarationList([declaration], ts.NodeFlags.Const));
}
export function createFunctionDeclaration(name, parameters, returnType, statements, isExported = false) {
    return ts.factory.createFunctionDeclaration(isExported ? [exportModifier] : undefined, undefined, name, undefined, parameters, returnType, ts.factory.createBlock(statements, true));
}
export function createNamespaceDeclaration(name, statements) {
    return ts.factory.createModuleDeclaration([exportModifier], createIdentifier(name), ts.factory.createModuleBlock(statements), ts.NodeFlags.Namespace);
}
export function createPropertyAccessExpression(expression, name) {
    return ts.factory.createPropertyAccessExpression(expression, name);
}
export function createCallExpression(expression, args) {
    return ts.factory.createCallExpression(expression, undefined, args);
}
export function createReturnStatement(expression) {
    return ts.factory.createReturnStatement(expression);
}
export function createAsConst(expression) {
    return ts.factory.createAsExpression(expression, ts.factory.createTypeReferenceNode("const", undefined));
}
export function createJsDocComment(node, description) {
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
    ts.addSyntheticLeadingComment(node, ts.SyntaxKind.MultiLineCommentTrivia, `* ${normalized} `, true);
    return node;
}
export function printStatements(statements) {
    if (statements.length === 0) {
        return "";
    }
    const sourceFile = ts.createSourceFile("generated.ts", "", ts.ScriptTarget.Latest, false, ts.ScriptKind.TS);
    const printer = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed });
    return printer.printList(ts.ListFormat.MultiLine, ts.factory.createNodeArray(statements), sourceFile);
}
