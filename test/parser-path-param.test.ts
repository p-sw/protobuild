import { describe, expect, test } from "bun:test";
import { parseProtoSource } from "../src/proto/parser.ts";

describe("parseProtoSource path params", () => {
  test("rejects hyphenated path parameter names", () => {
    expect(() =>
      parseProtoSource(`
        route GetUser @get {
          path /users/:user-id;
          returns string;
        }
      `),
    ).toThrow(/Path parameter "user-id" must use only letters, numbers, and underscore/);
  });
});
