# ProtoBuild

`.pr` Proto 소스를 NestJS 프로토타입 클래스와 프론트엔드용 클라이언트 코드로 변환해주는 패키지입니다.

`app.pr`

```pr
interface loginToken {
  token string;
}

route helloWorld@get {
  path /hello/:name;
  param {
    name string;
  }
  query {
    exclamation? boolean;
  }
  returns string;
}

route login@post {
  path /login;
  body {
    auth {
      username string;
      password string;
    }
  }
  returns loginToken | null;
}
```

```sh
$ bun run protobuild
```

`app.proto.ts`

```ts
import { Get, Post } from "@nestjs/common";

export type loginToken = {
  token: string;
};

export function HelloWorld(): MethodDecorator {
  return Get(HelloWorld.path);
}

export namespace HelloWorld {
  export const method = "get" as const;
  export const path = "/hello/:name";
  export type Param = {
    name: string;
  };
  export type Query = {
    exclamation?: boolean;
  };
  export type Return = string;
}

export function Login(): MethodDecorator {
  return Post(Login.path);
}

export namespace Login {
  export const method = "post" as const;
  export const path = "/login";
  export type Body = {
    auth: {
      username: string;
      password: string;
    };
  };
  export type Return = loginToken | null;
}
```

## 설치

```sh
$ bun add @petdoc/protobuild
$ bun add zod
```

## 설정

프로젝트 루트 디렉토리에 `.protobuild.json` 파일을 생성해야 합니다.

```json
{
  "input": ["src/**/*.pr"],
  "clientOutput": "./client"
}
```

- `input`: proto 파일(glob)
- `clientOutput`: 클라이언트 코드 출력 경로

vscode에서 `.protobuild.json` 스키마를 연결하려면:

`.vscode/settings.json`

```json
{
  "json.schemas": [
    {
      "fileMatch": [".protobuild.json"],
      "url": "node_modules/@petdoc/protobuild/protobuild.schema.json"
    }
  ]
}
```

## Proto 문법

루트에서 사용할 수 있는 선언:

- `controller <Name>;`
- `interface <TypeName> { ... }`
- `route <RouteName>@<method> { ... }`

`route` 블록에서 사용할 수 있는 필드:

- `path /path/:id;`
- `param { ... }`
- `query { ... }`
- `body { ... }` (`post`, `put`, `patch`에서만 허용)
- `returns <Type>;`
- `throws <status> <Type>, <status> <Type>;`

## 타입 문법

- 스칼라: `string`, `number`, `boolean`, `null`, `undefined`, `object`
- 객체: `{ key string; nested { value number; } }`
- 배열: `string[]`, `(string | number)[]`
- 유니온/인터섹션: `A | B`, `A & B`
- ref: `User` (interface 이름 참조)
- omit/pick/exclude/record:
  - `omit(User, password | email)`
  - `pick(User, id | username)`
  - `exclude(Role, GuestRole)`
  - `record(string)`
- 리터럴:
  - `"ok"`
  - `67`
  - `true`
- Zod 제약 메타데이터:
  - `name string { minLength 10, maxLength: 100 }`
  - `age number { min 0, max 120 }`

## Zod 출력

`nest-programmer`는 타입과 함께 Zod 스키마도 생성합니다.

- `interface User { ... }` -> `export const UserSchema = z.object(...)`
- `route` 네임스페이스 안에 `ParamSchema`, `QuerySchema`, `BodySchema`, `ReturnSchema`를 생성합니다.
- 제약 블록(`{ ... }`)은 Zod 체이닝으로 변환됩니다.
  - `minLength` -> `.min(...)`
  - `maxLength` -> `.max(...)`
