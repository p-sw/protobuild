export type TokenType =
  | "identifier"
  | "number"
  | "string"
  | "doc"
  | "path"
  | "symbol"
  | "eof";

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
  index: number;
}

const symbolChars = new Set([
  "{",
  "}",
  "(",
  ")",
  "[",
  "]",
  ",",
  ";",
  ":",
  "@",
  "?",
  "|",
  "&",
  "<",
  ">",
]);

function isWhitespace(char: string): boolean {
  return char === " " || char === "\t" || char === "\n" || char === "\r";
}

function isDigit(char: string): boolean {
  return char >= "0" && char <= "9";
}

function isIdentifierStart(char: string): boolean {
  return (
    (char >= "a" && char <= "z") ||
    (char >= "A" && char <= "Z") ||
    char === "_" ||
    char === "$"
  );
}

function isIdentifierPart(char: string): boolean {
  return isIdentifierStart(char) || isDigit(char);
}

function isPathTerminator(char: string): boolean {
  return (
    isWhitespace(char) ||
    char === ";" ||
    char === "}" ||
    char === ")" ||
    char === "]"
  );
}

function normalizeDocComment(raw: string): string {
  const lines = raw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s*\* ?/, "")
        .replace(/^\s+/g, "")
        .replace(/\s+$/g, ""),
    );

  while (lines.length > 0 && (lines[0] ?? "").trim().length === 0) {
    lines.shift();
  }
  while (lines.length > 0 && (lines[lines.length - 1] ?? "").trim().length === 0) {
    lines.pop();
  }

  return lines.join("\n");
}

export function lexProto(source: string): Token[] {
  const tokens: Token[] = [];
  const length = source.length;
  let index = 0;
  let line = 1;
  let column = 1;

  const pushToken = (
    type: TokenType,
    value: string,
    startIndex: number,
    startLine: number,
    startColumn: number,
  ) => {
    tokens.push({
      type,
      value,
      index: startIndex,
      line: startLine,
      column: startColumn,
    });
  };

  const advance = (): string => {
    const char = source[index]!;
    index += 1;
    if (char === "\n") {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
    return char;
  };

  while (index < length) {
    const char = source[index]!;

    if (isWhitespace(char)) {
      advance();
      continue;
    }

    if (char === "/") {
      const next = source[index + 1];
      if (next === "/") {
        advance();
        advance();
        while (index < length && source[index] !== "\n") {
          advance();
        }
        continue;
      }
      if (next === "*") {
        const startIndex = index;
        const startLine = line;
        const startColumn = column;
        const isDocComment = source[index + 2] === "*";
        advance();
        advance();
        if (isDocComment) {
          advance();
        }
        let value = "";
        let closed = false;
        while (index < length) {
          if (source[index] === "*" && source[index + 1] === "/") {
            advance();
            advance();
            closed = true;
            break;
          }
          value += source[index]!;
          advance();
        }
        if (!closed) {
          throw new Error(
            `Unterminated block comment at ${startLine}:${startColumn}.`,
          );
        }
        if (isDocComment) {
          pushToken(
            "doc",
            normalizeDocComment(value),
            startIndex,
            startLine,
            startColumn,
          );
        }
        continue;
      }

      const startIndex = index;
      const startLine = line;
      const startColumn = column;
      advance();
      while (index < length && !isPathTerminator(source[index]!)) {
        advance();
      }
      const value = source.slice(startIndex, index);
      pushToken("path", value, startIndex, startLine, startColumn);
      continue;
    }

    if (isIdentifierStart(char)) {
      const startIndex = index;
      const startLine = line;
      const startColumn = column;
      advance();
      while (index < length && isIdentifierPart(source[index]!)) {
        advance();
      }
      const value = source.slice(startIndex, index);
      pushToken("identifier", value, startIndex, startLine, startColumn);
      continue;
    }

    if (isDigit(char)) {
      const startIndex = index;
      const startLine = line;
      const startColumn = column;
      let hasDot = false;
      advance();
      while (index < length) {
        const current = source[index]!;
        if (current === "." && !hasDot) {
          hasDot = true;
          advance();
          continue;
        }
        if (!isDigit(current)) {
          break;
        }
        advance();
      }
      const value = source.slice(startIndex, index);
      pushToken("number", value, startIndex, startLine, startColumn);
      continue;
    }

    if (char === "\"" || char === "'") {
      const quote = char;
      const startIndex = index;
      const startLine = line;
      const startColumn = column;
      advance();
      let value = "";
      let closed = false;
      while (index < length) {
        const current = source[index];
        if (current === "\\") {
          advance();
          if (index >= length) {
            break;
          }
          const escaped = advance();
          switch (escaped) {
            case "n":
              value += "\n";
              break;
            case "r":
              value += "\r";
              break;
            case "t":
              value += "\t";
              break;
            case "\\":
              value += "\\";
              break;
            case "\"":
              value += "\"";
              break;
            case "'":
              value += "'";
              break;
            default:
              value += escaped;
              break;
          }
          continue;
        }
        if (current === quote) {
          advance();
          closed = true;
          break;
        }
        if (current === "\n") {
          break;
        }
        value += current;
        advance();
      }
      if (!closed) {
        throw new Error(
          `Unterminated string literal at ${startLine}:${startColumn}.`,
        );
      }
      pushToken("string", value, startIndex, startLine, startColumn);
      continue;
    }

    if (symbolChars.has(char)) {
      const startIndex = index;
      const startLine = line;
      const startColumn = column;
      advance();
      pushToken("symbol", char, startIndex, startLine, startColumn);
      continue;
    }

    const startIndex = index;
    const startLine = line;
    const startColumn = column;
    advance();
      pushToken("symbol", source[startIndex]!, startIndex, startLine, startColumn);
  }

  pushToken("eof", "<eof>", index, line, column);
  return tokens;
}
