import { generateProtoMock, getProtoMockPath } from "./programmer.js";

export default {
  name: "protobuild-mock",
  client: {
    async generate(context) {
      const { proto, protoPath, config } = context;
      return {
        path: getProtoMockPath(protoPath, config.clientOutput),
        content: generateProtoMock(proto, protoPath),
      };
    },
  },
};
