import { describe, expect, test } from "bun:test";
import {
  generateProtoClient,
  generateProtoClientIndex,
  getProtoClientPath,
} from "../plugins/protobuild-client/programmer.js";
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

  test("uses proto-relative paths to avoid filename collisions", () => {
    const clientOutput = "generated/client";

    expect(getProtoClientPath("apis/admin/user.pr", clientOutput)).toBe(
      "generated/client/apis/admin/user.client.ts",
    );
    expect(getProtoClientPath("apis/public/user.pr", clientOutput)).toBe(
      "generated/client/apis/public/user.client.ts",
    );

    const indexContent = generateProtoClientIndex([
      "apis/admin/user.pr",
      "apis/public/user.pr",
    ]);

    expect(indexContent).toContain(
      'import { ApisAdminUser } from "./apis/admin/user.client.js";',
    );
    expect(indexContent).toContain(
      'import { ApisPublicUser } from "./apis/public/user.client.js";',
    );
  });
});
