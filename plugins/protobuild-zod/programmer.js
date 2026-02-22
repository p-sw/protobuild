import * as ts from "typescript";
import {
  createCallExpression,
  createConstDeclaration,
  createIdentifier,
  createImportDeclaration,
  createNamespaceDeclaration,
  createPropertyAccessExpression,
  createPropertyName,
  createStringLiteral,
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

function getObjectMetadata(value) {
  const record = value;
  const optionalKeys = new Set(Array.isArray(record.$optional) ? record.$optional : []);
  const zodConstraints = record.$metadata
    && typeof record.$metadata === "object"
    && !Array.isArray(record.$metadata)
    ? record.$metadata
    : {};

  const entries = Object.entries(record)
    .filter(([key]) =>
      key !== "$optional"
      && key !== "$metadata"
      && key !== "$description"
      && key !== "$descriptions"
    )
    .map(([key, nestedValue]) => [key, nestedValue ?? "undefined"]);

  return { optionalKeys, zodConstraints, entries };
}

const zodConstraintMethodAlias = {
  minLength: "min",
  maxLength: "max",
  gte: "min",
  lte: "max",
};

const zodPrimitiveConstraints = new Set([
  "string",
  "number",
  "bigint",
  "boolean",
  "symbol",
  "undefined",
  "null",
]);

const zodStringStaticConstraintMethods = new Set([
  "email",
  "uuid",
  "url",
  "httpUrl",
  "hostname",
  "emoji",
  "base64",
  "base64url",
  "hex",
  "jwt",
  "nanoid",
  "cuid",
  "cuid2",
  "ulid",
  "ipv4",
  "ipv6",
  "mac",
  "cidrv4",
  "cidrv6",
  "hash",
  "iso.date",
  "iso.time",
  "iso.datetime",
  "iso.duration",
]);

function createZodPathExpression(base, path) {
  const steps = path.split(".").filter(Boolean);
  if (steps.length === 0) {
    return base;
  }

  let output = base;
  for (const step of steps) {
    output = createPropertyAccessExpression(output, step);
  }

  return output;
}

function createZodStaticCall(method, args = []) {
  return createCallExpression(
    createZodPathExpression(createIdentifier("z"), method),
    args,
  );
}

function createZodMethodCall(schema, method, args = []) {
  return createCallExpression(createZodPathExpression(schema, method), args);
}

function createConstraintValueLiteral(value) {
  if (typeof value === "string") {
    return createStringLiteral(value);
  }
  if (typeof value === "number") {
    return ts.factory.createNumericLiteral(value);
  }
  return value ? ts.factory.createTrue() : ts.factory.createFalse();
}

function applyZodConstraints(schema, constraints) {
  if (!constraints || Object.keys(constraints).length === 0) {
    return schema;
  }

  let output = schema;
  for (const [rawName, rawValue] of Object.entries(constraints)) {
    const methodName = zodConstraintMethodAlias[rawName] ?? rawName;

    if (methodName === "primitive") {
      continue;
    }

    if (zodStringStaticConstraintMethods.has(methodName)) {
      if (rawValue === false) {
        continue;
      }

      const formatSchema = createZodStaticCall(
        methodName,
        rawValue === true ? [] : [createConstraintValueLiteral(rawValue)],
      );
      output = createZodMethodCall(output, "pipe", [formatSchema]);
      continue;
    }

    if (rawValue === true) {
      output = createZodMethodCall(output, methodName);
      continue;
    }

    output = createZodMethodCall(output, methodName, [
      createConstraintValueLiteral(rawValue),
    ]);
  }

  return output;
}

function extractPrimitiveConstraint(constraints) {
  if (!constraints) {
    return undefined;
  }

  const primitive = constraints.primitive;
  if (typeof primitive !== "string") {
    return undefined;
  }

  return zodPrimitiveConstraints.has(primitive) ? primitive : undefined;
}

function removeConstraint(constraints, key) {
  if (!constraints || !(key in constraints)) {
    return constraints;
  }

  const nextEntries = Object.entries(constraints).filter(([entryKey]) => entryKey !== key);
  if (nextEntries.length === 0) {
    return undefined;
  }

  return Object.fromEntries(nextEntries);
}

function createLiteralUnionSchema(values) {
  if (values.length === 0) {
    return undefined;
  }

  const literalValues = [];
  for (const item of values) {
    if (!isLiteralValue(item)) {
      return undefined;
    }
    literalValues.push(createConstraintValueLiteral(item.value));
  }

  return createZodStaticCall("literal", [
    ts.factory.createArrayLiteralExpression(literalValues, true),
  ]);
}

function createZodUnionSchema(values) {
  const literalUnionSchema = createLiteralUnionSchema(values);
  if (literalUnionSchema) {
    return literalUnionSchema;
  }

  return createZodStaticCall("union", [
    ts.factory.createArrayLiteralExpression(
      values.map((item) => renderProtoZodValue(item)),
      true,
    ),
  ]);
}

function renderProtoZodValue(value, constraints) {
  const primitive = extractPrimitiveConstraint(constraints);
  const effectiveConstraints = removeConstraint(constraints, "primitive");

  if (primitive) {
    return applyZodConstraints(createZodStaticCall(primitive), effectiveConstraints);
  }

  if (typeof value === "string") {
    let schema;

    switch (value) {
      case "string":
        schema = createZodStaticCall("string");
        break;
      case "number":
        schema = createZodStaticCall("number");
        break;
      case "boolean":
        schema = createZodStaticCall("boolean");
        break;
      case "null":
        schema = createZodStaticCall("null");
        break;
      case "undefined":
        schema = createZodStaticCall("undefined");
        break;
      case "object":
        schema = createZodStaticCall("record", [createZodStaticCall("unknown")]);
        break;
      default:
        schema = createZodStaticCall("any");
        break;
    }

    return applyZodConstraints(schema, effectiveConstraints);
  }

  if (isRefValue(value)) {
    return applyZodConstraints(createIdentifier(`${value.ref}Schema`), effectiveConstraints);
  }

  if (isArrayType(value)) {
    return applyZodConstraints(
      createZodStaticCall("array", [renderProtoZodValue(value.arrayOf)]),
      effectiveConstraints,
    );
  }

  if (isOrValue(value)) {
    return applyZodConstraints(createZodUnionSchema(value.or), effectiveConstraints);
  }

  if (isAndValue(value)) {
    if (value.and.length === 0) {
      return applyZodConstraints(createZodStaticCall("never"), effectiveConstraints);
    }

    const [first, ...rest] = value.and;
    let intersectionSchema = renderProtoZodValue(first);
    for (const item of rest) {
      intersectionSchema = createZodStaticCall("intersection", [
        intersectionSchema,
        renderProtoZodValue(item),
      ]);
    }

    return applyZodConstraints(intersectionSchema, effectiveConstraints);
  }

  if (isRecordValue(value)) {
    return applyZodConstraints(
      createZodStaticCall("record", [renderProtoZodValue(value.value)]),
      effectiveConstraints,
    );
  }

  if (isOmitValue(value)) {
    const mask = ts.factory.createObjectLiteralExpression(
      value.keys.map((key) =>
        ts.factory.createPropertyAssignment(createPropertyName(key), ts.factory.createTrue())
      ),
      true,
    );

    return applyZodConstraints(
      createZodMethodCall(renderProtoZodValue(value.of), "omit", [mask]),
      effectiveConstraints,
    );
  }

  if (isPickValue(value)) {
    const mask = ts.factory.createObjectLiteralExpression(
      value.keys.map((key) =>
        ts.factory.createPropertyAssignment(createPropertyName(key), ts.factory.createTrue())
      ),
      true,
    );

    return applyZodConstraints(
      createZodMethodCall(renderProtoZodValue(value.of), "pick", [mask]),
      effectiveConstraints,
    );
  }

  if (isExcludeValue(value)) {
    return applyZodConstraints(renderProtoZodValue(value.from), effectiveConstraints);
  }

  if (isLiteralValue(value)) {
    return applyZodConstraints(
      createZodStaticCall("literal", [createConstraintValueLiteral(value.value)]),
      effectiveConstraints,
    );
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return applyZodConstraints(
        createZodStaticCall("array", [createZodStaticCall("unknown")]),
        effectiveConstraints,
      );
    }

    if (value.length === 1) {
      const first = value[0];
      if (first === undefined) {
        return applyZodConstraints(
          createZodStaticCall("array", [createZodStaticCall("unknown")]),
          effectiveConstraints,
        );
      }

      return applyZodConstraints(
        createZodStaticCall("array", [renderProtoZodValue(first)]),
        effectiveConstraints,
      );
    }

    return applyZodConstraints(
      createZodStaticCall("array", [createZodUnionSchema(value)]),
      effectiveConstraints,
    );
  }

  const metadata = getObjectMetadata(value);
  const shape = ts.factory.createObjectLiteralExpression(
    metadata.entries.map(([key, nestedValue]) => {
      let fieldSchema = renderProtoZodValue(nestedValue, metadata.zodConstraints[key]);
      if (metadata.optionalKeys.has(key)) {
        fieldSchema = createZodMethodCall(fieldSchema, "optional");
      }
      return ts.factory.createPropertyAssignment(createPropertyName(key), fieldSchema);
    }),
    true,
  );

  return applyZodConstraints(createZodStaticCall("object", [shape]), effectiveConstraints);
}

function emitSchemaBlock(statements, name, value) {
  if (value === undefined) {
    return;
  }

  statements.push(createConstDeclaration(`${name}Schema`, renderProtoZodValue(value), true));
}

export function generateProtoZodModule(proto) {
  const sections = [];
  const hasZodSchema =
    (proto.types && Object.keys(proto.types).length > 0)
    || Object.values(proto.routes).some(
      (route) => route.param || route.query || route.body || route.returns,
    );

  if (hasZodSchema) {
    sections.push(printStatements([createImportDeclaration(["z"], "zod")]));
  }

  if (proto.types && Object.keys(proto.types).length > 0) {
    const typeStatements = [];
    for (const [typeName, typeValue] of Object.entries(proto.types)) {
      typeStatements.push(
        createConstDeclaration(`${typeName}Schema`, renderProtoZodValue(typeValue), true),
      );
    }
    sections.push(printStatements(typeStatements));
  }

  const routeSections = Object.entries(proto.routes)
    .map(([routeKey, route], index) => {
      const exportName = getPascalRouteName(routeKey, index + 1);
      const namespaceStatements = [];

      emitSchemaBlock(namespaceStatements, "Param", route.param);
      emitSchemaBlock(namespaceStatements, "Query", route.query);
      emitSchemaBlock(namespaceStatements, "Body", route.body);
      emitSchemaBlock(namespaceStatements, "Return", route.returns);

      if (namespaceStatements.length === 0) {
        return "";
      }

      return printStatements([createNamespaceDeclaration(exportName, namespaceStatements)]);
    })
    .filter(Boolean);

  if (routeSections.length > 0) {
    sections.push(routeSections.join("\n\n"));
  }

  return sections.join("\n\n");
}
