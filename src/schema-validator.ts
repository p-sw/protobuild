import Ajv, { type AnySchema, type ValidateFunction } from "ajv";
import { readFileSync } from "node:fs";
import path from "node:path";

export const ajv = new Ajv({ allErrors: true, strict: false });

const validators = new Map<string, ValidateFunction>();

export function getValidator(schemaPath: string): ValidateFunction {
  const resolvedPath = path.resolve(schemaPath);
  const cached = validators.get(resolvedPath);

  if (cached) {
    return cached;
  }

  const raw = readFileSync(resolvedPath, "utf8");
  let schema: AnySchema;

  try {
    schema = JSON.parse(raw) as AnySchema;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `[protobuild] Invalid JSON schema at ${resolvedPath}: ${message}`
    );
  }

  const validate = ajv.compile(schema);
  validators.set(resolvedPath, validate);
  return validate;
}
