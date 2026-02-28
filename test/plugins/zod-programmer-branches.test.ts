import { describe, expect, test } from "bun:test";
import zodPlugin from "../../plugins/protobuild-zod/index.js";
import { generateProtoZodModule } from "../../plugins/protobuild-zod/programmer.js";

describe("protobuild-zod programmer branches", () => {
  test("renders union/intersection/record/omit/pick/exclude and metadata branches", () => {
    const content = generateProtoZodModule({
      types: {
        User: {
          id: "string",
          name: "string",
          age: "number",
        },
        Complex: {
          refField: { $type: "ref", ref: "User" },
          arrField: { $type: "array", arrayOf: "string" },
          literalUnion: {
            $type: "or",
            or: [
              { $type: "literal", scalar: "string", value: "A" },
              { $type: "literal", scalar: "string", value: "B" },
            ],
          },
          generalUnion: {
            $type: "or",
            or: ["string", "number"],
          },
          andEmpty: { $type: "and", and: [] },
          andPair: { $type: "and", and: ["string", "number"] },
          recField: { $type: "record", value: "boolean" },
          omitField: {
            $type: "omit",
            of: { $type: "ref", ref: "User" },
            keys: ["name"],
          },
          pickField: {
            $type: "pick",
            of: { $type: "ref", ref: "User" },
            keys: ["id", "age"],
          },
          excludeField: {
            $type: "exclude",
            from: "string",
            of: "number",
          },
          litField: { $type: "literal", scalar: "number", value: 7 },
          tupleish: ["string", "number"],
          emptyList: [],
          singleList: ["string"],
          primitiveOverride: "string",
          optionalEmail: "string",
          disabledFormat: "string",
          nullish: "null",
          undefish: "undefined",
          objScalar: "object",
          unknownScalar: "mystery_scalar",
          plainObject: {
            nested: "string",
          },
          $optional: ["optionalEmail"],
          $metadata: {
            primitiveOverride: { primitive: "bigint" },
            optionalEmail: { email: true },
            disabledFormat: { email: false },
            generalUnion: { minLength: 1 },
          },
        },
      },
      routes: {
        EmptyRoute: {
          method: "get",
          path: "/empty",
        },
        TypedRoute: {
          method: "get",
          path: "/typed",
          returns: {
            $type: "exclude",
            from: "string",
            of: "number",
          },
        },
      },
    } as any);

    expect(content).toContain('import { z } from "zod"');
    expect(content).toContain("literalUnion: z.literal([");
    expect(content).toContain("generalUnion: z.union([");
    expect(content).toContain("andEmpty: z.never()");
    expect(content).toContain("andPair: z.intersection(");
    expect(content).toContain("recField: z.record(z.boolean())");
    expect(content).toContain("omitField: UserSchema.omit(");
    expect(content).toContain("pickField: UserSchema.pick(");
    expect(content).toContain("excludeField: z.string()");
    expect(content).toContain("litField: z.literal(7)");
    expect(content).toContain("tupleish: z.array(z.union([");
    expect(content).toContain("emptyList: z.array(z.unknown())");
    expect(content).toContain("singleList: z.array(z.string())");
    expect(content).toContain("primitiveOverride: z.bigint()");
    expect(content).toContain("optionalEmail: z.string().pipe(z.email()).optional()");
    expect(content).toContain("disabledFormat: z.string()");
    expect(content).toContain("nullish: z.null()");
    expect(content).toContain("undefish: z.undefined()");
    expect(content).toContain("objScalar: z.record(z.unknown())");
    expect(content).toContain("unknownScalar: z.any()");
    expect(content).toContain("export namespace TypedRoute");
    expect(content).not.toContain("export namespace EmptyRoute");
  });

  test("returns empty module when no type or route schema is present", () => {
    const content = generateProtoZodModule({
      routes: {
        Health: {
          method: "get",
          path: "/health",
        },
      },
    } as any);

    expect(content).toBe("");
  });

  test("metadata keyword list keeps expected advanced entries", () => {
    const labels = (zodPlugin.languageServer?.metadataKeywords ?? []).map(
      (entry) => entry.label,
    );

    expect(labels).toContain("primitive");
    expect(labels).toContain("httpUrl");
    expect(labels).toContain("iso.date");
    expect(labels).toContain("iso.duration");
    expect(labels).toContain("multipleOf");
  });
});
