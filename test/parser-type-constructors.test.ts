import { describe, expect, test } from "bun:test";
import { parseProtoSource } from "../src/proto/parser.ts";

describe("parseProtoSource type constructors", () => {
  test("parses omit/pick/exclude/record/or/and/literals, optional markers, and constraints", () => {
    const proto = parseProtoSource(`
      /** user base type */
      interface User {
        id string;
        name string;
        age number;
      }

      interface Complex {
        arr string[];
        arrLiteral [string, number];
        inlineObj { /** inner doc */ inner string; };
        union string | number | true;
        intersection string & number;
        recordType record(string);
        omitType omit(User, (id | "name"));
        pickType pick(User, id | "age");
        excludeType exclude(string | number, number);
        litString "ok";
        litNumber 42;
        litBoolean false;
        fieldA? string { minLength: 2, email, custom: value, off: false }?;
        fieldB string?;
      }

      route GetComplex @get {
        path /complex;
        returns Complex;
      }
    `);

    const user = proto.types?.User as Record<string, unknown>;
    const complex = proto.types?.Complex as Record<string, unknown>;

    expect(user?.$description).toBe("user base type");
    expect(complex.arr).toEqual({ $type: "array", arrayOf: "string" });
    expect(complex.arrLiteral).toEqual(["string", "number"]);
    expect(complex.inlineObj).toEqual({
      inner: "string",
      $descriptions: { inner: "inner doc" },
    });
    expect(complex.union).toEqual({
      $type: "or",
      or: ["string", "number", { $type: "literal", scalar: "boolean", value: true }],
    });
    expect(complex.intersection).toEqual({
      $type: "and",
      and: ["string", "number"],
    });
    expect(complex.recordType).toEqual({ $type: "record", value: "string" });
    expect(complex.omitType).toEqual({
      $type: "omit",
      of: { $type: "ref", ref: "User" },
      keys: ["id", "name"],
    });
    expect(complex.pickType).toEqual({
      $type: "pick",
      of: { $type: "ref", ref: "User" },
      keys: ["id", "age"],
    });
    expect(complex.excludeType).toEqual({
      $type: "exclude",
      from: { $type: "or", or: ["string", "number"] },
      of: "number",
    });
    expect(complex.litString).toEqual({
      $type: "literal",
      scalar: "string",
      value: "ok",
    });
    expect(complex.litNumber).toEqual({
      $type: "literal",
      scalar: "number",
      value: 42,
    });
    expect(complex.litBoolean).toEqual({
      $type: "literal",
      scalar: "boolean",
      value: false,
    });
    expect(complex.$optional).toEqual(["fieldA", "fieldB"]);
    expect(complex.$metadata).toEqual({
      fieldA: {
        minLength: 2,
        email: true,
        custom: "value",
        off: false,
      },
    });
  });

  test("rejects invalid omit/pick key lists", () => {
    expect(() =>
      parseProtoSource(`
        interface User { id string; }
        interface Broken {
          value omit(User, 123);
        }
        route GetBroken @get {
          path /broken;
          returns Broken;
        }
      `),
    ).toThrow(/Expected a key name/);
  });

  test("rejects invalid constraint keys and values", () => {
    expect(() =>
      parseProtoSource(`
        interface Broken {
          value string { 123 1 };
        }
        route GetBroken @get {
          path /broken;
          returns Broken;
        }
      `),
    ).toThrow(/Expected a constraint key/);

    expect(() =>
      parseProtoSource(`
        interface Broken {
          value string { min: @ };
        }
        route GetBroken @get {
          path /broken;
          returns Broken;
        }
      `),
    ).toThrow(/Expected a constraint value/);
  });
});
