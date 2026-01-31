import { Command } from "commander"

const program = new Command();

async function main() {
  program
    .name("Protobuild")
    .description("JSON 프로토타입을 NestJS 프로토타입 클래스와 프론트엔드용 클라이언트 코드로 변환해주는 패키지")
    .version("0.1.0")

  program
    .command("build", { isDefault: true })
    .description("JSON 프로토타입을 TypeScript 코드로 변환합니다.")
    .action(async () => {
      console.log("build!")
    })

  await program.parseAsync(process.argv)
}

void main()
