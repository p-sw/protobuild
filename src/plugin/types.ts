import type { IConfig } from "../config.js";
import type { IProto } from "../protoloader.js";

export interface GeneratedFile {
  path: string;
  content: string;
  overwrite?: boolean;
}

export interface LanguageServerMetadataKeyword {
  label: string;
  detail?: string;
  documentation?: string;
}

export interface LanguageServerContribution {
  metadataKeywords?: LanguageServerMetadataKeyword[];
}

export interface ServerPluginContext {
  cwd: string;
  config: IConfig;
  proto: IProto;
  protoPath: string;
  options?: Record<string, unknown>;
}

export interface ServerPluginFinalizeContext {
  cwd: string;
  config: IConfig;
  protoPaths: string[];
  options?: Record<string, unknown>;
}

type MaybePromise<T> = T | Promise<T>;

export interface ServerPluginContribution {
  generate?: (
    context: ServerPluginContext,
  ) => MaybePromise<GeneratedFile[] | GeneratedFile | void>;
  finalize?: (
    context: ServerPluginFinalizeContext,
  ) => MaybePromise<GeneratedFile[] | GeneratedFile | void>;
}

export interface ClientPluginContext {
  cwd: string;
  config: IConfig;
  proto: IProto;
  protoPath: string;
  options?: Record<string, unknown>;
}

export interface ClientPluginFinalizeContext {
  cwd: string;
  config: IConfig;
  protoPaths: string[];
  options?: Record<string, unknown>;
}

export interface ClientPluginContribution {
  generate?: (
    context: ClientPluginContext,
  ) => MaybePromise<GeneratedFile[] | GeneratedFile | void>;
  finalize?: (
    context: ClientPluginFinalizeContext,
  ) => MaybePromise<GeneratedFile[] | GeneratedFile | void>;
}

export interface ProtobuildPlugin {
  name: string;
  server?: ServerPluginContribution;
  client?: ClientPluginContribution;
  languageServer?: LanguageServerContribution;
}

export type ProtobuildPluginFactory = (
  options?: Record<string, unknown>,
) => ProtobuildPlugin | Promise<ProtobuildPlugin>;

export type ProtobuildPluginExport =
  | ProtobuildPlugin
  | ProtobuildPluginFactory;

export function defineProtobuildPlugin<T extends ProtobuildPluginExport>(
  plugin: T,
): T {
  return plugin;
}
