# ProtoBuild

`.pr` Proto 스펙을 기반으로 서버 코드와 클라이언트 코드를 생성하는 CLI입니다.

공식 문서: https://protobuild.psw.kr

## 설치

```sh
bun add @petdoc/protobuild
bun add @petdoc/protobuild-nestjs
bun add @petdoc/protobuild-zod
bun add zod
```

## 빠른 시작

`.protobuild.json`

```json
{
  "input": ["src/**/*.pr"],
  "clientOutput": "./client",
  "globalPrefix": "/api/v1",
  "plugins": ["protobuild-nestjs", "protobuild-zod"]
}
```

```sh
bunx protobuild
```

문법, 튜토리얼, 레퍼런스는 공식 문서를 확인하세요.

- https://protobuild.psw.kr

## 개발 명령어

```sh
bun run build
bun run protobuild
bun run docs:dev
bun run docs:build
```
