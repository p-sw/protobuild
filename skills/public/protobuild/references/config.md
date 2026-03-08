# ProtoBuild Config Reference

## Default file

ProtoBuild reads `.protobuild.json` from the project root by default.

Minimal example:

```json
{
  "input": ["src/**/*.pr"],
  "clientOutput": "./client",
  "globalPrefix": "/api/v1",
  "plugins": ["nestjs", "zod", "client"]
}
```

## Schema summary

### `input`

- Type: `string[]`
- Required: no
- Default: `["src/**/*.pr"]`
- Purpose: glob patterns for `.pr` source files

### `clientOutput`

- Type: `string`
- Required: yes
- Purpose: directory where generated client files are written

### `globalPrefix`

- Type: `string`
- Required: no
- Purpose: global prefix applied to generated route paths
- Rule: must start with `/`

### `plugins`

- Type: `(string | { name, options })[]`
- Required: no
- Default: `[]`
- Purpose: plugin list for server or client generation

## Plugin forms

Use string entries for simple setups:

```json
{
  "plugins": ["nestjs", "zod", "client"]
}
```

ProtoBuild also resolves scoped and legacy package names, so `nestjs`, `@protobuild/nestjs`, and `protobuild-nestjs` can all work.

Use object entries when plugin options are needed:

```json
{
  "plugins": [
    "nestjs",
    {
      "name": "zod",
      "options": {
        "emitDescriptions": true
      }
    }
  ]
}
```

## Validation notes

- `clientOutput` is mandatory.
- Unknown top-level keys are not allowed.
- `plugins[].name` cannot be empty.
- Invalid JSON or schema mismatches stop the CLI before generation.

## Setup checklist

1. Keep `.pr` files under a glob covered by `input`.
2. Set `clientOutput` to a writable directory.
3. Install every plugin named in `plugins`.
4. Use `globalPrefix` only when all generated routes should share the same base path.
