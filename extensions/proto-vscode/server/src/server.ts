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

const connection = createConnection(ProposedFeatures.all);
const documents = new TextDocuments(TextDocument);

const keywordCompletions: CompletionItem[] = [
  "controller",
  "interface",
  "route",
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

const hoverDocs: Record<string, string> = {
  controller: "Declare default controller name: `controller AppController;`",
  interface: "Declare reusable type block: `interface User { ... }`",
  route: "Declare API route: `route GetUser@get { ... }`",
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

connection.onInitialize((_params: InitializeParams) => ({
  capabilities: {
    textDocumentSync: TextDocumentSyncKind.Incremental,
    completionProvider: {
      resolveProvider: false,
      triggerCharacters: ["@", " ", ":", "{"],
    },
    hoverProvider: true,
    documentFormattingProvider: true,
  },
}));

connection.onCompletion(() => keywordCompletions);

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
    diagnostics.push(toParseDiagnostic(error, document));
  }

  connection.sendDiagnostics({
    uri: document.uri,
    diagnostics,
  });
}

function toParseDiagnostic(error: unknown, document: TextDocument): Diagnostic {
  const message = error instanceof Error ? error.message : String(error);

  const matches = Array.from(message.matchAll(/:(\d+):(\d+):/g));
  const location = matches.length > 0 ? matches[matches.length - 1] : null;
  const line = location ? Math.max(Number(location[1]) - 1, 0) : 0;
  const character = location ? Math.max(Number(location[2]) - 1, 0) : 0;

  const start = { line, character };
  const startOffset = document.offsetAt(start);
  const end = document.positionAt(Math.min(startOffset + 1, document.getText().length));
  const diagnosticMessage = extractHumanReadableMessage(message, location?.index);

  return {
    severity: DiagnosticSeverity.Error,
    range: { start, end },
    message: diagnosticMessage,
    source: "proto-lsp",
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
