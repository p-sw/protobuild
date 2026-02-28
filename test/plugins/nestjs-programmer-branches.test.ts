import { describe, expect, test } from "bun:test";
import { generateProtoNestModule } from "../../plugins/protobuild-nestjs/programmer.js";

describe("protobuild-nestjs programmer branches", () => {
  test("renders decorators for all methods and complex type constructors", () => {
    const content = generateProtoNestModule({
      controller: "Api",
      controllerPath: "/api",
      types: {
        User: {
          id: "string",
          name: "string",
        },
        Complex: {
          orField: { $type: "or", or: ["string", "number"] },
          andField: { $type: "and", and: ["string", "number"] },
          recordField: { $type: "record", value: "string" },
          omitField: {
            $type: "omit",
            of: { $type: "ref", ref: "User" },
            keys: ["name"],
          },
          pickField: {
            $type: "pick",
            of: { $type: "ref", ref: "User" },
            keys: ["id"],
          },
          excludeField: {
            $type: "exclude",
            from: "string",
            of: "number",
          },
          litField: { $type: "literal", scalar: "string", value: "x" },
          arrEmpty: [],
          arrSingle: ["string"],
          arrMulti: ["string", "number"],
          objEmpty: {},
          objDescribed: {
            a: "string",
            $optional: ["a"],
            $descriptions: { a: "desc" },
          },
          nullish: null,
        },
      },
      routes: {
        "---": {
          method: "get",
          path: "/a",
          description: "fallback route name",
          returns: { $type: "record", value: "string" },
          throws: [{ status: 404, type: "string" }],
        },
        Create: { method: "post", path: "/b" },
        Update: { method: "put", path: "/c" },
        Remove: { method: "delete", path: "/d" },
        PatchOne: { method: "patch", path: "/e" },
        HeadOne: { method: "head", path: "/f" },
        OptionsOne: { method: "options", path: "/g" },
      },
    } as any);

    expect(content).toContain(
      'import { Delete, Get, Head, Options, Patch, Post, Put } from "@nestjs/common"',
    );
    expect(content).toContain('export const ApiPath = "/api"');
    expect(content).toContain("orField: string | number");
    expect(content).toContain("andField: string & number");
    expect(content).toContain("recordField: Record<string, string>");
    expect(content).toContain('omitField: Omit<User, "name">');
    expect(content).toContain('pickField: Pick<User, "id">');
    expect(content).toContain("excludeField: Exclude<string, number>");
    expect(content).toContain('litField: "x"');
    expect(content).toContain("arrEmpty: unknown[]");
    expect(content).toContain("arrSingle: string[]");
    expect(content).toContain("arrMulti: Array<string | number>");
    expect(content).toContain("objEmpty: {}");
    expect(content).toContain("/** desc */");
    expect(content).toContain("a?: string");
    expect(content).toContain("nullish: undefined");
    expect(content).toContain("export function Route1(): MethodDecorator");
    expect(content).toContain("return Get(Route1.path);");
    expect(content).toContain('export const method = "options" as const;');
    expect(content).toContain("export type Return = Record<string, string>");
    expect(content).not.toContain("Throws");
  });

  test("skips nest import when there are no routes", () => {
    const content = generateProtoNestModule({
      types: {
        EmptyObject: {},
      },
      routes: {},
    } as any);

    expect(content).toContain("export type EmptyObject = {};");
    expect(content).not.toContain("@nestjs/common");
  });
});
