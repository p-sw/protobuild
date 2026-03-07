import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { IConfigPlugin } from "../config.js";
import type { ProtobuildPlugin, ProtobuildPluginFactory } from "./types.js";

export interface LoadedPlugin {
  config: IConfigPlugin;
  plugin: ProtobuildPlugin;
}

const PROTOBUILD_SCOPE = "@protobuild";
const LEGACY_PLUGIN_PREFIX = "protobuild-";

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isPluginFactory(value: unknown): value is ProtobuildPluginFactory {
  return typeof value === "function";
}

function isPlugin(value: unknown): value is ProtobuildPlugin {
  return isObject(value) && typeof value.name === "string";
}

async function resolvePluginInstance(
  exported: unknown,
  config: IConfigPlugin,
): Promise<ProtobuildPlugin> {
  if (isPluginFactory(exported)) {
    const plugin = await exported(config.options);
    if (!isPlugin(plugin)) {
      throw new Error(
        `Plugin factory returned an invalid plugin object for "${config.name}".`,
      );
    }
    return plugin;
  }

  if (isPlugin(exported)) {
    return exported;
  }

  throw new Error(`Invalid plugin export shape for "${config.name}".`);
}

function createWorkspaceRequire(cwd: string): NodeRequire {
  try {
    return createRequire(path.join(cwd, "package.json"));
  } catch {
    return createRequire(import.meta.url);
  }
}

function normalizePluginName(pluginName: string): string {
  if (pluginName.startsWith(LEGACY_PLUGIN_PREFIX)) {
    return pluginName.slice(LEGACY_PLUGIN_PREFIX.length);
  }
  return pluginName;
}

function getModuleNameCandidates(pluginName: string): string[] {
  if (pluginName.startsWith("@")) {
    return [pluginName];
  }

  const normalizedName = normalizePluginName(pluginName);

  return [
    `${PROTOBUILD_SCOPE}/${normalizedName}`,
    pluginName,
    normalizedName,
  ].filter((candidate, index, candidates) => candidates.indexOf(candidate) === index);
}

function resolvePackageRoot(resolvedPath: string): string | null {
  const marker = `${path.sep}node_modules${path.sep}`;
  const markerIndex = resolvedPath.lastIndexOf(marker);
  if (markerIndex < 0) {
    return null;
  }

  const packagePath = resolvedPath.slice(markerIndex + marker.length);
  const segments = packagePath.split(path.sep);
  if (segments.length === 0) {
    return null;
  }
  const packageNameLength = segments[0]!.startsWith("@") ? 2 : 1;
  if (segments.length < packageNameLength) {
    return null;
  }

  return path.join(
    resolvedPath.slice(0, markerIndex + marker.length),
    ...segments.slice(0, packageNameLength),
  );
}

function getEsmEntryFromExports(exportsField: unknown): string | null {
  if (typeof exportsField === "string") {
    return exportsField;
  }
  if (!exportsField || typeof exportsField !== "object" || Array.isArray(exportsField)) {
    return null;
  }

  const record = exportsField as Record<string, unknown>;
  const rootExport = record["."] ?? exportsField;
  if (!rootExport || typeof rootExport !== "object" || Array.isArray(rootExport)) {
    return null;
  }

  const rootRecord = rootExport as Record<string, unknown>;
  const importEntry = rootRecord.import;
  return typeof importEntry === "string" ? importEntry : null;
}

function getEsmEntryPath(resolvedPath: string): string | null {
  const packageRoot = resolvePackageRoot(resolvedPath);
  if (!packageRoot) {
    return null;
  }

  const packageJsonPath = path.join(packageRoot, "package.json");
  try {
    const raw = readFileSync(packageJsonPath, "utf8");
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const fromExports = getEsmEntryFromExports(parsed.exports);
    if (fromExports) {
      return path.resolve(packageRoot, fromExports);
    }
    if (typeof parsed.module === "string") {
      return path.resolve(packageRoot, parsed.module);
    }
  } catch {
    // ignore package json parsing errors and use default resolved path.
  }

  return null;
}

async function importPluginModule(config: IConfigPlugin, cwd: string): Promise<unknown> {
  const requireFromWorkspace = createWorkspaceRequire(cwd);
  const moduleNameCandidates = getModuleNameCandidates(config.name);
  const resolveErrors: string[] = [];

  for (const moduleName of moduleNameCandidates) {
    try {
      const resolvedPath = requireFromWorkspace.resolve(moduleName);
      const esmEntryPath = getEsmEntryPath(resolvedPath);

      if (esmEntryPath) {
        try {
          return await import(pathToFileURL(esmEntryPath).href);
        } catch {
          // fallback to resolved path import.
        }
      }

      return await import(pathToFileURL(resolvedPath).href);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      resolveErrors.push(`${moduleName}: ${message}`);
    }
  }

  throw new Error(
    `Failed to resolve plugin "${config.name}" from ${cwd}. ` +
      `Tried: ${moduleNameCandidates.join(", ")}. ` +
      `Errors: ${resolveErrors.join(" | ")}`,
  );
}

export async function loadConfiguredPlugins(
  pluginConfigs: IConfigPlugin[],
  cwd: string,
): Promise<LoadedPlugin[]> {
  const output: LoadedPlugin[] = [];

  for (const config of pluginConfigs) {
    const loaded = await importPluginModule(config, cwd);
    const candidates = [
      (loaded as { default?: unknown }).default,
      (loaded as { plugin?: unknown }).plugin,
      (loaded as { createPlugin?: unknown }).createPlugin,
    ];
    const candidateErrors: string[] = [];

    let plugin: ProtobuildPlugin | undefined;

    for (const candidate of candidates) {
      if (candidate === undefined) {
        continue;
      }
      try {
        plugin = await resolvePluginInstance(candidate, config);
        break;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        candidateErrors.push(message);
      }
    }

    if (!plugin) {
      throw new Error(
        `Could not find a valid plugin export in module "${config.name}". ` +
          `Expected one of: default, plugin, createPlugin. ` +
          (candidateErrors.length > 0
            ? `Errors: ${candidateErrors.join(" | ")}`
            : ""),
      );
    }

    const resolvedPlugin: ProtobuildPlugin =
      plugin.name && plugin.name.length > 0
        ? plugin
        : { ...plugin, name: config.name };

    output.push({ config, plugin: resolvedPlugin });
  }

  return output;
}
