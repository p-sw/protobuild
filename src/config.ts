import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ajv, getValidator } from "./schema-validator.js";

export interface IConfig {
  input: string[];
  clientOutput: string;
}

const configSchemaPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../protobuild.schema.json"
);

export function loadConfig(
  configPath: string = path.join(process.cwd(), ".protobuild.json")
): IConfig {

  if (!existsSync(configPath)) {
    throw new Error(`[protobuild] Config file not found: ${configPath}`);
  }

  const raw = readFileSync(configPath, "utf8");
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`[protobuild] Invalid JSON in ${configPath}: ${message}`);
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`[protobuild] Config must be an object: ${configPath}`);
  }

  const record = parsed as Record<string, unknown>;
  const normalized: Record<string, unknown> = {
    ...record,
    input: record.input ?? ["src/**/*.proto.json"],
  };

  const validate = getValidator(configSchemaPath);

  if (!validate(normalized)) {
    const message = ajv.errorsText(validate.errors, { dataVar: "config" });
    throw new Error(`[protobuild] Invalid config in ${configPath}: ${message}`);
  }

  const config: IConfig = {
    input: normalized.input as string[],
    clientOutput: normalized.clientOutput as string,
  };

  return config;
}
