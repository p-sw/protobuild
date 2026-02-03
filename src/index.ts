#!/usr/bin/env bun
import path from "node:path";
import { Command } from "commander";
import { loadConfig } from "./config.js";
import { writeProtoModule } from "./nest-programmer.js";
import {
  writeProtoClient,
  writeProtoClientHelpers,
  writeProtoClientIndex,
} from "./client-programmer.js";
import { listProto, readProto } from "./protoloader.js";

const program = new Command();

async function main() {
  program
    .name("Protobuild")
    .description(
      "JSON 프로토타입을 NestJS 프로토타입 클래스와 프론트엔드용 클라이언트 코드로 변환해주는 패키지",
    )
    .version("0.1.0");

  program
    .command("build", { isDefault: true })
    .description("JSON 프로토타입을 TypeScript 코드로 변환합니다.")
    .option(
      "-c, --config <path>",
      "Config file path",
      path.join(process.cwd(), ".protobuild.json"),
    )
    .action(async (options: { config: string }) => {
      const config = loadConfig(options.config);
      const protoPaths = await listProto(config);

      if (protoPaths.length === 0) {
        console.warn(
          "[protobuild] No proto JSON files matched the config input.",
        );
        return;
      }

      for (const protoPath of protoPaths) {
        const proto = readProto(protoPath);
        const outputPath = writeProtoModule(proto, protoPath);
        console.log(`[protobuild] Wrote ${outputPath}`);
        const clientPath = writeProtoClient(
          proto,
          protoPath,
          config.clientOutput,
        );
        console.log(`[protobuild] Wrote ${clientPath}`);
      }

      const clientHelpersPath = writeProtoClientHelpers(config.clientOutput);
      console.log(`[protobuild] Wrote ${clientHelpersPath}`);
      const clientIndexPath = writeProtoClientIndex(
        protoPaths,
        config.clientOutput,
      );
      console.log(`[protobuild] Wrote ${clientIndexPath}`);
    });

  await program.parseAsync(process.argv);
}
void main();
