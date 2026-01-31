import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { isStringArray } from "./util.js";

export type ProtobuildConfig = {
  input: string[];
  clientOutput: string;
};

export function loadConfig(
  configPath: string = path.join(process.cwd(), ".protobuild.json")
): ProtobuildConfig {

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
  const { input: rawInput, clientOutput } = record;
  const input =
    rawInput === undefined ? ["src/**/*.proto.json"] : rawInput;

  if (!isStringArray(input)) {
    throw new Error(
      `[protobuild] "input" must be an array of glob strings in ${configPath}`
    );
  }

  if (typeof clientOutput !== "string" || clientOutput.trim().length === 0) {
    throw new Error(
      `[protobuild] "clientOutput" must be a non-empty string in ${configPath}`
    );
  }

  return {
    input,
    clientOutput,
  };
}
