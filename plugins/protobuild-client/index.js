import path from "node:path";
import {
  generateProtoClient,
  generateProtoClientHelpers,
  generateProtoClientIndex,
  getProtoClientPath,
} from "@petdoc/protobuild/dist/programmer/client-programmer.js";

export default {
  name: "protobuild-client",
  client: {
    async generate(context) {
      const { proto, protoPath, config } = context;
      return {
        path: getProtoClientPath(protoPath, config.clientOutput),
        content: generateProtoClient(proto, protoPath, config.globalPrefix),
      };
    },
    async finalize(context) {
      const { config, protoPaths } = context;
      return [
        {
          path: path.join(config.clientOutput, "_client-helpers.ts"),
          content: generateProtoClientHelpers(),
        },
        {
          path: path.join(config.clientOutput, "index.ts"),
          content: generateProtoClientIndex(protoPaths),
        },
      ];
    },
  },
};
