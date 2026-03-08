---
name: protobuild
description: Reference and workflow for ProtoBuild, the `.pr` proto language, and the ProtoBuild CLI. Use when the user asks to use Protobuild or ProtoBuild, wants to create or edit `.pr` files, needs to configure `.protobuild.json`, wants to run `protobuild` or `bunx protobuild`, or needs help understanding generated server and client outputs.
---

# Protobuild

## Overview

Use this skill to work with ProtoBuild projects end to end: inspect `.pr` API specs, configure `.protobuild.json`, run the CLI, and verify generated outputs.

## Start Here

1. Inspect `.protobuild.json`, installed plugins, and existing `.pr` files before changing anything.
2. Read `references/proto-grammar.md` before writing or editing `.pr` syntax.
3. Read `references/cli.md` before running generation or explaining CLI behavior.
4. Read `references/config.md` when creating or fixing `.protobuild.json`.

## Workflow

### Author or update specs

- Treat `.pr` files as the source of truth for the API contract.
- Use only documented ProtoBuild syntax. Do not invent unsupported declarations, route fields, or type operators.
- Prefer small edits and keep route names, interface names, and paths consistent with generated outputs.

### Configure generation

- Confirm `clientOutput` exists in `.protobuild.json`.
- Confirm `plugins` lists the packages needed for the requested output.
- Use plugin objects with `options` only when the workspace already relies on plugin-specific settings.

### Run the CLI

- For package consumers, prefer `bunx protobuild` from the project root.
- For explicit subcommands or custom config paths, use `protobuild build` and `--config`.
- In this repository, use `bun run build` before `bun run protobuild` if `dist/` may be stale.

### Verify results

- Check CLI logs for `Wrote`, `Skipped`, missing input, or missing plugin warnings.
- Inspect generated server files, client files, and finalize outputs after each run.
- If parsing fails, report the exact `line:column` error and fix the `.pr` source instead of guessing.

## Repository Notes

- If you change ProtoBuild CLI behavior or `.pr` syntax in this repository, update the relevant example files and web documentation in the same task.
- Prefer the local docs and tests in this repository as the source of truth when they disagree with assumptions.
