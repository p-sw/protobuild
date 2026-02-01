import { Controller } from "@nestjs/common";
import { HelloWorld, Login } from "./app.proto";

@Controller()
export class AppController {
  constructor() {}

  async helloworld(
    params: HelloWorld.Param,
    query: HelloWorld.Query,
  ): Promise<HelloWorld.Return> {
    return `Hello, ${params.name}${query.exclamation ? "!" : "."}`;
  }

  async login(body: Login.Body): Promise<Login.Return> {
    if (body.auth.username === "admin" && body.auth.password === "qwer1234") {
      return {
        token: "asdf",
      };
    }

    return null;
  }
}
