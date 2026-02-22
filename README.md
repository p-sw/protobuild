# ProtoBuild

`.pr` Proto 소스를 플러그인 기반 서버 코드와 프론트엔드용 클라이언트 코드로 변환해주는 패키지입니다.

`app.pr`

```pr
/** 로그인 성공 토큰 */
interface loginToken {
  /** 액세스 토큰 문자열 */
  token string;
}

/** 이름으로 인사말을 반환 */
route helloWorld@get {
  path /hello/:name;
  param {
    /** URL path의 name 파라미터 */
    name string;
  }
  query {
    /** 느낌표 출력 여부 */
    exclamation? boolean;
  }
  returns string;
}

/** 로그인 요청 */
route login@post {
  path /login;
  body {
    /** 인증 정보 */
    auth {
      /** 로그인 ID */
      username string;
      /** 비밀번호 */
      password string;
    }
  }
  returns loginToken | null;
}
```

```sh
$ bun run protobuild
```

`app.nest.ts` (with `protobuild-nestjs` plugin)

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
$ bun add @petdoc/protobuild-nestjs
$ bun add @petdoc/protobuild-zod
$ bun add zod
```

## 설정

프로젝트 루트 디렉토리에 `.protobuild.json` 파일을 생성해야 합니다.

```json
{
  "input": ["src/**/*.pr"],
  "globalPrefix": "/api/v1",
  "clientOutput": "./client",
  "plugins": ["protobuild-nestjs", "protobuild-zod"]
}
```

- `input`: proto 파일(glob)
- `globalPrefix`: 생성되는 클라이언트 요청 경로에 공통 prefix를 적용 (예: `/api/v1`)
- `clientOutput`: 클라이언트 코드 출력 경로
- `plugins`: protobuild 플러그인 목록 (`@petdoc/` scope 없이 이름만 입력)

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

- `controller <Name>;` 또는 `controller <Name> /path;` (예: `controller AppController /api;`)
- `interface <TypeName> { ... }`
- `route <RouteName>@<method> { ... }`
- `/** <text> */` (다음 `interface` 또는 `route` 선언에 설명 부여)

`controller` 경로 prefix를 지정하면:
- 클라이언트 요청 경로에 prefix가 자동으로 적용됩니다.
- Nest 출력에는 `<ControllerName>Path` 상수가 export 됩니다.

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
- 객체 키 설명: `/** <text> */`를 키 선언 바로 앞에 배치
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

## Zod

### Zod 출력

`protobuild-zod` 플러그인은 타입 메타데이터를 기반으로 Zod 스키마를 생성합니다.

- `interface User { ... }` -> `export const UserSchema = z.object(...)`
- `route` 네임스페이스 안에 `ParamSchema`, `QuerySchema`, `BodySchema`, `ReturnSchema`를 생성합니다.
- 제약 블록(`{ ... }`)은 Zod 체이닝으로 변환됩니다.
  - `minLength` -> `.min(...)`
  - `maxLength` -> `.max(...)`

### Zod 제약 업데이트

#### 1) primitive 오버라이드

필드 타입과 별개로 Zod 스키마의 primitive를 강제로 지정할 수 있습니다.

```pr
amount number { primitive: "bigint" };
```

생성되는 스키마 예시:

```ts
amount: z.bigint();
```

사용 가능한 값:

- `"string"`
- `"number"`
- `"bigint"`
- `"boolean"`
- `"symbol"`
- `"undefined"`
- `"null"`

#### 2) 리터럴 전용 유니온 최적화

유니온이 리터럴만으로 구성된 경우 `z.union([...])` 대신 `z.literal([...])`를 사용합니다.

```pr
status "a" | "b" | "c";
```

생성되는 스키마 예시:

```ts
status: z.literal(["a", "b", "c"]);
```

#### 3) string 제약

다음 제약 키를 그대로 사용할 수 있습니다.

- `min`, `max`, `length`, `regex`, `startsWith`, `endsWith`, `includes`, `uppercase`, `lowercase`
- `email`, `uuid`, `url`, `httpUrl`, `hostname`, `emoji`, `base64`, `base64url`, `hex`, `jwt`, `nanoid`, `cuid`, `cuid2`, `ulid`, `ipv4`, `ipv6`, `mac`, `cidrv4`, `cidrv6`
- `hash` (`"sha256" | "sha1" | "sha384" | "sha512" | "md5"`)
- `iso.date`, `iso.time`, `iso.datetime`, `iso.duration`

예시:

```pr
email string { email };
checksum string { hash: "sha256" };
birthDate string { "iso.date": true };
```

#### 4) number 제약

다음 제약 키를 사용할 수 있습니다.

- `gt`, `min`, `lt`, `max`, `positive`, `nonnegative`, `negative`, `nonpositive`, `multipleOf`
- `gte`는 `min` 별칭, `lte`는 `max` 별칭으로 동작합니다.
