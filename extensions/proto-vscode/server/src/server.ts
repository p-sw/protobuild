import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  CompletionItem,
  CompletionItemKind,
  createConnection,
  Diagnostic,
  DiagnosticSeverity,
  type InitializeParams,
  ProposedFeatures,
  TextDocumentSyncKind,
  TextDocuments,
  TextEdit,
  type Hover,
  type Position,
} from "vscode-languageserver/node";
import { TextDocument } from "vscode-languageserver-textdocument";

interface ParserModule {
  parseProtoSource: (source: string, sourceName?: string) => unknown;
}

type HelperName = "omit" | "pick" | "exclude";

interface LanguageServerMetadataKeyword {
  label: string;
  detail?: string;
  documentation?: string;
}

interface PluginLanguageServerContribution {
  metadataKeywords?: LanguageServerMetadataKeyword[];
}

interface ProtobuildPlugin {
  name: string;
  languageServer?: PluginLanguageServerContribution;
}

interface ConfigPlugin {
  name: string;
  options?: Record<string, unknown>;
}

const connection = createConnection(ProposedFeatures.all);
const documents = new TextDocuments(TextDocument);

const keywordCompletions: CompletionItem[] = [
  "controller",
  "interface",
  "route",
  "description",
  "path",
  "param",
  "query",
  "body",
  "returns",
  "return",
  "throws",
  "string",
  "number",
  "boolean",
  "null",
  "undefined",
  "object",
  "record",
  "omit",
  "pick",
  "exclude",
  "get",
  "post",
  "put",
  "delete",
  "patch",
  "head",
  "options",
].map((label) => ({
  label,
  kind: CompletionItemKind.Keyword,
}));

const typeKeywordLabels = new Set([
  "string",
  "number",
  "boolean",
  "null",
  "undefined",
  "object",
  "record",
  "omit",
  "pick",
  "exclude",
]);

const nonTypeDeclarationKeywords = new Set([
  "controller",
  "interface",
  "route",
  "path",
  "param",
  "query",
  "body",
  "return",
  "returns",
  "throws",
  "get",
  "post",
  "put",
  "delete",
  "patch",
  "head",
  "options",
]);

const routeFieldLabels = new Set([
  "path",
  "description",
  "param",
  "query",
  "body",
  "throws",
  "returns",
]);

const hoverDocs: Record<string, string> = {
  controller: "Declare default controller name: `controller AppController;`",
  interface: "Declare reusable type block: `interface User { ... }`",
  route: "Declare API route: `route GetUser@get { ... }`",
  description: "Attach JSDoc text: `description \"...\";`",
  path: "Set route path: `path /users/:id;`",
  param: "Define route params object type.",
  query: "Define querystring object type.",
  body: "Define request body object type.",
  returns: "Define response type.",
  throws: "Define error status+type pairs.",
  omit: "Type helper: `omit(Type, key | key2)`",
  pick: "Type helper: `pick(Type, key | key2)`",
  exclude: "Type helper: `exclude(A, B)`",
  record: "Type helper: `record(ValueType)`",
};

let parserModulePromise: Promise<ParserModule | null> | undefined;
let parserWarningShown = false;
let workspaceRoot: string | null = null;
let pluginMetadataKeywordCompletions: CompletionItem[] = [];
let pluginConfigMtimeMs = -1;
const pluginWarningsShown = new Set<string>();

connection.onInitialize((params: InitializeParams) => {
  const rootFromUri = params.rootUri
    ? decodeFileUri(params.rootUri)
    : null;
  const rootFromWorkspace = params.workspaceFolders?.[0]?.uri
    ? decodeFileUri(params.workspaceFolders[0].uri)
    : null;
  workspaceRoot = rootFromUri ?? rootFromWorkspace ?? params.rootPath ?? null;
  void refreshPluginMetadataKeywords(true);

  return {
    capabilities: {
      textDocumentSync: TextDocumentSyncKind.Incremental,
      completionProvider: {
        resolveProvider: false,
        triggerCharacters: ["@", " ", ":", "{", ",", "|"],
      },
      hoverProvider: true,
      documentFormattingProvider: true,
    },
  };
});

connection.onCompletion(async (params) => {
  await refreshPluginMetadataKeywords();
  const document = documents.get(params.textDocument.uri);
  const interfaceCompletions = document
    ? collectInterfaceCompletions(document.getText())
    : [];
  const byLabel = new Map<string, CompletionItem>();
  for (const item of keywordCompletions) {
    byLabel.set(item.label, item);
  }
  for (const item of interfaceCompletions) {
    if (!byLabel.has(item.label)) {
      byLabel.set(item.label, item);
    }
  }

  const completions = Array.from(byLabel.values());
  if (!document) {
    return completions;
  }

  const helperKeyCompletions = getTypeHelperKeyCompletions(document, params.position);
  if (helperKeyCompletions.length > 0) {
    return helperKeyCompletions;
  }

  if (isMetadataConstraintPosition(document, params.position)) {
    if (pluginMetadataKeywordCompletions.length > 0) {
      return pluginMetadataKeywordCompletions;
    }
  }

  if (isTypePosition(document, params.position)) {
    return prioritizeTypeCompletions(completions.filter(isTypeCompletion));
  }

  if (isRouteFieldPosition(document, params.position)) {
    return completions.filter(isRouteFieldCompletion);
  }

  return completions.filter((item) => !isTypeCompletion(item));
});

connection.onHover((params): Hover | null => {
  const document = documents.get(params.textDocument.uri);
  if (!document) {
    return null;
  }

  const word = getWordAtPosition(document, params.position);
  if (!word) {
    return null;
  }

  const docs = hoverDocs[word];
  if (!docs) {
    return null;
  }

  return {
    contents: {
      kind: "markdown",
      value: docs,
    },
  };
});

connection.onDocumentFormatting((params) => {
  const document = documents.get(params.textDocument.uri);
  if (!document) {
    return [];
  }

  const text = document.getText();
  const formatted = formatProtoDocument(text);
  if (formatted === text) {
    return [];
  }

  return [
    TextEdit.replace(
      {
        start: document.positionAt(0),
        end: document.positionAt(text.length),
      },
      formatted,
    ),
  ];
});

documents.onDidOpen((event) => {
  void validateTextDocument(event.document);
});

documents.onDidChangeContent((event) => {
  void validateTextDocument(event.document);
});

documents.onDidClose((event) => {
  connection.sendDiagnostics({ uri: event.document.uri, diagnostics: [] });
});

async function validateTextDocument(document: TextDocument): Promise<void> {
  const parser = await getParserModule();
  if (!parser) {
    connection.sendDiagnostics({ uri: document.uri, diagnostics: [] });
    return;
  }

  const diagnostics: Diagnostic[] = [];

  try {
    parser.parseProtoSource(document.getText(), toReadableSourceName(document.uri));
  } catch (error) {
    diagnostics.push(...toParseDiagnostics(error, document));
  }

  connection.sendDiagnostics({
    uri: document.uri,
    diagnostics,
  });
}

function toParseDiagnostics(error: unknown, document: TextDocument): Diagnostic[] {
  const nested = getNestedParseErrors(error);
  if (!nested) {
    return [toParseDiagnostic(error, document)];
  }
  return nested.map((entry) => toParseDiagnostic(entry, document));
}

function getNestedParseErrors(error: unknown): unknown[] | null {
  if (!error || typeof error !== "object") {
    return null;
  }
  const errors = (error as { errors?: unknown }).errors;
  if (!Array.isArray(errors) || errors.length === 0) {
    return null;
  }
  return errors;
}

function toParseDiagnostic(error: unknown, document: TextDocument): Diagnostic {
  const message = error instanceof Error ? error.message : String(error);

  const matches = Array.from(message.matchAll(/:(\d+):(\d+):/g));
  const location = matches.length > 0 ? matches[matches.length - 1] : null;
  const ranged = toParserErrorRange(error, document);
  const line = location ? Math.max(Number(location[1]) - 1, 0) : 0;
  const character = location ? Math.max(Number(location[2]) - 1, 0) : 0;
  const start = ranged?.start ?? { line, character };
  const end = ranged?.end
    ?? document.positionAt(
      Math.min(document.offsetAt(start) + 1, document.getText().length),
    );
  const diagnosticMessage = extractHumanReadableMessage(message, location?.index);

  return {
    severity: DiagnosticSeverity.Error,
    range: { start, end },
    message: diagnosticMessage,
    source: "proto-lsp",
  };
}

function toParserErrorRange(
  error: unknown,
  document: TextDocument,
): { start: Position; end: Position } | null {
  if (!error || typeof error !== "object") {
    return null;
  }

  const startIndex = (error as { startIndex?: unknown }).startIndex;
  const endIndex = (error as { endIndex?: unknown }).endIndex;
  if (
    typeof startIndex !== "number" ||
    !Number.isFinite(startIndex) ||
    typeof endIndex !== "number" ||
    !Number.isFinite(endIndex)
  ) {
    return null;
  }

  const textLength = document.getText().length;
  const clampedStart = Math.min(Math.max(Math.floor(startIndex), 0), textLength);
  const clampedEnd = Math.min(
    Math.max(Math.floor(endIndex), clampedStart + 1),
    textLength,
  );

  return {
    start: document.positionAt(clampedStart),
    end: document.positionAt(clampedEnd),
  };
}

function extractHumanReadableMessage(
  rawMessage: string,
  locationIndex: number | undefined,
): string {
  if (locationIndex === undefined) {
    return rawMessage;
  }
  const locationMatch = rawMessage.slice(locationIndex).match(/^:(\d+):(\d+):/);
  if (!locationMatch) {
    return rawMessage;
  }
  const reasonStart = locationIndex + locationMatch[0].length;
  const reason = rawMessage.slice(reasonStart).trim();
  return reason.length > 0 ? reason : rawMessage;
}

function toReadableSourceName(uri: string): string {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === "file:") {
      return decodeURIComponent(parsed.pathname);
    }
    return `${parsed.protocol}//${parsed.host}${decodeURIComponent(parsed.pathname)}`;
  } catch {
    return uri;
  }
}

function decodeFileUri(uri: string): string | null {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol !== "file:") {
      return null;
    }
    return decodeURIComponent(parsed.pathname);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isProtobuildPlugin(value: unknown): value is ProtobuildPlugin {
  return isRecord(value) && typeof value.name === "string";
}

function normalizeConfigPlugin(entry: unknown): ConfigPlugin | null {
  if (typeof entry === "string") {
    return entry.length > 0 ? { name: entry } : null;
  }
  if (!isRecord(entry) || typeof entry.name !== "string" || entry.name.length === 0) {
    return null;
  }
  if (!("options" in entry)) {
    return { name: entry.name };
  }
  const options = entry.options;
  if (!isRecord(options)) {
    return { name: entry.name };
  }
  return { name: entry.name, options };
}

function toMetadataCompletionItem(
  keyword: LanguageServerMetadataKeyword,
): CompletionItem {
  return {
    label: keyword.label,
    kind: CompletionItemKind.Property,
    detail: keyword.detail,
    documentation: keyword.documentation,
    sortText: `0_${keyword.label}`,
  };
}

function createWorkspaceRequire(cwd: string): NodeRequire {
  try {
    return createRequire(path.join(cwd, "package.json"));
  } catch {
    return createRequire(__filename);
  }
}

function warnPluginOnce(key: string, message: string): void {
  if (pluginWarningsShown.has(key)) {
    return;
  }
  pluginWarningsShown.add(key);
  connection.console.warn(message);
  void connection.window.showWarningMessage(message);
}

function extractPluginExport(loaded: unknown): unknown {
  if (!isRecord(loaded)) {
    return undefined;
  }
  if ("default" in loaded && loaded.default !== undefined) {
    return loaded.default;
  }
  if ("plugin" in loaded && loaded.plugin !== undefined) {
    return loaded.plugin;
  }
  if ("createPlugin" in loaded && loaded.createPlugin !== undefined) {
    return loaded.createPlugin;
  }
  return undefined;
}

async function toPlugin(
  value: unknown,
  options?: Record<string, unknown>,
): Promise<ProtobuildPlugin | null> {
  if (typeof value === "function") {
    const created = await (
      value as (options?: Record<string, unknown>) => unknown | Promise<unknown>
    )(options);
    if (!isProtobuildPlugin(created)) {
      return null;
    }
    return created;
  }
  if (!isProtobuildPlugin(value)) {
    return null;
  }
  return value;
}

async function loadPluginMetadataKeywords(
  root: string,
  pluginConfigs: ConfigPlugin[],
): Promise<CompletionItem[]> {
  const requireFromWorkspace = createWorkspaceRequire(root);
  const byLabel = new Map<string, CompletionItem>();

  for (const pluginConfig of pluginConfigs) {
    let resolvedPath: string;
    try {
      resolvedPath = requireFromWorkspace.resolve(pluginConfig.name);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      warnPluginOnce(
        `resolve:${pluginConfig.name}`,
        `[proto-lsp] Failed to load plugin \"${pluginConfig.name}\": ${message}`,
      );
      continue;
    }

    try {
      const moduleUrl = pathToFileURL(resolvedPath).href;
      const loaded = await import(moduleUrl);
      const exported = extractPluginExport(loaded);
      const plugin = await toPlugin(exported, pluginConfig.options);
      if (!plugin) {
        warnPluginOnce(
          `shape:${pluginConfig.name}`,
          `[proto-lsp] Invalid plugin export shape for \"${pluginConfig.name}\".`,
        );
        continue;
      }
      const metadataKeywords = plugin.languageServer?.metadataKeywords ?? [];
      for (const keyword of metadataKeywords) {
        if (!keyword || typeof keyword.label !== "string" || keyword.label.length === 0) {
          continue;
        }
        if (!byLabel.has(keyword.label)) {
          byLabel.set(keyword.label, toMetadataCompletionItem(keyword));
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      warnPluginOnce(
        `import:${pluginConfig.name}`,
        `[proto-lsp] Failed to import plugin \"${pluginConfig.name}\": ${message}`,
      );
    }
  }

  return Array.from(byLabel.values());
}

async function refreshPluginMetadataKeywords(force = false): Promise<void> {
  if (!workspaceRoot) {
    pluginMetadataKeywordCompletions = [];
    return;
  }

  const configPath = path.join(workspaceRoot, ".protobuild.json");
  if (!existsSync(configPath)) {
    pluginConfigMtimeMs = -1;
    pluginMetadataKeywordCompletions = [];
    return;
  }

  let mtimeMs: number;
  try {
    mtimeMs = statSync(configPath).mtimeMs;
  } catch {
    return;
  }

  if (!force && mtimeMs === pluginConfigMtimeMs) {
    return;
  }

  pluginConfigMtimeMs = mtimeMs;

  try {
    const raw = readFileSync(configPath, "utf8");
    const parsed = JSON.parse(raw) as { plugins?: unknown };
    const rawPlugins = Array.isArray(parsed.plugins) ? parsed.plugins : [];
    const plugins = rawPlugins
      .map((entry) => normalizeConfigPlugin(entry))
      .filter((entry): entry is ConfigPlugin => !!entry);
    pluginMetadataKeywordCompletions = await loadPluginMetadataKeywords(
      workspaceRoot,
      plugins,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnPluginOnce(
      "config:parse",
      `[proto-lsp] Failed to parse .protobuild.json: ${message}`,
    );
    pluginMetadataKeywordCompletions = [];
  }
}

function getWordAtPosition(
  document: TextDocument,
  position: Position,
): string | null {
  const lineText = document.getText({
    start: { line: position.line, character: 0 },
    end: { line: position.line + 1, character: 0 },
  });

  const regex = /[A-Za-z_$][A-Za-z0-9_$]*/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(lineText)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (position.character >= start && position.character <= end) {
      return match[0];
    }
  }

  return null;
}

function collectInterfaceCompletions(text: string): CompletionItem[] {
  const names = new Set<string>();
  const pattern = /\binterface\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/g;

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const name = match[1];
    if (name) {
      names.add(name);
    }
  }

  return Array.from(names).map((name) => ({
    label: name,
    kind: CompletionItemKind.Interface,
    detail: "Interface type",
  }));
}

function prioritizeTypeCompletions(items: CompletionItem[]): CompletionItem[] {
  return items.map((item) => {
    const label = getCompletionLabel(item);
    const prefix = isTypeCompletion(item) ? "0" : "1";

    return {
      ...item,
      sortText: `${prefix}_${label}`,
    };
  });
}

function isTypeCompletion(item: CompletionItem): boolean {
  if (item.kind === CompletionItemKind.Interface) {
    return true;
  }
  return typeKeywordLabels.has(getCompletionLabel(item));
}

function getCompletionLabel(item: CompletionItem): string {
  return String(item.label);
}

function getTypeHelperKeyCompletions(
  document: TextDocument,
  position: Position,
): CompletionItem[] {
  const prefix = document.getText({
    start: { line: 0, character: 0 },
    end: position,
  });
  const helperContext = getHelperKeyContext(prefix);
  if (!helperContext?.sourceTypeName) {
    return [];
  }

  const keyMap = collectInterfaceKeyMap(document.getText());
  const keys = keyMap.get(helperContext.sourceTypeName);
  if (!keys || keys.length === 0) {
    return [];
  }

  return keys.map((key) => ({
    label: key,
    kind: CompletionItemKind.Field,
    detail: `${helperContext.helper} key`,
    sortText: `0_${key}`,
  }));
}

function getHelperKeyContext(
  prefix: string,
): { helper: HelperName; sourceTypeName: string | null } | null {
  const frames: Array<
    | { kind: "group" }
    | {
      kind: "helper";
      helper: HelperName;
      argIndex: number;
      sourceTypeName: string | null;
    }
  > = [];
  let pendingHelper: HelperName | null = null;

  for (const token of tokenizeContext(prefix)) {
    if (token.type === "word") {
      if (isHelperName(token.value)) {
        pendingHelper = token.value;
      } else {
        pendingHelper = null;
      }

      const top = frames[frames.length - 1];
      if (
        top &&
        top.kind === "helper" &&
        top.argIndex === 0 &&
        top.sourceTypeName === null
      ) {
        top.sourceTypeName = token.value;
      }
      continue;
    }

    if (token.value === "(") {
      if (pendingHelper) {
        frames.push({
          kind: "helper",
          helper: pendingHelper,
          argIndex: 0,
          sourceTypeName: null,
        });
        pendingHelper = null;
        continue;
      }
      frames.push({ kind: "group" });
      continue;
    }

    pendingHelper = null;
    if (frames.length === 0) {
      continue;
    }

    const top = frames[frames.length - 1]!;
    if (token.value === "," && top.kind === "helper") {
      top.argIndex += 1;
      continue;
    }

    if (token.value === ")") {
      frames.pop();
    }
  }

  for (let i = frames.length - 1; i >= 0; i -= 1) {
    const frame = frames[i]!;
    if (frame.kind === "helper" && frame.argIndex >= 1) {
      return {
        helper: frame.helper,
        sourceTypeName: frame.sourceTypeName,
      };
    }
  }

  return null;
}

function isHelperName(value: string): value is HelperName {
  return value === "omit" || value === "pick" || value === "exclude";
}

function collectInterfaceKeyMap(text: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const tokens = tokenizeContext(text);

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!token || token.type !== "word" || token.value !== "interface") {
      continue;
    }

    const nameToken = tokens[index + 1];
    const openToken = tokens[index + 2];
    if (
      !nameToken ||
      nameToken.type !== "word" ||
      !openToken ||
      openToken.type !== "symbol" ||
      openToken.value !== "{"
    ) {
      continue;
    }

    const parsed = collectTopLevelObjectKeys(tokens, index + 2);
    out.set(nameToken.value, parsed.keys);
    index = parsed.endTokenIndex;
  }

  return out;
}

function collectTopLevelObjectKeys(
  tokens: ContextToken[],
  openBraceIndex: number,
): { keys: string[]; endTokenIndex: number } {
  const keys = new Set<string>();
  let depth = 1;
  let expectFieldName = true;

  for (let index = openBraceIndex + 1; index < tokens.length; index += 1) {
    const token = tokens[index]!;

    if (token.type === "symbol" && token.value === "{") {
      depth += 1;
      continue;
    }

    if (token.type === "symbol" && token.value === "}") {
      depth -= 1;
      if (depth === 0) {
        return {
          keys: Array.from(keys),
          endTokenIndex: index,
        };
      }
      continue;
    }

    if (depth !== 1) {
      continue;
    }

    if (token.type === "word" && expectFieldName) {
      keys.add(token.value);
      expectFieldName = false;
      continue;
    }

    if (
      token.type === "symbol" &&
      (token.value === ";" || token.value === ",")
    ) {
      expectFieldName = true;
    }
  }

  return {
    keys: Array.from(keys),
    endTokenIndex: tokens.length - 1,
  };
}

function isTypePosition(document: TextDocument, position: Position): boolean {
  const fullPrefix = document.getText({
    start: { line: 0, character: 0 },
    end: position,
  });
  const linePrefix = document.getText({
    start: { line: position.line, character: 0 },
    end: position,
  });

  if (/\breturns?\s+[A-Za-z0-9_$]*$/.test(fullPrefix)) {
    return true;
  }

  if (/\b(?:param|query|body)\s+[A-Za-z0-9_$]*$/.test(fullPrefix)) {
    return true;
  }

  if (/\bthrows\s+\d+\s+[A-Za-z0-9_$]*$/.test(fullPrefix)) {
    return true;
  }

  if (/[|&]\s*[A-Za-z0-9_$]*$/.test(fullPrefix)) {
    return true;
  }

  if (/:\s*[A-Za-z0-9_$]*$/.test(linePrefix)) {
    return true;
  }

  const fieldMatch = /^\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*\??\s+[A-Za-z0-9_$]*$/
    .exec(linePrefix);
  if (!fieldMatch) {
    return false;
  }

  const key = fieldMatch[1];
  if (!key) {
    return false;
  }

  return !nonTypeDeclarationKeywords.has(key);
}

function isRouteFieldCompletion(item: CompletionItem): boolean {
  return routeFieldLabels.has(getCompletionLabel(item));
}

function isRouteFieldPosition(document: TextDocument, position: Position): boolean {
  const linePrefix = document.getText({
    start: { line: position.line, character: 0 },
    end: position,
  });
  const trimmedLinePrefix = linePrefix.trim();
  if (
    trimmedLinePrefix.length > 0 &&
    !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(trimmedLinePrefix)
  ) {
    return false;
  }

  const fullPrefix = document.getText({
    start: { line: 0, character: 0 },
    end: position,
  });
  const context = getBlockContextAtPosition(fullPrefix);
  return context === "route";
}

function isMetadataConstraintPosition(
  document: TextDocument,
  position: Position,
): boolean {
  const fullPrefix = document.getText({
    start: { line: 0, character: 0 },
    end: position,
  });
  const context = getBlockContextAtPosition(fullPrefix);
  if (context !== "metadata") {
    return false;
  }

  const linePrefix = document.getText({
    start: { line: position.line, character: 0 },
    end: position,
  });
  return /^\s*[A-Za-z0-9_$.\"']*$/.test(linePrefix);
}

type BlockContext = "route" | "metadata" | "other";

type ContextToken = {
  type: "word" | "symbol";
  value: string;
  index: number;
};

function isLikelyMetadataOpen(prefix: string, openBraceIndex: number): boolean {
  const boundary = Math.max(
    prefix.lastIndexOf("\n", openBraceIndex - 1),
    prefix.lastIndexOf(";", openBraceIndex - 1),
    prefix.lastIndexOf("{", openBraceIndex - 1),
    prefix.lastIndexOf("}", openBraceIndex - 1),
    prefix.lastIndexOf(",", openBraceIndex - 1),
  );
  const segment = prefix.slice(boundary + 1, openBraceIndex).trim();
  if (segment.length === 0) {
    return false;
  }

  if (
    /^(route|interface|controller|param|query|body|throws|returns?|path|description)\b/.test(
      segment,
    )
  ) {
    return false;
  }

  return /^[A-Za-z_$][A-Za-z0-9_$]*\s*\??\s*:?\s+.+$/.test(segment);
}

function getBlockContextAtPosition(prefix: string): BlockContext | null {
  const stack: BlockContext[] = [];
  let pendingRoute = false;

  for (const token of tokenizeContext(prefix)) {
    if (token.type === "word") {
      if (token.value === "route") {
        pendingRoute = true;
      }
      continue;
    }

    if (token.value === "{") {
      if (pendingRoute) {
        stack.push("route");
        pendingRoute = false;
      } else if (isLikelyMetadataOpen(prefix, token.index)) {
        stack.push("metadata");
      } else {
        stack.push("other");
      }
      continue;
    }

    if (token.value === "}") {
      stack.pop();
      pendingRoute = false;
      continue;
    }

    if (token.value === ";") {
      pendingRoute = false;
    }
  }

  return stack.length > 0 ? stack[stack.length - 1] : null;
}

function tokenizeContext(
  input: string,
): ContextToken[] {
  const tokens: ContextToken[] = [];
  let index = 0;

  while (index < input.length) {
    const char = input[index]!;
    const next = input[index + 1];

    if (char === "/" && next === "/") {
      index += 2;
      while (index < input.length && input[index] !== "\n") {
        index += 1;
      }
      continue;
    }

    if (char === "/" && next === "*") {
      index += 2;
      while (index + 1 < input.length) {
        if (input[index] === "*" && input[index + 1] === "/") {
          index += 2;
          break;
        }
        index += 1;
      }
      continue;
    }

    if (char === "\"" || char === "'") {
      const quote = char;
      index += 1;
      while (index < input.length) {
        const current = input[index]!;
        if (current === "\\") {
          index += 2;
          continue;
        }
        index += 1;
        if (current === quote) {
          break;
        }
      }
      continue;
    }

    if ((char >= "a" && char <= "z") || (char >= "A" && char <= "Z") || char === "_" || char === "$") {
      const start = index;
      index += 1;
      while (index < input.length) {
        const current = input[index]!;
        const isIdentifierPart =
          (current >= "a" && current <= "z") ||
          (current >= "A" && current <= "Z") ||
          (current >= "0" && current <= "9") ||
          current === "_" ||
          current === "$";
        if (!isIdentifierPart) {
          break;
        }
        index += 1;
      }
      tokens.push({ type: "word", value: input.slice(start, index), index: start });
      continue;
    }

    if (
      char === "{" ||
      char === "}" ||
      char === ";" ||
      char === "(" ||
      char === ")" ||
      char === "," ||
      char === ":" ||
      char === "?" ||
      char === "|" ||
      char === "&" ||
      char === "[" ||
      char === "]"
    ) {
      tokens.push({ type: "symbol", value: char, index });
    }

    index += 1;
  }

  return tokens;
}

function formatProtoDocument(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const out: string[] = [];

  let indent = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0) {
      out.push("");
      continue;
    }

    if (trimmed.startsWith("}")) {
      indent = Math.max(0, indent - 1);
    }

    out.push(`${"  ".repeat(indent)}${trimmed}`);

    if (trimmed.endsWith("{")) {
      indent += 1;
    }
  }

  return `${out.join("\n")}\n`;
}

async function getParserModule(): Promise<ParserModule | null> {
  if (!parserModulePromise) {
    parserModulePromise = loadParserModule();
  }

  return parserModulePromise;
}

async function loadParserModule(): Promise<ParserModule | null> {
  const configuredPath = process.env.PROTO_PARSER_MODULE;
  const defaultPath = path.resolve(__dirname, "proto", "parser.js");

  const parserPath = configuredPath && configuredPath.length > 0
    ? configuredPath
    : defaultPath;

  try {
    const moduleUrl = pathToFileURL(parserPath).href;
    const loaded = await import(moduleUrl);
    const parseProtoSource = loaded.parseProtoSource as
      | ParserModule["parseProtoSource"]
      | undefined;

    if (typeof parseProtoSource !== "function") {
      throw new Error(
        `parseProtoSource export not found in parser module: ${parserPath}`,
      );
    }

    connection.console.log(`[proto-lsp] Loaded parser module: ${parserPath}`);
    return { parseProtoSource };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    connection.console.error(
      `[proto-lsp] Failed to load parser module (${parserPath}): ${message}`,
    );

    if (!parserWarningShown) {
      parserWarningShown = true;
      void connection.window.showWarningMessage(
        "Bundled Proto parser not found. Rebuild extension package: `bun run build` in extensions/proto-vscode.",
      );
    }

    return null;
  }
}

documents.listen(connection);
connection.listen();
