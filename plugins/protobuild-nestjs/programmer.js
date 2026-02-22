import {
  createArrayType,
  createAsConst,
  createCallExpression,
  createConstDeclaration,
  createExportedTypeAlias,
  createFunctionDeclaration,
  createIdentifier,
  createJsDocComment,
  createIntersectionType,
  createImportDeclaration,
  createLiteralType,
  createNamespaceDeclaration,
  createPropertyAccessExpression,
  createPropertyName,
  createPropertySignature,
  createRecordType,
  createReturnStatement,
  createStringLiteral,
  createTypeFromName,
  createTypeLiteral,
  createTypeReference,
  createUnionType,
  printStatements,
} from "./ts-programmer.js";

function toPascalCase(input) {
  const parts = input
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .split(" ")
    .filter(Boolean);

  const name = parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

  if (!name || /^[0-9]/.test(name)) {
    return `Route${name}`;
  }

  return name;
}

function getPascalRouteName(routeKey, index) {
  const name = toPascalCase(routeKey);
  return name === "Route" ? `Route${index}` : name;
}

function createControllerPathExport(proto) {
  if (!proto.controller || !proto.controllerPath) {
    return undefined;
  }

  return createConstDeclaration(
    `${proto.controller}Path`,
    createStringLiteral(proto.controllerPath),
    true,
  );
}

function isRefValue(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && value.$type === "ref" && typeof value.ref === "string";
}

function isArrayType(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && value.$type === "array" && "arrayOf" in value;
}

function isOrValue(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && value.$type === "or" && Array.isArray(value.or);
}

function isAndValue(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && value.$type === "and" && Array.isArray(value.and);
}

function isRecordValue(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && value.$type === "record" && "value" in value;
}

function isOmitValue(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && value.$type === "omit" && "of" in value && Array.isArray(value.keys);
}

function isPickValue(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && value.$type === "pick" && "of" in value && Array.isArray(value.keys);
}

function isExcludeValue(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && value.$type === "exclude" && "from" in value && "of" in value;
}

function isLiteralValue(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && value.$type === "literal" && "scalar" in value && "value" in value;
}

function createStringLiteralUnion(keys) {
  if (keys.length === 0) {
    return createTypeFromName("never");
  }

  return createUnionType(keys.map((key) => createLiteralType(key)));
}

function getObjectMetadata(value) {
  const record = value;
  const optionalKeys = new Set(Array.isArray(record.$optional) ? record.$optional : []);
  const keyDescriptions = record.$descriptions
    && typeof record.$descriptions === "object"
    && !Array.isArray(record.$descriptions)
    ? record.$descriptions
    : {};

  const entries = Object.entries(record)
    .filter(([key]) =>
      key !== "$optional"
      && key !== "$metadata"
      && key !== "$description"
      && key !== "$descriptions"
    )
    .map(([key, nestedValue]) => [key, nestedValue ?? "undefined"]);

  return { optionalKeys, keyDescriptions, entries };
}

function getTypeDescription(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return typeof value.$description === "string" ? value.$description : undefined;
}

function renderProtoValue(value) {
  if (typeof value === "string") {
    return createTypeFromName(value);
  }

  if (isRefValue(value)) {
    return createTypeReference(value.ref);
  }

  if (isArrayType(value)) {
    return createArrayType(renderProtoValue(value.arrayOf));
  }

  if (isOrValue(value)) {
    return createUnionType(value.or.map((item) => renderProtoValue(item)));
  }

  if (isAndValue(value)) {
    return createIntersectionType(value.and.map((item) => renderProtoValue(item)));
  }

  if (isRecordValue(value)) {
    return createRecordType(renderProtoValue(value.value));
  }

  if (isOmitValue(value)) {
    const keys = createStringLiteralUnion(value.keys);
    return createTypeReference("Omit", [renderProtoValue(value.of), keys]);
  }

  if (isPickValue(value)) {
    const keys = createStringLiteralUnion(value.keys);
    return createTypeReference("Pick", [renderProtoValue(value.of), keys]);
  }

  if (isExcludeValue(value)) {
    return createTypeReference("Exclude", [
      renderProtoValue(value.from),
      renderProtoValue(value.of),
    ]);
  }

  if (isLiteralValue(value)) {
    return createLiteralType(value.value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return createArrayType(createTypeFromName("unknown"));
    }

    if (value.length === 1) {
      const first = value[0];
      if (first === undefined) {
        return createArrayType(createTypeFromName("unknown"));
      }
      return createArrayType(renderProtoValue(first));
    }

    const union = createUnionType(value.map((item) => renderProtoValue(item)));
    return createTypeReference("Array", [union]);
  }

  if (value && typeof value === "object") {
    const metadata = getObjectMetadata(value);
    if (metadata.entries.length === 0) {
      return createTypeLiteral([]);
    }

    const properties = metadata.entries.map(([key, nestedValue]) =>
      createJsDocComment(
        createPropertySignature(
          key,
          renderProtoValue(nestedValue),
          metadata.optionalKeys.has(key),
        ),
        metadata.keyDescriptions[key],
      )
    );

    return createTypeLiteral(properties);
  }

  return createTypeFromName("unknown");
}

function emitTypeBlock(statements, name, value) {
  if (value === undefined) {
    return;
  }

  statements.push(createExportedTypeAlias(name, renderProtoValue(value)));
}

const methodDecoratorMap = {
  get: "Get",
  post: "Post",
  put: "Put",
  delete: "Delete",
  patch: "Patch",
  head: "Head",
  options: "Options",
};

function getDecoratorImports(proto) {
  const methods = new Set();
  for (const route of Object.values(proto.routes)) {
    methods.add(methodDecoratorMap[route.method]);
  }
  return Array.from(methods).sort();
}

export function generateProtoNestModule(proto) {
  const sections = [];
  const imports = getDecoratorImports(proto);

  if (imports.length > 0) {
    sections.push(printStatements([createImportDeclaration(imports, "@nestjs/common")]));
  }

  const controllerPathExport = createControllerPathExport(proto);
  if (controllerPathExport) {
    sections.push(printStatements([controllerPathExport]));
  }

  if (proto.types && Object.keys(proto.types).length > 0) {
    const typeStatements = [];

    for (const [typeName, typeValue] of Object.entries(proto.types)) {
      typeStatements.push(
        createJsDocComment(
          createExportedTypeAlias(typeName, renderProtoValue(typeValue)),
          getTypeDescription(typeValue),
        ),
      );
    }

    sections.push(printStatements(typeStatements));
  }

  const routeSections = Object.entries(proto.routes).map(([routeKey, route], index) => {
    const exportName = getPascalRouteName(routeKey, index + 1);
    const decorator = methodDecoratorMap[route.method];

    const functionDeclaration = createFunctionDeclaration(
      exportName,
      [],
      createTypeReference("MethodDecorator"),
      [
        createReturnStatement(
          createCallExpression(createIdentifier(decorator), [
            createPropertyAccessExpression(createIdentifier(exportName), "path"),
          ]),
        ),
      ],
      true,
    );

    const namespaceStatements = [
      createConstDeclaration("method", createAsConst(createStringLiteral(route.method)), true),
      createConstDeclaration("path", createStringLiteral(route.path), true),
    ];

    emitTypeBlock(namespaceStatements, "Param", route.param);
    emitTypeBlock(namespaceStatements, "Query", route.query);
    emitTypeBlock(namespaceStatements, "Body", route.body);
    emitTypeBlock(namespaceStatements, "Return", route.returns);

    const namespaceDeclaration = createNamespaceDeclaration(exportName, namespaceStatements);

    return printStatements([
      createJsDocComment(functionDeclaration, route.description),
      namespaceDeclaration,
    ]);
  });

  if (routeSections.length > 0) {
    sections.push(routeSections.join("\n\n"));
  }

  return sections.join("\n\n");
}
