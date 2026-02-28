import { describe, expect, test } from "bun:test";
import { parseProtoSource } from "../src/proto/parser.ts";

describe("parseProtoSource path block nesting", () => {
  test("composes nested path prefixes with @ and slash variants", () => {
    const proto = parseProtoSource(`
      path /api/ {
        path /v1/ {
          route Base @get {
            path @;
            returns string;
          }
          route Users @get {
            path /users;
            returns string;
          }
          route Slash @get {
            path /;
            returns string;
          }
        }
      }
    `);

    expect(proto.routes.Base?.path).toBe("/api/v1/");
    expect(proto.routes.Users?.path).toBe("/api/v1/users");
    expect(proto.routes.Slash?.path).toBe("/api/v1");
  });

  test("keeps nested path under root prefix without duplicate slashes", () => {
    const proto = parseProtoSource(`
      path / {
        path /v1 {
          route Users @get {
            path /users;
            returns string;
          }
        }
      }
    `);

    expect(proto.routes.Users?.path).toBe("/v1/users");
  });

  test("rejects dangling doc comments inside path blocks", () => {
    expect(() =>
      parseProtoSource(`
        path /v1 {
          /** route docs without route */
        }
      `),
    ).toThrow(/Doc comment must be followed by a route declaration/);
  });

  test("rejects doc comments before nested path declarations", () => {
    expect(() =>
      parseProtoSource(`
        path /v1 {
          /** this should only describe route */
          path /v2 {
            route Nested @get {
              path /ok;
              returns string;
            }
          }
        }
      `),
    ).toThrow(/Doc comment must be followed by a route declaration/);
  });
});
