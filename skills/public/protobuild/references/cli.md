# ProtoBuild CLI Reference

## Entrypoint

ProtoBuild exposes the `protobuild` CLI. The default command is `build`, so these are equivalent:

```sh
protobuild
protobuild build
```

When using a locally installed package, prefer:

```sh
bunx protobuild
```

Inside this repository, the package script runs the built CLI:

```sh
bun run build
bun run protobuild
```

Commander also provides the standard help and version flags:

```sh
protobuild --help
protobuild --version
```

## Install

Typical package setup:

```sh
bun add @protobuild/cli
bun add @protobuild/nestjs
bun add @protobuild/zod
bun add @protobuild/client
bun add zod
```

Choose only the plugins the target project needs. Client files are generated only when a client plugin such as `@protobuild/client` is installed and configured.

## Flags

### `-c, --config <path>`

Use a custom config file path.

Default:

```txt
<cwd>/.protobuild.json
```

Example:

```sh
protobuild --config ./config/.protobuild.json
```

### Plugin naming

ProtoBuild accepts several plugin name forms in config:

- `nestjs`
- `@protobuild/nestjs`
- `protobuild-nestjs`

Prefer the shortest workspace convention already used by the project.

## Execution flow

ProtoBuild performs these steps:

1. Load and validate the config file.
2. Expand `input` globs and collect `.pr` files.
3. Load configured plugins.
4. Parse each `.pr` source file.
5. Run server plugin `generate`.
6. Run client plugin `generate`.
7. Run server plugin `finalize`.
8. Run client plugin `finalize`.

## Output and warnings

Successful writes log:

```txt
[protobuild] Wrote <absolute-path> (plugin=<name>)
```

Files with `overwrite: false` log:

```txt
[protobuild] Skipped <relative-or-absolute-path> (plugin=<name>, overwrite=false)
```

Common warnings:

- No matching input files: `No proto files matched the config input.`
- No server plugin: `No server plugin configured. Server files will not be generated.`
- No client plugin: `No client plugin configured.`

## Failure cases

Expect the CLI to fail when:

- The config file does not exist.
- The config JSON is invalid.
- The config does not match the schema.
- A `.pr` file fails to parse or contains semantic errors.
- A plugin cannot be resolved or loaded.

## Practical loop

1. Edit `.pr` files.
2. Run `bunx protobuild`.
3. Review generated files and warnings.
4. Repeat until server and client outputs match the intended contract.
