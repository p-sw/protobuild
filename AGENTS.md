# Repository Guidelines

- Commits follow a Conventional Commits style with prefixes like `feat:` and `fix:`.
- Based on `git log`, preferred commit prefixes are `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, and `ci:`.
- Keep messages short and scoped, usually in Korean, e.g., `feat: 플러그인 시스템 업데이트`.
- Commit after code change, and keep size of changed code in single commit as small as possible.

- This package is intended to be used as a CLI (`bin` points to `dist/index.js`).

- If changes affect CLI behavior or language syntax, make it applied to example.
- If changes affect to user experience, make it applied in web documentation.

- Test with `bun test`. You can use Jest-like API by importing "bun:test".
- Do not test example. Only test main package, plugins.
