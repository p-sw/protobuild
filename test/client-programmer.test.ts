import { describe, expect, test } from "bun:test";
import { generateProtoClient } from "../src/programmer/client-programmer.ts";
import type { IProto } from "../src/proto/parser.ts";

describe("generateProtoClient", () => {
  test("handles empty/non-JSON response safely and preserves headers when setting JSON content type", () => {
    const proto: IProto = {
      routes: {
        CreatePost: {
          method: "post",
          path: "/posts",
          body: { title: "string" },
          returns: "string",
        },
      },
    };

    const generated = generateProtoClient(proto, "app.pr");

    expect(generated).toContain("new Headers(init.headers)");
    expect(generated).toContain('headers.has("Content-Type")');
    expect(generated).toContain("response.text()");
    expect(generated).toContain("JSON.parse(rawResponseBody)");
    expect(generated).not.toContain("response.json()");
  });
});
