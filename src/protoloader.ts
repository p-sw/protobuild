import { readFileSync } from "node:fs";
import path from "node:path";
import type { IConfig } from "./config.js";
import { parseProtoSource, ProtoParseError } from "./proto/parser.js";
import type { IProto } from "./proto/parser.js";

export type {
  IProto,
  IProtoRoute,
  ProtoConstraintValue,
  ProtoFieldDescriptions,
  ProtoFieldMetadata,
  ProtoFieldConstraints,
  ProtoAnd,
  ProtoArray,
  ProtoArrayOf,
  ProtoExclude,
  ProtoLiteral,
  ProtoMethod,
  ProtoObject,
  ProtoOmit,
  ProtoOr,
  ProtoPick,
  ProtoRecord,
  ProtoRef,
  ProtoScalarType,
  ProtoThrow,
  ProtoValue,
} from "./proto/parser.js";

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

  if (!absolutePath.endsWith(".pr")) {
    throw new Error(
      `[protobuild] Unsupported proto file extension in ${absolutePath}. Only .pr files are supported.`,
    );
  }

  const raw = readFileSync(absolutePath, "utf8");
  try {
    return parseProtoSource(raw, absolutePath);
  } catch (error) {
    if (error instanceof ProtoParseError) {
      throw error;
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `[protobuild] Failed to parse proto file ${absolutePath}: ${message}`,
    );
  }
}
