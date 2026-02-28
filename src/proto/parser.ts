import { lexProto, type Token } from "./lexer.js";

export type ProtoScalarType =
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "undefined"
  | "object";

export type ProtoValue =
  | ProtoScalarType
  | ProtoObject
  | ProtoArray
  | ProtoArrayOf
  | ProtoRef
  | ProtoOr
  | ProtoAnd
  | ProtoOmit
  | ProtoPick
  | ProtoExclude
  | ProtoRecord
  | ProtoLiteral;

export type ProtoConstraintValue = string | number | boolean;

export type ProtoFieldConstraints = Record<string, ProtoConstraintValue>;

export type ProtoFieldMetadata = Record<string, ProtoFieldConstraints>;
export type ProtoFieldDescriptions = Record<string, string>;

export interface ProtoObject {
  $optional?: string[];
  $metadata?: ProtoFieldMetadata;
  $description?: string;
  $descriptions?: ProtoFieldDescriptions;
  [key: string]:
    | ProtoValue
    | string[]
    | ProtoFieldMetadata
    | ProtoFieldDescriptions
    | string
    | undefined;
}

export type ProtoArray = ProtoValue[];

export interface ProtoArrayOf {
  $type: "array";
  arrayOf: ProtoValue;
}

export interface ProtoRef {
  $type: "ref";
  ref: string;
}

export interface ProtoOr {
  $type: "or";
  or: ProtoValue[];
}

export interface ProtoAnd {
  $type: "and";
  and: ProtoValue[];
}

export interface ProtoOmit {
  $type: "omit";
  of: ProtoValue;
  keys: string[];
}

export interface ProtoPick {
  $type: "pick";
  of: ProtoValue;
  keys: string[];
}

export interface ProtoExclude {
  $type: "exclude";
  from: ProtoValue;
  of: ProtoValue;
}

export interface ProtoRecord {
  $type: "record";
  value: ProtoValue;
}

export interface ProtoLiteral {
  $type: "literal";
  scalar: "string" | "number" | "boolean";
  value: string | number | boolean;
}

export interface ProtoThrow {
  status: number;
  type: ProtoValue;
}

export type ProtoMethod =
  | "get"
  | "post"
  | "put"
  | "delete"
  | "patch"
  | "head"
  | "options";

export interface IProtoRoute {
  path: string;
  method: ProtoMethod;
  description?: string;
  param?: ProtoObject;
  query?: ProtoObject;
  body?: ProtoObject;
  returns?: ProtoValue;
  throws?: ProtoThrow[];
}

export interface IProto {
  routes: Record<string, IProtoRoute>;
  types?: Record<string, ProtoValue>;
  controller?: string;
  controllerPath?: string;
}

const scalarTypes = new Set<ProtoScalarType>([
  "string",
  "number",
  "boolean",
  "null",
  "undefined",
  "object",
]);

const methodTypes = new Set<ProtoMethod>([
  "get",
  "post",
  "put",
  "delete",
  "patch",
  "head",
  "options",
]);

const bodyMethods = new Set<ProtoMethod>(["post", "put", "patch"]);
const strictIdentifierPattern = /^[A-Za-z0-9_]+$/;
const httpPathSegmentPattern = /^[A-Za-z0-9._~!$&'()*+,;=:@%-]*$/;

export class ProtoParseError extends Error {
  readonly startIndex: number;
  readonly endIndex: number;

  constructor(
    message: string,
    token: Token,
    sourceName?: string,
    endToken: Token = token,
  ) {
    const location = `${token.line}:${token.column}`;
    const prefix = sourceName ? `${sourceName}:${location}` : location;
    super(`[protobuild] Proto parse error at ${prefix}: ${message}`);
    this.name = "ProtoParseError";
    this.startIndex = token.index;
    this.endIndex = endToken.index + Math.max(1, endToken.value.length);
  }
}

export class ProtoMultiParseError extends Error {
  readonly errors: ProtoParseError[];

  constructor(errors: ProtoParseError[]) {
    const first = errors[0];
    const message = first ? first.message : "[protobuild] Proto parse error.";
    super(message);
    this.name = "ProtoMultiParseError";
    this.errors = errors;
  }
}

class Parser {
  private tokens: Token[];
  private index = 0;
  private sourceName?: string;
  private referencedTypes: Array<{ name: string; token: Token }> = [];
  private semanticErrors: ProtoParseError[] = [];

  constructor(source: string, sourceName?: string) {
    this.tokens = lexProto(source);
    this.sourceName = sourceName;
  }

  parse(): IProto {
    const routes: Record<string, IProtoRoute> = {};
    const types: Record<string, ProtoValue> = {};
    let controller: string | undefined;
    let controllerPath: string | undefined;
    let pendingDeclarationDescription: string | undefined;

    while (!this.isAtEnd()) {
      if (this.matchSymbol(";")) {
        continue;
      }

      const declarationDescription = this.matchDocComment();
      if (declarationDescription !== undefined) {
        pendingDeclarationDescription = this.mergeDescriptions(
          pendingDeclarationDescription,
          declarationDescription,
        );
        continue;
      }

      if (this.matchKeyword("controller")) {
        if (pendingDeclarationDescription !== undefined) {
          this.error("Doc comment can only be applied to interface or route.");
        }
        if (controller) {
          this.error("Duplicate controller declaration.");
        }
        const parsedController = this.parseController();
        controller = parsedController.name;
        controllerPath = parsedController.path;
        continue;
      }

      if (this.matchKeyword("interface")) {
        const { name, value } = this.parseInterface(pendingDeclarationDescription);
        if (types[name]) {
          this.error(`Duplicate interface name "${name}".`);
        }
        types[name] = value;
        pendingDeclarationDescription = undefined;
        continue;
      }

      if (this.matchKeyword("route")) {
        const { name, route } = this.parseRoute(pendingDeclarationDescription, "");
        if (routes[name]) {
          this.error(`Duplicate route name "${name}".`);
        }
        routes[name] = route;
        pendingDeclarationDescription = undefined;
        continue;
      }

      if (this.matchKeyword("path")) {
        if (pendingDeclarationDescription !== undefined) {
          this.error("Doc comment can only be applied to interface or route.");
        }
        this.parsePathBlock("", routes);
        continue;
      }

      if (pendingDeclarationDescription !== undefined) {
        this.error("Doc comment must be followed by an interface or route declaration.");
      }
      this.error("Unexpected token.");
    }

    if (pendingDeclarationDescription !== undefined) {
      this.error("Doc comment must be followed by an interface or route declaration.");
    }

    const proto: IProto = { routes };
    if (Object.keys(types).length > 0) {
      proto.types = types;
    }
    if (controller) {
      proto.controller = controller;
    }
    if (controllerPath) {
      proto.controllerPath = controllerPath;
    }
    this.validateReferencedTypes(types);
    this.throwIfSemanticErrors();
    return proto;
  }

  private parseController(): { name: string; path?: string } {
    const name = this.expectIdentifier("controller name");
    let controllerPath: string | undefined;
    const next = this.peek();
    if (this.isPathLikeToken(next)) {
      controllerPath = this.parsePath();
    }
    this.matchSymbol(";");
    return {
      name,
      path: controllerPath,
    };
  }

  private parseInterface(description?: string): { name: string; value: ProtoValue } {
    const nameToken = this.expectIdentifierToken("interface name");
    const name = this.assertStrictIdentifier(nameToken, "interface name");
    const value = this.parseObjectType();
    if (description !== undefined) {
      value.$description = description;
    }
    this.matchSymbol(";");
    return { name, value };
  }

  private parsePathBlock(
    basePathPrefix: string,
    routes: Record<string, IProtoRoute>,
  ): void {
    const declaredPathPrefix = this.parsePath();
    const pathPrefix = this.joinPathPrefix(basePathPrefix, declaredPathPrefix);
    let pendingRouteDescription: string | undefined;

    this.expectSymbol("{", "path block start");

    while (!this.checkSymbol("}")) {
      if (this.matchSymbol(";") || this.matchSymbol(",")) {
        continue;
      }

      const declarationDescription = this.matchDocComment();
      if (declarationDescription !== undefined) {
        pendingRouteDescription = this.mergeDescriptions(
          pendingRouteDescription,
          declarationDescription,
        );
        continue;
      }

      if (this.matchKeyword("route")) {
        const { name, route } = this.parseRoute(pendingRouteDescription, pathPrefix);
        if (routes[name]) {
          this.error(`Duplicate route name "${name}".`);
        }
        routes[name] = route;
        pendingRouteDescription = undefined;
        continue;
      }

      if (this.matchKeyword("path")) {
        if (pendingRouteDescription !== undefined) {
          this.error("Doc comment must be followed by a route declaration.");
        }
        this.parsePathBlock(pathPrefix, routes);
        continue;
      }

      if (pendingRouteDescription !== undefined) {
        this.error("Doc comment must be followed by a route declaration.");
      }
      this.error("Unexpected token in path block.");
    }

    if (pendingRouteDescription !== undefined) {
      this.error("Doc comment must be followed by a route declaration.");
    }

    this.expectSymbol("}", "path block end");
    this.matchSymbol(";");
  }

  private parseRoute(
    description?: string,
    pathPrefix: string = "",
  ): { name: string; route: IProtoRoute } {
    const nameToken = this.expectIdentifierToken("route name");
    const name = this.assertStrictIdentifier(nameToken, "route name");
    this.expectSymbol("@", "route method separator");
    const methodToken = this.expectIdentifier("route method");
    const method = methodToken.toLowerCase() as ProtoMethod;
    if (!methodTypes.has(method)) {
      this.error(`Unknown route method "${methodToken}".`);
    }

    const route: IProtoRoute = {
      path: "",
      method,
    };
    if (description !== undefined) {
      route.description = description;
    }
    const throwEntries: ProtoThrow[] = [];

    this.expectSymbol("{", "route block start");

    while (!this.checkSymbol("}")) {
      if (this.matchSymbol(";") || this.matchSymbol(",")) {
        continue;
      }

      if (this.matchDocComment() !== undefined) {
        continue;
      }

      if (this.matchKeyword("path")) {
        if (route.path) {
          this.error("Duplicate path declaration.");
        }
        route.path = this.parseRoutePath(pathPrefix);
        this.matchSymbol(";");
        continue;
      }

      if (this.matchKeyword("param")) {
        if (route.param) {
          this.error("Duplicate param declaration.");
        }
        route.param = this.parseObjectType();
        this.matchSymbol(";");
        continue;
      }

      if (this.matchKeyword("query")) {
        if (route.query) {
          this.error("Duplicate query declaration.");
        }
        route.query = this.parseObjectType();
        this.matchSymbol(";");
        continue;
      }

      if (this.matchKeyword("body")) {
        if (route.body) {
          this.error("Duplicate body declaration.");
        }
        const bodyStartToken = this.previous();
        route.body = this.parseObjectType();
        const bodyEndToken = this.previous();
        if (!bodyMethods.has(route.method)) {
          this.addSemanticError(
            `Route "${name}" has a body but method "${route.method}" does not allow one.`,
            bodyStartToken,
            bodyEndToken,
          );
        }
        this.matchSymbol(";");
        continue;
      }

      if (this.matchKeyword("return") || this.matchKeyword("returns")) {
        if (route.returns) {
          this.error("Duplicate return declaration.");
        }
        route.returns = this.parseType();
        this.matchSymbol(";");
        continue;
      }

      if (this.matchKeyword("throws")) {
        throwEntries.push(...this.parseThrows());
        this.matchSymbol(";");
        continue;
      }

      this.error("Unexpected token in route block.");
    }

    this.expectSymbol("}", "route block end");
    this.matchSymbol(";");

    if (!route.path) {
      this.error(`Route "${name}" is missing a path declaration.`);
    }
    if (throwEntries.length > 0) {
      route.throws = throwEntries;
    }

    return { name, route };
  }

  private parseRoutePath(pathPrefix: string): string {
    if (this.matchSymbol("@")) {
      if (!pathPrefix) {
        this.error('Path marker "@" can only be used inside a path block.');
      }
      return pathPrefix;
    }

    const routePath = this.parsePath();
    return this.joinPathPrefix(pathPrefix, routePath);
  }

  private joinPathPrefix(basePathPrefix: string, routePath: string): string {
    if (!basePathPrefix) {
      return routePath;
    }

    const normalizedBasePathPrefix = this.normalizePathPrefix(basePathPrefix);
    if (routePath === "/") {
      return normalizedBasePathPrefix;
    }
    if (normalizedBasePathPrefix === "/") {
      return routePath;
    }

    return `${normalizedBasePathPrefix}${routePath}`;
  }

  private normalizePathPrefix(pathPrefix: string): string {
    if (pathPrefix === "/") {
      return pathPrefix;
    }
    return pathPrefix.replace(/\/+$/g, "");
  }

  private parseThrows(): ProtoThrow[] {
    const entries: ProtoThrow[] = [];
    if (this.checkSymbol(";")) {
      this.error("Throws declaration requires status and type.");
    }
    while (true) {
      const statusToken = this.peek();
      if (statusToken.type !== "number") {
        this.error("Expected throws status code.");
      }
      this.advance();
      const status = Number(statusToken.value);
      if (
        Number.isNaN(status) ||
        !Number.isInteger(status) ||
        status < 400 ||
        status > 599
      ) {
        this.addSemanticError(
          `Unexpected throws status code "${statusToken.value}". Expected an HTTP error status code between 400 and 599.`,
          statusToken,
        );
      }
      const type = this.parseType();
      entries.push({ status, type });
      if (!this.matchSymbol(",")) {
        break;
      }
    }
    return entries;
  }

  private parsePath(): string {
    const token = this.peek();
    if (
      token.type === "path" ||
      token.type === "string" ||
      token.type === "identifier"
    ) {
      this.advance();
      return this.assertValidHttpPath(token);
    }
    this.error("Expected a path literal or string.");
  }

  private isPathLikeToken(token: Token): boolean {
    if (token.type === "path") {
      return true;
    }
    if (token.type === "string" || token.type === "identifier") {
      return token.value.startsWith("/");
    }
    return false;
  }

  private matchDocComment(): string | undefined {
    const token = this.peek();
    if (token.type !== "doc") {
      return undefined;
    }
    this.advance();
    return token.value;
  }

  private mergeDescriptions(
    existing: string | undefined,
    incoming: string,
  ): string {
    if (!existing || existing.length === 0) {
      return incoming;
    }
    if (incoming.length === 0) {
      return existing;
    }
    return `${existing}\n\n${incoming}`;
  }

  private parseObjectType(): ProtoObject {
    this.expectSymbol("{", "object type start");
    const record: ProtoObject = {};
    const optionalKeys: string[] = [];
    const fieldMetadata: ProtoFieldMetadata = {};
    const fieldDescriptions: ProtoFieldDescriptions = {};
    let pendingFieldDescription: string | undefined;

    while (!this.checkSymbol("}")) {
      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }

      const propertyDescription = this.matchDocComment();
      if (propertyDescription !== undefined) {
        pendingFieldDescription = this.mergeDescriptions(
          pendingFieldDescription,
          propertyDescription,
        );
        continue;
      }

      const nameToken = this.expectIdentifierToken("property name");
      const name = this.assertStrictIdentifier(nameToken, "property name");
      let isOptional = false;
      if (this.matchSymbol("?")) {
        isOptional = true;
      }
      if (this.matchSymbol(":")) {
        // allow name: type syntax
      }
      const value = this.parseType();
      if (this.matchSymbol("?")) {
        isOptional = true;
      }
      let constraints: ProtoFieldConstraints | undefined;
      if (this.matchSymbol("{")) {
        constraints = this.parseConstraintBlock();
      }
      if (this.matchSymbol("?")) {
        isOptional = true;
      }

      if (isOptional) {
        optionalKeys.push(name);
      }
      record[name] = value;
      if (pendingFieldDescription !== undefined) {
        fieldDescriptions[name] = pendingFieldDescription;
        pendingFieldDescription = undefined;
      }
      if (constraints && Object.keys(constraints).length > 0) {
        fieldMetadata[name] = constraints;
      }

      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }
    }

    if (pendingFieldDescription !== undefined) {
      this.error("Doc comment must be followed by a property declaration.");
    }
    this.expectSymbol("}", "object type end");

    if (optionalKeys.length > 0) {
      record.$optional = optionalKeys;
    }
    if (Object.keys(fieldMetadata).length > 0) {
      record.$metadata = fieldMetadata;
    }
    if (Object.keys(fieldDescriptions).length > 0) {
      record.$descriptions = fieldDescriptions;
    }

    return record;
  }

  private parseType(): ProtoValue {
    return this.parseUnionType();
  }

  private parseUnionType(): ProtoValue {
    const types: ProtoValue[] = [this.parseIntersectionType()];
    while (this.matchSymbol("|")) {
      types.push(this.parseIntersectionType());
    }
    return this.buildOr(types);
  }

  private parseIntersectionType(): ProtoValue {
    const types: ProtoValue[] = [this.parsePostfixType()];
    while (this.matchSymbol("&")) {
      types.push(this.parsePostfixType());
    }
    return this.buildAnd(types);
  }

  private parsePostfixType(): ProtoValue {
    let value = this.parsePrimaryType();
    while (this.matchSymbol("[")) {
      this.expectSymbol("]", "array type closing bracket");
      value = { $type: "array", arrayOf: value };
    }
    return value;
  }

  private parsePrimaryType(): ProtoValue {
    if (this.matchSymbol("(")) {
      const value = this.parseType();
      this.expectSymbol(")", "type group closing");
      return value;
    }

    if (this.matchSymbol("{")) {
      return this.finishObjectType();
    }

    if (this.matchSymbol("[")) {
      return this.finishArrayLiteral();
    }

    const token = this.peek();
    if (token.type === "string") {
      this.advance();
      return { $type: "literal", scalar: "string", value: token.value };
    }
    if (token.type === "number") {
      this.advance();
      const value = Number(token.value);
      return { $type: "literal", scalar: "number", value };
    }

    if (token.type === "identifier") {
      this.advance();
      const name = token.value;
      if (name === "true" || name === "false") {
        return {
          $type: "literal",
          scalar: "boolean",
          value: name === "true",
        };
      }
      if (scalarTypes.has(name as ProtoScalarType)) {
        return name as ProtoScalarType;
      }

      if (name === "omit" || name === "pick") {
        return this.finishOmitPickType(name);
      }

      if (name === "exclude") {
        return this.finishExcludeType();
      }

      if (name === "record") {
        return this.finishRecordType();
      }

      this.referencedTypes.push({ name, token });
      return { $type: "ref", ref: name };
    }

    this.error("Expected a type.");
  }

  private finishOmitPickType(kind: "omit" | "pick"): ProtoValue {
    this.expectSymbol("(", `${kind} type start`);
    const of = this.parseType();
    this.expectSymbol(",", `${kind} type keys separator`);
    const keys = this.parseKeyUnion();
    this.expectSymbol(")", `${kind} type end`);
    return {
      $type: kind,
      of,
      keys,
    };
  }

  private finishExcludeType(): ProtoValue {
    this.expectSymbol("(", "exclude type start");
    const from = this.parseType();
    this.expectSymbol(",", "exclude type separator");
    const of = this.parseType();
    this.expectSymbol(")", "exclude type end");
    return {
      $type: "exclude",
      from,
      of,
    };
  }

  private finishRecordType(): ProtoValue {
    this.expectSymbol("(", "record type start");
    const value = this.parseType();
    this.expectSymbol(")", "record type end");
    return {
      $type: "record",
      value,
    };
  }

  private parseKeyUnion(): string[] {
    const keys: string[] = [];
    const pushKey = () => {
      const token = this.peek();
      if (token.type === "identifier") {
        this.advance();
        keys.push(token.value);
        return;
      }
      if (token.type === "string") {
        this.advance();
        keys.push(token.value);
        return;
      }
      this.error("Expected a key name.");
    };

    if (this.matchSymbol("(")) {
      pushKey();
      while (this.matchSymbol("|")) {
        pushKey();
      }
      this.expectSymbol(")", "key group closing");
      return keys;
    }

    pushKey();
    while (this.matchSymbol("|")) {
      pushKey();
    }
    return keys;
  }

  private finishObjectType(): ProtoValue {
    const record: ProtoObject = {};
    const optionalKeys: string[] = [];
    const fieldMetadata: ProtoFieldMetadata = {};
    const fieldDescriptions: ProtoFieldDescriptions = {};
    let pendingFieldDescription: string | undefined;

    while (!this.checkSymbol("}")) {
      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }
      const propertyDescription = this.matchDocComment();
      if (propertyDescription !== undefined) {
        pendingFieldDescription = this.mergeDescriptions(
          pendingFieldDescription,
          propertyDescription,
        );
        continue;
      }
      const nameToken = this.expectIdentifierToken("property name");
      const name = this.assertStrictIdentifier(nameToken, "property name");
      let isOptional = false;
      if (this.matchSymbol("?")) {
        isOptional = true;
      }
      if (this.matchSymbol(":")) {
        // allow name: type syntax
      }
      const value = this.parseType();
      if (this.matchSymbol("?")) {
        isOptional = true;
      }
      let constraints: ProtoFieldConstraints | undefined;
      if (this.matchSymbol("{")) {
        constraints = this.parseConstraintBlock();
      }
      if (this.matchSymbol("?")) {
        isOptional = true;
      }

      if (isOptional) {
        optionalKeys.push(name);
      }
      record[name] = value;
      if (pendingFieldDescription !== undefined) {
        fieldDescriptions[name] = pendingFieldDescription;
        pendingFieldDescription = undefined;
      }
      if (constraints && Object.keys(constraints).length > 0) {
        fieldMetadata[name] = constraints;
      }
      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }
    }

    if (pendingFieldDescription !== undefined) {
      this.error("Doc comment must be followed by a property declaration.");
    }
    this.expectSymbol("}", "object type end");
    if (optionalKeys.length > 0) {
      record.$optional = optionalKeys;
    }
    if (Object.keys(fieldMetadata).length > 0) {
      record.$metadata = fieldMetadata;
    }
    if (Object.keys(fieldDescriptions).length > 0) {
      record.$descriptions = fieldDescriptions;
    }
    return record;
  }

  private finishArrayLiteral(): ProtoValue {
    const values: ProtoValue[] = [];
    while (!this.checkSymbol("]")) {
      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }
      values.push(this.parseType());
      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }
    }
    this.expectSymbol("]", "array literal end");
    return values;
  }

  private parseConstraintBlock(): ProtoFieldConstraints {
    const constraints: ProtoFieldConstraints = {};

    while (!this.checkSymbol("}")) {
      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }

      const keyToken = this.peek();
      if (keyToken.type !== "identifier" && keyToken.type !== "string") {
        this.error("Expected a constraint key.");
      }
      this.advance();
      const key = keyToken.value;

      if (this.matchSymbol(":")) {
        // allow key: value syntax
      }

      const next = this.peek();
      const hasValue = !(
        next.type === "symbol" &&
        (next.value === "," || next.value === ";" || next.value === "}")
      );
      const value = hasValue ? this.parseConstraintValue() : true;
      constraints[key] = value;

      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }
    }

    this.expectSymbol("}", "constraint block end");
    return constraints;
  }

  private parseConstraintValue(): ProtoConstraintValue {
    const token = this.peek();
    if (token.type === "number") {
      this.advance();
      const value = Number(token.value);
      if (Number.isNaN(value)) {
        this.error("Invalid numeric constraint value.");
      }
      return value;
    }
    if (token.type === "string") {
      this.advance();
      return token.value;
    }
    if (token.type === "identifier") {
      this.advance();
      if (token.value === "true") {
        return true;
      }
      if (token.value === "false") {
        return false;
      }
      return token.value;
    }
    this.error("Expected a constraint value.");
  }

  private buildOr(types: ProtoValue[]): ProtoValue {
    const flattened: ProtoValue[] = [];
    for (const value of types) {
      if (this.isOrValue(value)) {
        flattened.push(...value.or);
      } else {
        flattened.push(value);
      }
    }
    if (flattened.length === 1) {
      return flattened[0]!;
    }
    return {
      $type: "or",
      or: flattened,
    };
  }

  private buildAnd(types: ProtoValue[]): ProtoValue {
    const flattened: ProtoValue[] = [];
    for (const value of types) {
      if (this.isAndValue(value)) {
        flattened.push(...value.and);
      } else {
        flattened.push(value);
      }
    }
    if (flattened.length === 1) {
      return flattened[0]!;
    }
    return {
      $type: "and",
      and: flattened,
    };
  }

  private validateReferencedTypes(types: Record<string, ProtoValue>): void {
    for (const reference of this.referencedTypes) {
      if (types[reference.name]) {
        continue;
      }
      this.addSemanticError(
        `Undefined interface "${reference.name}".`,
        reference.token,
      );
    }
  }

  private addSemanticError(
    message: string,
    startToken: Token,
    endToken: Token = startToken,
  ): void {
    this.semanticErrors.push(
      new ProtoParseError(message, startToken, this.sourceName, endToken),
    );
  }

  private throwIfSemanticErrors(): void {
    if (this.semanticErrors.length === 0) {
      return;
    }
    if (this.semanticErrors.length === 1) {
      throw this.semanticErrors[0]!;
    }
    throw new ProtoMultiParseError(this.semanticErrors);
  }

  private isOrValue(value: ProtoValue): value is { $type: "or"; or: ProtoValue[] } {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return false;
    }
    return (value as { $type?: unknown }).$type === "or";
  }

  private isAndValue(value: ProtoValue): value is { $type: "and"; and: ProtoValue[] } {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return false;
    }
    return (value as { $type?: unknown }).$type === "and";
  }

  private checkSymbol(value: string): boolean {
    const token = this.peek();
    return token.type === "symbol" && token.value === value;
  }

  private matchSymbol(value: string): boolean {
    if (this.checkSymbol(value)) {
      this.advance();
      return true;
    }
    return false;
  }

  private expectSymbol(value: string, context?: string): void {
    if (!this.matchSymbol(value)) {
      const message = context
        ? `Expected "${value}" for ${context}.`
        : `Expected "${value}".`;
      this.error(message);
    }
  }

  private matchKeyword(value: string): boolean {
    const token = this.peek();
    if (token.type === "identifier" && token.value === value) {
      this.advance();
      return true;
    }
    return false;
  }

  private expectIdentifier(context: string): string {
    return this.expectIdentifierToken(context).value;
  }

  private expectIdentifierToken(context: string): Token {
    const token = this.peek();
    if (token.type === "identifier") {
      this.advance();
      return token;
    }
    this.error(`Expected ${context}.`);
  }

  private assertStrictIdentifier(token: Token, context: string): string {
    const value = token.value;
    if (!strictIdentifierPattern.test(value)) {
      throw new ProtoParseError(
        `Invalid ${context} "${value}". Only letters, numbers, and underscore are allowed.`,
        token,
        this.sourceName,
      );
    }
    return value;
  }

  private assertValidHttpPath(token: Token): string {
    const value = token.value;
    if (!value.startsWith("/")) {
      throw new ProtoParseError(
        `Invalid path "${value}". Path must start with "/".`,
        token,
        this.sourceName,
      );
    }

    const segments = value.split("/");
    for (let i = 1; i < segments.length; i += 1) {
      const segment = segments[i]!;
      if (segment.startsWith(":")) {
        const parameterName = segment.slice(1);
        if (!strictIdentifierPattern.test(parameterName)) {
          throw new ProtoParseError(
            `Invalid path "${value}". Path parameter "${parameterName}" must use only letters, numbers, and underscore.`,
            token,
            this.sourceName,
          );
        }
        continue;
      }
      if (!httpPathSegmentPattern.test(segment)) {
        throw new ProtoParseError(
          `Invalid path "${value}". Contains unsupported characters for HTTP path.`,
          token,
          this.sourceName,
        );
      }
    }

    return value;
  }

  private peek(): Token {
    return this.tokens[this.index] ?? this.tokens[this.tokens.length - 1]!;
  }

  private advance(): Token {
    const token = this.tokens[this.index] ?? this.tokens[this.tokens.length - 1]!;
    if (!this.isAtEnd()) {
      this.index += 1;
    }
    return token;
  }

  private previous(): Token {
    const prev = this.tokens[Math.max(0, this.index - 1)];
    return prev ?? this.tokens[this.tokens.length - 1]!;
  }

  private isAtEnd(): boolean {
    return this.peek().type === "eof";
  }

  private error(message: string): never {
    throw new ProtoParseError(message, this.peek(), this.sourceName);
  }
}

export function parseProtoSource(source: string, sourceName?: string): IProto {
  const parser = new Parser(source, sourceName);
  return parser.parse();
}
