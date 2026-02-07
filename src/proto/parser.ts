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

export type ProtoZodConstraints = Record<string, ProtoFieldConstraints>;

export interface ProtoObject {
  $optional?: string[];
  $zod?: ProtoZodConstraints;
  [key: string]:
    | ProtoValue
    | string[]
    | ProtoZodConstraints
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

export class ProtoParseError extends Error {
  constructor(message: string, token: Token, sourceName?: string) {
    const location = `${token.line}:${token.column}`;
    const prefix = sourceName ? `${sourceName}:${location}` : location;
    super(`[protobuild] Proto parse error at ${prefix}: ${message}`);
    this.name = "ProtoParseError";
  }
}

class Parser {
  private tokens: Token[];
  private index = 0;
  private sourceName?: string;

  constructor(source: string, sourceName?: string) {
    this.tokens = lexProto(source);
    this.sourceName = sourceName;
  }

  parse(): IProto {
    const routes: Record<string, IProtoRoute> = {};
    const types: Record<string, ProtoValue> = {};
    let controller: string | undefined;

    while (!this.isAtEnd()) {
      if (this.matchSymbol(";")) {
        continue;
      }

      if (this.matchKeyword("controller")) {
        if (controller) {
          this.error("Duplicate controller declaration.");
        }
        controller = this.parseController();
        continue;
      }

      if (this.matchKeyword("interface")) {
        const { name, value } = this.parseInterface();
        if (types[name]) {
          this.error(`Duplicate interface name "${name}".`);
        }
        types[name] = value;
        continue;
      }

      if (this.matchKeyword("route")) {
        const { name, route } = this.parseRoute();
        if (routes[name]) {
          this.error(`Duplicate route name "${name}".`);
        }
        routes[name] = route;
        continue;
      }

      this.error("Unexpected token.");
    }

    const proto: IProto = { routes };
    if (Object.keys(types).length > 0) {
      proto.types = types;
    }
    if (controller) {
      proto.controller = controller;
    }
    return proto;
  }

  private parseController(): string {
    const name = this.expectIdentifier("controller name");
    this.matchSymbol(";");
    return name;
  }

  private parseInterface(): { name: string; value: ProtoValue } {
    const name = this.expectIdentifier("interface name");
    const value = this.parseObjectType();
    this.matchSymbol(";");
    return { name, value };
  }

  private parseRoute(): { name: string; route: IProtoRoute } {
    const name = this.expectIdentifier("route name");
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
    const throwEntries: ProtoThrow[] = [];

    this.expectSymbol("{", "route block start");

    while (!this.checkSymbol("}")) {
      if (this.matchSymbol(";") || this.matchSymbol(",")) {
        continue;
      }

      if (this.matchKeyword("path")) {
        if (route.path) {
          this.error("Duplicate path declaration.");
        }
        route.path = this.parsePath();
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
        route.body = this.parseObjectType();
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
    if (route.body && !bodyMethods.has(route.method)) {
      this.error(
        `Route "${name}" has a body but method "${route.method}" does not allow one.`,
      );
    }
    if (throwEntries.length > 0) {
      route.throws = throwEntries;
    }

    return { name, route };
  }

  private parseThrows(): ProtoThrow[] {
    const entries: ProtoThrow[] = [];
    if (this.checkSymbol(";")) {
      this.error("Throws declaration requires status and type.");
    }
    while (true) {
      const status = this.expectNumber("throws status code");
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
    if (token.type === "path" || token.type === "string") {
      this.advance();
      return token.value;
    }
    this.error("Expected a path literal or string.");
  }

  private parseObjectType(): ProtoObject {
    this.expectSymbol("{", "object type start");
    const record: ProtoObject = {};
    const optionalKeys: string[] = [];
    const zodConstraints: ProtoZodConstraints = {};

    while (!this.checkSymbol("}")) {
      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }

      const name = this.expectIdentifier("property name");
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
      if (constraints && Object.keys(constraints).length > 0) {
        zodConstraints[name] = constraints;
      }

      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }
    }

    this.expectSymbol("}", "object type end");

    if (optionalKeys.length > 0) {
      record.$optional = optionalKeys;
    }
    if (Object.keys(zodConstraints).length > 0) {
      record.$zod = zodConstraints;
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
    const zodConstraints: ProtoZodConstraints = {};

    while (!this.checkSymbol("}")) {
      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }
      const name = this.expectIdentifier("property name");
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
      if (constraints && Object.keys(constraints).length > 0) {
        zodConstraints[name] = constraints;
      }
      if (this.matchSymbol(",") || this.matchSymbol(";")) {
        continue;
      }
    }

    this.expectSymbol("}", "object type end");
    if (optionalKeys.length > 0) {
      record.$optional = optionalKeys;
    }
    if (Object.keys(zodConstraints).length > 0) {
      record.$zod = zodConstraints;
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
    const token = this.peek();
    if (token.type === "identifier") {
      this.advance();
      return token.value;
    }
    this.error(`Expected ${context}.`);
  }

  private expectNumber(context: string): number {
    const token = this.peek();
    if (token.type === "number") {
      this.advance();
      const value = Number(token.value);
      if (Number.isNaN(value)) {
        this.error(`Invalid ${context}.`);
      }
      return value;
    }
    this.error(`Expected ${context}.`);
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
