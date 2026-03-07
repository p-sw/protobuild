import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { loadConfiguredPlugins } from "../src/plugin/loader.ts";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

async function createWorkspaceDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "protobuild-loader-test-"));
  tempDirs.push(dir);
  await writeFile(
    path.join(dir, "package.json"),
    JSON.stringify({ name: "loader-test-workspace", private: true, type: "module" }),
  );
  return dir;
}

async function writePluginPackage(
  workspaceDir: string,
  packageName: string,
  packageJson: Record<string, unknown>,
  files: Record<string, string>,
): Promise<void> {
  const packageDir = path.join(workspaceDir, "node_modules", ...packageName.split("/"));
  await mkdir(packageDir, { recursive: true });
  await writeFile(path.join(packageDir, "package.json"), JSON.stringify(packageJson));
  await Promise.all(
    Object.entries(files).map(([filename, content]) =>
      writeFile(path.join(packageDir, filename), content),
    ),
  );
}

async function writePluginFilesWithoutPackageJson(
  workspaceDir: string,
  packageName: string,
  files: Record<string, string>,
): Promise<void> {
  const packageDir = path.join(workspaceDir, "node_modules", ...packageName.split("/"));
  await mkdir(packageDir, { recursive: true });
  await Promise.all(
    Object.entries(files).map(([filename, content]) =>
      writeFile(path.join(packageDir, filename), content),
    ),
  );
}

describe("loadConfiguredPlugins", () => {
  test("loads import entry before require entry when both are present", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginPackage(
      workspaceDir,
      "@protobuild/esm-first-plugin",
      {
        name: "@protobuild/esm-first-plugin",
        type: "module",
        exports: {
          ".": {
            import: "./esm.js",
            require: "./cjs.cjs",
          },
        },
      },
      {
        "esm.js": 'export default { name: "esm-first-loaded" };',
        "cjs.cjs": "module.exports = { invalid: true };",
      },
    );

    const loaded = await loadConfiguredPlugins(
      [{ name: "esm-first-plugin" }],
      workspaceDir,
    );

    expect(loaded[0]?.plugin.name).toBe("esm-first-loaded");
  });

  test("keeps probing candidates when one export candidate is invalid", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginPackage(
      workspaceDir,
      "@protobuild/probe-plugin",
      {
        name: "@protobuild/probe-plugin",
        type: "module",
        exports: "./index.js",
      },
      {
        "index.js":
          'export default { nope: true }; export const plugin = { name: "probe-valid" };',
      },
    );

    const loaded = await loadConfiguredPlugins(
      [{ name: "probe-plugin" }],
      workspaceDir,
    );

    expect(loaded[0]?.plugin.name).toBe("probe-valid");
  });

  test("uses package module field as ESM fallback entry", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginPackage(
      workspaceDir,
      "@protobuild/module-entry-plugin",
      {
        name: "@protobuild/module-entry-plugin",
        main: "./cjs.cjs",
        module: "./esm.js",
      },
      {
        "cjs.cjs": "module.exports = { nope: true };",
        "esm.js": 'export default { name: "module-entry-loaded" };',
      },
    );

    const loaded = await loadConfiguredPlugins(
      [{ name: "module-entry-plugin" }],
      workspaceDir,
    );

    expect(loaded[0]?.plugin.name).toBe("module-entry-loaded");
  });

  test("surfaces candidate errors when all export candidates are invalid", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginPackage(
      workspaceDir,
      "@protobuild/invalid-candidates-plugin",
      {
        name: "@protobuild/invalid-candidates-plugin",
        type: "module",
        exports: "./index.js",
      },
      {
        "index.js":
          'export default { nope: true }; export const plugin = { invalid: true }; export const createPlugin = () => ({ wrong: true });',
      },
    );

    await expect(
      loadConfiguredPlugins(
        [{ name: "invalid-candidates-plugin" }],
        workspaceDir,
      ),
    ).rejects.toThrow(/Invalid plugin export shape|Plugin factory returned an invalid plugin object/);
  });

  test("falls back to bare package name when scoped candidate is missing", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginPackage(
      workspaceDir,
      "bare-plugin",
      {
        name: "bare-plugin",
        type: "module",
        exports: "./index.js",
      },
      {
        "index.js": 'export default { name: "bare-loaded" };',
      },
    );

    const loaded = await loadConfiguredPlugins([{ name: "bare-plugin" }], workspaceDir);

    expect(loaded[0]?.plugin.name).toBe("bare-loaded");
  });

  test("passes options to createPlugin factory export", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginPackage(
      workspaceDir,
      "@protobuild/factory-plugin",
      {
        name: "@protobuild/factory-plugin",
        type: "module",
        exports: "./index.js",
      },
      {
        "index.js":
          'export const createPlugin = (options) => ({ name: options?.alias ?? "factory-default" });',
      },
    );

    const loaded = await loadConfiguredPlugins(
      [{ name: "factory-plugin", options: { alias: "factory-loaded" } }],
      workspaceDir,
    );

    expect(loaded[0]?.plugin.name).toBe("factory-loaded");
  });

  test("uses configured plugin name when exported plugin name is empty", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginPackage(
      workspaceDir,
      "@protobuild/empty-name-plugin",
      {
        name: "@protobuild/empty-name-plugin",
        type: "module",
        exports: "./index.js",
      },
      {
        "index.js": 'export default { name: "", client: {} };',
      },
    );

    const loaded = await loadConfiguredPlugins(
      [{ name: "empty-name-plugin" }],
      workspaceDir,
    );

    expect(loaded[0]?.plugin.name).toBe("empty-name-plugin");
  });

  test("falls back to resolved path when esm entry import fails", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginPackage(
      workspaceDir,
      "@protobuild/esm-fallback-plugin",
      {
        name: "@protobuild/esm-fallback-plugin",
        main: "./index.js",
        module: "./missing.mjs",
      },
      {
        "index.js": 'export default { name: "fallback-main-loaded" };',
      },
    );

    const loaded = await loadConfiguredPlugins(
      [{ name: "esm-fallback-plugin" }],
      workspaceDir,
    );

    expect(loaded[0]?.plugin.name).toBe("fallback-main-loaded");
  });

  test("falls back to resolved entry when package root metadata is unavailable", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginFilesWithoutPackageJson(
      workspaceDir,
      "@protobuild/no-package-json-plugin",
      {
        "index.js": 'export default { name: "no-package-json-loaded" };',
      },
    );

    const loaded = await loadConfiguredPlugins(
      [{ name: "no-package-json-plugin" }],
      workspaceDir,
    );

    expect(loaded[0]?.plugin.name).toBe("no-package-json-loaded");
  });

  test("includes module candidates and resolver messages when plugin cannot be resolved", async () => {
    const workspaceDir = await createWorkspaceDir();

    await expect(
      loadConfiguredPlugins([{ name: "totally-missing-plugin" }], workspaceDir),
    ).rejects.toThrow(
      /Failed to resolve plugin "totally-missing-plugin".*Tried: @protobuild\/totally-missing-plugin, totally-missing-plugin.*Errors:/s,
    );
  });

  test("resolves legacy protobuild-prefixed names to @protobuild scope", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginPackage(
      workspaceDir,
      "@protobuild/nestjs",
      {
        name: "@protobuild/nestjs",
        type: "module",
        exports: "./index.js",
      },
      {
        "index.js": 'export default { name: "nestjs-loaded" };',
      },
    );

    const loaded = await loadConfiguredPlugins(
      [{ name: "protobuild-nestjs" }],
      workspaceDir,
    );

    expect(loaded[0]?.plugin.name).toBe("nestjs-loaded");
  });

  test("resolves bare names to @protobuild scope", async () => {
    const workspaceDir = await createWorkspaceDir();
    await writePluginPackage(
      workspaceDir,
      "@protobuild/zod",
      {
        name: "@protobuild/zod",
        type: "module",
        exports: "./index.js",
      },
      {
        "index.js": 'export default { name: "zod-loaded" };',
      },
    );

    const loaded = await loadConfiguredPlugins(
      [{ name: "zod" }],
      workspaceDir,
    );

    expect(loaded[0]?.plugin.name).toBe("zod-loaded");
  });
});
