import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { IConfigPlugin } from "../config.js";
import type { ProtobuildPlugin, ProtobuildPluginFactory } from "./types.js";

export interface LoadedPlugin {
  config: IConfigPlugin;
  plugin: ProtobuildPlugin;
}

const PETDOC_SCOPE = "@petdoc";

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

function getModuleNameCandidates(pluginName: string): string[] {
  if (pluginName.startsWith("@")) {
    return [pluginName];
  }

  return [`${PETDOC_SCOPE}/${pluginName}`, pluginName];
}

async function importPluginModule(config: IConfigPlugin, cwd: string): Promise<unknown> {
  const requireFromWorkspace = createWorkspaceRequire(cwd);
  const moduleNameCandidates = getModuleNameCandidates(config.name);
  const resolveErrors: string[] = [];

  for (const moduleName of moduleNameCandidates) {
    try {
      const resolvedPath = requireFromWorkspace.resolve(moduleName);
      const moduleUrl = pathToFileURL(resolvedPath).href;
      return await import(moduleUrl);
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

    let plugin: ProtobuildPlugin | undefined;

    for (const candidate of candidates) {
      if (candidate === undefined) {
        continue;
      }
      plugin = await resolvePluginInstance(candidate, config);
      break;
    }

    if (!plugin) {
      throw new Error(
        `Could not find a valid plugin export in module "${config.name}". ` +
          `Expected one of: default, plugin, createPlugin.`,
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
