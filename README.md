# ProtoBuild

JSON 프로토타입을 NestJS 프로토타입 클래스와 프론트엔드용 클라이언트 코드로 변환해주는 패키지입니다.

`app.proto.json`

```json
{
  "types": {
    "loginToken": {
      "token": "string"
    }
  },
  "routes": {
    "helloWorld": {
      "path": "/hello/:name",
      "method": "get",
      "param": {
        "name": "string"
      },
      "query": {
        "exclamation": { "type": "boolean", "optional": true }
      },
      "returns": "string"
    },
    "login": {
      "path": "/login",
      "method": "post",
      "body": {
        "auth": {
          "username": "string",
          "password": "string"
        }
      },
      "returns": {
        "type": "or",
        "or": [{ "type": "ref", "ref": "loginToken" }, "null"]
      }
    }
  }
}
```

```
$ bun run protobuild`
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
```

> 프라이빗 패키지이므로 반드시 @petdoc에 레지스트리를 추가해야 합니다.

## 설정

먼저 schema 파일을 json에 연결해야 합니다.  
vscode의 경우 다음과 같은 방식으로 schema 파일을 연결할 수 있습니다.

`.vscode/settings.json`

```json
{
  "json.schemas": [
    {
      "fileMatch": ["src/**/*.proto.json"],
      "url": "node_modules/@petdoc/protobuild/schema.json"
    },
    {
      "fileMatch": [".protobuild.json"],
      "url": "node_modules/@petdoc/protobuild/protobuild.schema.json"
    }
  ]
}
```

프로젝트 루트 디렉토리에 `.protobuild.json` 파일을 생성해야 합니다.  
`.protobuild.json` 설정 파일의 형식은 다음과 같습니다.

```json
{
  "input": ["src/**/*.proto.json"],
  "clientOutput": "./client"
}
```

- `input`은 proto 파일 대상을 지정합니다.
- `clientOutput`은 클라이언트용 패키지를 생성하는 데 사용됩니다.

## Proto

Proto 파일은 `object` 형식으로 되어 있어야 합니다.

루트에는 두 가지 키가 사용될 수 있습니다.

- `types`: 재사용될 수 있는 타입을 정의합니다.
- `routes`: 백엔드 루트를 정의합니다.

`types`의 형식은 다음과 같습니다.

```json
{
  "types": {
    "IType": {
      ...
    },
    "IType2": {
      ...
    },
    ...
  }
}
```

`routes`의 형식은 다음과 같습니다.

```json
{
  "routes": {
    "RouteName": {
      "path": "/route/:param",
      "method": "post",
      "param": {
        "param": "string"
      },
      "query": {
        "query": "string",
        "$optional": ["query"]
      },
      "body": {
        ...
      },
      "returns": {
        ...
      }
    },
    ...
  }
}
```

## 타입 형식

Proto에서 타입을 정의하는 방법은 여러가지가 있습니다.

- scalar의 경우 문자열을 통해 표현할 수 있습니다
  - `"string"` -> `string`
  - `"number"` -> `number`
  - `"boolean"` -> `boolean`
  - `"integer"` -> `integer`
  - `"null"` -> `null`
  - `"undefined"` -> `undefined`
- object나 array의 경우 그대로 표현할 수 있습니다
  - `{ "key": { "one": "string", "two": "number" } }` -> `{ key: { one: string, two: number } }`
  - `["number", "string", { "key": "number" }]` -> `[number, string, { key: number }]`
- $type 문법을 통해 특수한 기능을 사용할 수 있습니다.
  - `{ "$type": "array", "arrayOf": "number" }` -> `number[]`
  - `{ "$type": "record", "value": { "key": "string" } }` -> `Record<string, {key: string}>`
- string, number, boolean의 경우 리터럴을 사용할 수 있습니다.
  - `{ "$type": "literal", "scalar": "string", "value": "ok" }` -> `"ok"`
  - `{ "$type": "literal", "scalar": "number", "value": 67}` -> `67`
  - `{ "$type": "literal", "scalar": "boolean", "value": true }` -> `true`
- or 문법을 사용해 여러가지 경우의 수를 만들 수 있습니다
  - `{ "$type": "or", "or": ["number", "string"] }` -> `number | string`
  - `{ "$type": "or", "or": [{ "$type": "array", "arrayOf": "string" }, "null"] }` -> `string[] | null`
- ref 문법을 사용해 `types`에 정의된 타입을 사용할 수 있습니다
  - `{ "$type": "ref", "ref": "IUser" }`
  - `{ "$type": "array", "arrayOf": { "$type": "ref", "ref": "IUser" } }`
- omit, pick, exclude를 사용할 수 있습니다
  - `{ "$type": "omit", "of": { "$type": "ref", "ref": "IUser" }, "keys": ["password"] }`
  - `{ "$type": "pick", "of": { "$type": "ref", "ref": "IUser" }, "keys": ["username", "email"] }`
  - `{ "$type": "exclude", "from": { "$type": "ref", "ref": "Fruits" }, "of": { "$type": "ref", "ref": "FruitsB" } }`
