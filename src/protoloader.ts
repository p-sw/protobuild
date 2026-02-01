import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { IConfig } from "./config.js";
import { ajv, getValidator } from "./schema-validator.js";

const schemaPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../schema.json"
);

export type ProtoScalarType =
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "undefined";

export type ProtoValue =
  | ProtoScalarType
  | ProtoObject
  | ProtoArray
  | ProtoArrayOf
  | ProtoRef
  | ProtoOr
  | ProtoOmit
  | ProtoPick
  | ProtoExclude
  | ProtoRecord
  | ProtoLiteral;

export interface ProtoObject {
  $optional?: string[];
  [key: string]: ProtoValue | string[] | undefined;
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
}

export interface IProto {
  routes: Record<string, IProtoRoute>;
  types?: Record<string, ProtoValue>;
}

export async function listProto(
  config: IConfig,
  cwd: string = process.cwd()
): Promise<string[]> {
  const matches = new Set<string>();

  for (const pattern of config.input) {
    const glob = new Bun.Glob(pattern);
    for await (const match of glob.scan({ cwd, onlyFiles: true })) {
      matches.add(path.normalize(match));
    }
  }

  return Array.from(matches).sort();
}

export function readProto(protoPath: string): IProto {
  const absolutePath = path.isAbsolute(protoPath)
    ? protoPath
    : path.resolve(process.cwd(), protoPath);

  const raw = readFileSync(absolutePath, "utf8");
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`[protobuild] Invalid JSON in ${absolutePath}: ${message}`);
  }

  const validate = getValidator(schemaPath);

  if (!validate(parsed)) {
    const message = ajv.errorsText(validate.errors, { dataVar: "proto" });
    throw new Error(
      `[protobuild] Invalid proto schema in ${absolutePath}: ${message}`
    );
  }

  return parsed as IProto;
}
