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

  test("accepts underscored and numeric suffix path parameter names", () => {
    expect(() =>
      parseProtoSource(`
        route GetUser @get {
          path /users/:user_id/orders/:order1;
          returns string;
        }
      `),
    ).not.toThrow();
  });

  test("does not misparse route keyword as controller path without semicolon", () => {
    expect(() =>
      parseProtoSource(`
        controller User
        route GetUser @get {
          path /users/:id;
          returns string;
        }
      `),
    ).not.toThrow();
  });
});
