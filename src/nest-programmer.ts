import { writeFileSync } from "node:fs";
import path from "node:path";
import type { IProto, IProtoRoute } from "./protoloader.js";

export type ProtoInterfaceOptions = {
  interfaceName?: string;
};

function toPascalCase(input: string): string {
  const parts = input
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .split(" ")
    .filter(Boolean);

  if (parts.length === 0) {
    return "Proto";
  }

  return parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function toSafeIdentifier(name: string, index: number): string {
  const normalized = name
    .replace(/[^a-zA-Z0-9_]/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((part, partIndex) => {
      const lower = part.toLowerCase();
      return partIndex === 0
        ? lower
        : lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join("");

  if (normalized && !/^[0-9]/.test(normalized)) {
    return normalized;
  }

  return `route${index}`;
}

function getProtoBaseName(protoJsonPath: string): string {
  const base = path.basename(protoJsonPath);
  if (base.endsWith(".proto.json")) {
    return base.slice(0, -".proto.json".length);
  }
  if (base.endsWith(".json")) {
    return base.slice(0, -".json".length);
  }
  return base;
}

export function getProtoTsPath(protoJsonPath: string): string {
  const directory = path.dirname(protoJsonPath);
  const baseName = getProtoBaseName(protoJsonPath);
  return path.join(directory, `${baseName}.proto.ts`);
}

export function getProtoInterfaceName(protoJsonPath: string): string {
  const baseName = getProtoBaseName(protoJsonPath);
  return `${toPascalCase(baseName)}Proto`;
}

function getMethodArgs(route: IProtoRoute): string[] {
  const args: string[] = [];

  if (route.param) {
    args.push("params: Record<string, unknown>");
  }

  if (route.query) {
    args.push("query: Record<string, unknown>");
  }

  if (route.body) {
    args.push("body: Record<string, unknown>");
  }

  return args;
}

export function generateProtoInterface(
  proto: IProto,
  interfaceName: string
): string {
  const routes = Object.entries(proto);
  const lines: string[] = [];

  lines.push(`export interface ${interfaceName} {`);

  routes.forEach(([, route], index) => {
    const methodName = toSafeIdentifier(route.name, index + 1);
    const args = getMethodArgs(route).join(", ");
    const signature = `  ${methodName}(${args}): Promise<unknown>;`;

    lines.push(`  /** ${route.method.toUpperCase()} ${route.path} */`);
    lines.push(signature);
  });

  lines.push("}");

  return lines.join("\n");
}

export function writeProtoInterface(
  proto: IProto,
  protoJsonPath: string,
  options: ProtoInterfaceOptions = {}
): string {
  const interfaceName =
    options.interfaceName ?? getProtoInterfaceName(protoJsonPath);
  const content = generateProtoInterface(proto, interfaceName);
  const outputPath = getProtoTsPath(protoJsonPath);
  writeFileSync(outputPath, content, "utf8");
  return outputPath;
}
