import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ajv, getValidator } from "./schema-validator.js";

export interface IConfigPlugin {
  name: string;
  options?: Record<string, unknown>;
}

export interface IConfig {
  input: string[];
  clientOutput: string;
  globalPrefix?: string;
  plugins: IConfigPlugin[];
  configPath: string;
  configDir: string;
}

const configSchemaPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../protobuild.schema.json"
);

export function loadConfig(
  configPath: string = path.join(process.cwd(), ".protobuild.json")
): IConfig {
  const resolvedConfigPath = path.resolve(configPath);
  const configDir = path.dirname(resolvedConfigPath);

  if (!existsSync(resolvedConfigPath)) {
    throw new Error(`[protobuild] Config file not found: ${resolvedConfigPath}`);
  }

  const raw = readFileSync(resolvedConfigPath, "utf8");
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`[protobuild] Invalid JSON in ${resolvedConfigPath}: ${message}`);
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`[protobuild] Config must be an object: ${resolvedConfigPath}`);
  }

  const record = parsed as Record<string, unknown>;
  const normalized: Record<string, unknown> = {
    ...record,
    input: record.input ?? ["src/**/*.pr"],
    plugins: record.plugins ?? [],
  };

  const validate = getValidator(configSchemaPath);

  if (!validate(normalized)) {
    const message = ajv.errorsText(validate.errors, { dataVar: "config" });
    throw new Error(`[protobuild] Invalid config in ${resolvedConfigPath}: ${message}`);
  }

  const rawPlugins = normalized.plugins as Array<string | Record<string, unknown>>;
  const plugins: IConfigPlugin[] = rawPlugins.map((entry) => {
    if (typeof entry === "string") {
      return { name: entry };
    }

    const name =
      typeof entry.name === "string" ? entry.name : "";
    const options =
      entry.options && typeof entry.options === "object" && !Array.isArray(entry.options)
        ? (entry.options as Record<string, unknown>)
        : undefined;

    return { name, options };
  });

  const config: IConfig = {
    input: normalized.input as string[],
    clientOutput: normalized.clientOutput as string,
    globalPrefix: normalized.globalPrefix as string | undefined,
    plugins,
    configPath: resolvedConfigPath,
    configDir,
  };

  return config;
}
