# PROTOTYPE: canonical rule list

Throwaway, never merged. Answers "Shape of the canonical rule list and how configs are generated from it" (issue #10).

`pnpm install && pnpm start` generates each toolchain's config from `conventions.ts` into `kemptlint/`, writes `COVERAGE.md`, then runs Biome, oxlint, oxfmt, ESLint and Prettier over `consumer/src`.

- `shape.ts`: the entry types
- `conventions.ts`: 12 conventions picked to stress the shape, not the real list
- `generate.ts`: list to configs and coverage table
- `check.ts`: fixtures against the list
- `consumer/`: the files `init` would write, plus the fixtures

Known shortcuts: some values are partial (the Next exemption list, formatter settings), and only one exempt pattern per layer has a file.
