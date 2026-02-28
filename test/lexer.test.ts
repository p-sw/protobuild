import { describe, expect, test } from "bun:test";
import { lexProto } from "../src/proto/lexer.ts";

describe("lexProto", () => {
  test("normalizes doc comments and skips non-doc comments", () => {
    const source = `
      /**
       * Title
       * detail line
       */
      /* ignored block comment */
      // ignored line comment
      interface User { name string; }
    `;

    const tokens = lexProto(source);
    const docs = tokens.filter((token) => token.type === "doc");

    expect(docs).toHaveLength(1);
    expect(docs[0]?.value).toBe("Title\ndetail line");
  });

  test("lexes path and fallback symbols with correct position", () => {
    const source = "route A @get { path /users/:id; x = 1.5; }";
    const tokens = lexProto(source);

    const pathToken = tokens.find(
      (token) => token.type === "path" && token.value === "/users/:id",
    );
    expect(pathToken).toBeDefined();
    expect(pathToken?.line).toBe(1);
    expect(pathToken?.column).toBe(21);

    const equalsToken = tokens.find(
      (token) => token.type === "symbol" && token.value === "=",
    );
    expect(equalsToken).toBeDefined();
  });

  test("throws for unterminated block comments", () => {
    expect(() => lexProto("/* broken")).toThrow(
      /Unterminated block comment at 1:1/,
    );
  });

  test("throws for unterminated string literals", () => {
    expect(() => lexProto('"broken')).toThrow(
      /Unterminated string literal at 1:1/,
    );
  });
});
