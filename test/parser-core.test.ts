import { describe, expect, test } from "bun:test";
import {
  parseProtoSource,
  ProtoMultiParseError,
  ProtoParseError,
} from "../src/proto/parser.ts";

describe("parseProtoSource core validation", () => {
  test("throws semantic error when GET route declares body", () => {
    expect(() =>
      parseProtoSource(`
        route GetUser @get {
          path /users/:id;
          body { name string; };
          returns string;
        }
      `),
    ).toThrow(/has a body but method "get" does not allow one/);
  });

  test("throws semantic error when throws status is outside 400-599", () => {
    expect(() =>
      parseProtoSource(`
        route GetUser @get {
          path /users/:id;
          throws 200 string;
          returns string;
        }
      `),
    ).toThrow(/Unexpected throws status code "200"/);
  });

  test("throws semantic error for undefined interface references", () => {
    expect(() =>
      parseProtoSource(`
        route GetUser @get {
          path /users/:id;
          returns MissingType;
        }
      `),
    ).toThrow(/Undefined interface "MissingType"/);
  });

  test("aggregates multiple semantic errors as ProtoMultiParseError", () => {
    let thrown: unknown;
    try {
      parseProtoSource(`
        route GetUser @get {
          path /users/:id;
          body { name string; };
          throws 200 string;
          returns MissingType;
        }
      `);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(ProtoMultiParseError);
    const multi = thrown as ProtoMultiParseError;
    expect(multi.errors.length).toBe(3);
    expect(multi.errors.every((item) => item instanceof ProtoParseError)).toBe(true);
  });

  test("allows @ path marker only inside path blocks", () => {
    expect(() =>
      parseProtoSource(`
        route GetUser @get {
          path @;
          returns string;
        }
      `),
    ).toThrow(/Path marker "@" can only be used inside a path block/);
  });

  test("merges path block prefix with nested @ route", () => {
    const proto = parseProtoSource(`
      path /v1 {
        route GetUser @get {
          path @;
          returns string;
        }
      }
    `);

    expect(proto.routes.GetUser?.path).toBe("/v1");
  });

  test("rejects doc comments attached to controller declarations", () => {
    expect(() =>
      parseProtoSource(`
        /** controller docs are not allowed here */
        controller User /users;
      `),
    ).toThrow(/Doc comment can only be applied to interface or route/);
  });
});
