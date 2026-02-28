#!/usr/bin/env bun
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Command } from "commander";
import { loadConfig } from "./config.js";
import { loadConfiguredPlugins } from "./plugin/loader.js";
import type {
  ClientPluginContribution,
  GeneratedFile,
  ServerPluginContribution,
} from "./plugin/types.js";
import { listProto, readProto } from "./protoloader.js";

const program = new Command();

function toGeneratedFileList(
  output: GeneratedFile[] | GeneratedFile | void,
): GeneratedFile[] {
  if (!output) {
    return [];
  }
  return Array.isArray(output) ? output : [output];
}

function writeGeneratedFile(file: GeneratedFile, cwd: string): string | null {
  const absolutePath = path.isAbsolute(file.path)
    ? file.path
    : path.resolve(cwd, file.path);

  if (file.overwrite === false && existsSync(absolutePath)) {
    return null;
  }

  mkdirSync(path.dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, file.content, "utf8");
  return absolutePath;
}

async function runServerGenerator(
  server: ServerPluginContribution,
  context: Parameters<NonNullable<ServerPluginContribution["generate"]>>[0],
): Promise<GeneratedFile[]> {
  if (!server.generate) {
    return [];
  }
  return toGeneratedFileList(await server.generate(context));
}

async function runServerFinalize(
  server: ServerPluginContribution,
  context: Parameters<NonNullable<ServerPluginContribution["finalize"]>>[0],
): Promise<GeneratedFile[]> {
  if (!server.finalize) {
    return [];
  }
  return toGeneratedFileList(await server.finalize(context));
}

async function runClientGenerator(
  client: ClientPluginContribution,
  context: Parameters<NonNullable<ClientPluginContribution["generate"]>>[0],
): Promise<GeneratedFile[]> {
  if (!client.generate) {
    return [];
  }
  return toGeneratedFileList(await client.generate(context));
}

async function runClientFinalize(
  client: ClientPluginContribution,
  context: Parameters<NonNullable<ClientPluginContribution["finalize"]>>[0],
): Promise<GeneratedFile[]> {
  if (!client.finalize) {
    return [];
  }
  return toGeneratedFileList(await client.finalize(context));
}

async function main() {
  program
    .name("Protobuild")
    .description(
      "Proto 소스를 플러그인 기반 TypeScript 코드와 프론트엔드용 클라이언트 코드로 변환해주는 패키지",
    )
    .version("0.1.0");

  program
    .command("build", { isDefault: true })
    .description("Proto 소스를 TypeScript 코드로 변환합니다.")
    .option(
      "-c, --config <path>",
      "Config file path",
      path.join(process.cwd(), ".protobuild.json"),
    )
    .action(async (options: { config: string }) => {
      const config = loadConfig(options.config);
      const cwd = process.cwd();
      const protoPaths = await listProto(config, cwd);
      const loadedPlugins = await loadConfiguredPlugins(config.plugins, cwd);
      const serverPlugins = loadedPlugins.filter(
        ({ plugin }) => !!plugin.server?.generate || !!plugin.server?.finalize,
      );
      const clientPlugins = loadedPlugins.filter(
        ({ plugin }) => !!plugin.client?.generate || !!plugin.client?.finalize,
      );

      if (protoPaths.length === 0) {
        console.warn("[protobuild] No proto files matched the config input.");
        return;
      }

      if (serverPlugins.length === 0) {
        console.warn(
          "[protobuild] No server plugin configured. Server files will not be generated.",
        );
      }

      if (clientPlugins.length === 0) {
        console.warn(
          "[protobuild] No client plugin configured.",
        );
      }

      for (const protoPath of protoPaths) {
        const proto = readProto(protoPath);

        for (const { plugin, config: pluginConfig } of serverPlugins) {
          const server = plugin.server;
          if (!server) {
            continue;
          }
          const files = await runServerGenerator(server, {
            cwd,
            config,
            proto,
            protoPath,
            options: pluginConfig.options,
          });
          for (const file of files) {
            const writtenPath = writeGeneratedFile(file, cwd);
            if (!writtenPath) {
              console.log(
                `[protobuild] Skipped ${file.path} (plugin=${plugin.name}, overwrite=false)`,
              );
              continue;
            }
            console.log(
              `[protobuild] Wrote ${writtenPath} (plugin=${plugin.name})`,
            );
          }
        }

        for (const { plugin, config: pluginConfig } of clientPlugins) {
          const client = plugin.client;
          if (!client) continue;
          const files = await runClientGenerator(client, {
            cwd,
            config,
            proto,
            protoPath,
            options: pluginConfig.options,
          });
          for (const file of files) {
            const writtenPath = writeGeneratedFile(file, cwd);
            if (!writtenPath) {
              console.log(
                `[protobuild] Skipped ${file.path} (plugin=${plugin.name}, overwrite=false)`,
              );
              continue;
            }
            console.log(
              `[protobuild] Wrote ${writtenPath} (plugin=${plugin.name})`,
            );
          }
        }
      }

      for (const { plugin, config: pluginConfig } of serverPlugins) {
        const server = plugin.server;
        if (!server) {
          continue;
        }
        const files = await runServerFinalize(server, {
          cwd,
          config,
          protoPaths,
          options: pluginConfig.options,
        });
        for (const file of files) {
          const writtenPath = writeGeneratedFile(file, cwd);
          if (!writtenPath) {
            console.log(
              `[protobuild] Skipped ${file.path} (plugin=${plugin.name}, overwrite=false)`,
            );
            continue;
          }
          console.log(
            `[protobuild] Wrote ${writtenPath} (plugin=${plugin.name})`,
          );
        }
      }

      for (const { plugin, config: pluginConfig } of clientPlugins) {
        const client = plugin.client;
        if (!client) continue;
        const files = await runClientFinalize(client, {
          cwd,
          config,
          protoPaths,
          options: pluginConfig.options,
        });
        for (const file of files) {
          const writtenPath = writeGeneratedFile(file, cwd);
          if (!writtenPath) {
            console.log(
              `[protobuild] Skipped ${file.path} (plugin=${plugin.name}, overwrite=false)`,
            );
            continue;
          }
          console.log(
            `[protobuild] Wrote ${writtenPath} (plugin=${plugin.name})`,
          );
        }
      }
    });

  await program.parseAsync(process.argv);
}
void main();
