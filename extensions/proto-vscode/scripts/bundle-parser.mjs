import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const extensionRoot = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(extensionRoot, "..", "..");

const sourceDir = path.join(repoRoot, "dist", "proto");
const targetDir = path.join(extensionRoot, "server", "dist", "proto");

const parserSource = path.join(sourceDir, "parser.js");
const lexerSource = path.join(sourceDir, "lexer.js");
const parserTarget = path.join(targetDir, "parser.js");
const lexerTarget = path.join(targetDir, "lexer.js");

if (!existsSync(parserSource) || !existsSync(lexerSource)) {
  throw new Error(
    `[proto-vscode] Missing parser artifacts. Build the repo root first: ${parserSource} and ${lexerSource}`,
  );
}

mkdirSync(targetDir, { recursive: true });
copyFileSync(parserSource, parserTarget);
copyFileSync(lexerSource, lexerTarget);

console.log(`[proto-vscode] Bundled parser: ${parserTarget}`);
console.log(`[proto-vscode] Bundled lexer: ${lexerTarget}`);
