# What the oxlint and ESLint configs set beyond the conventions

These settings, in `packages/kemptlint/src/generate.ts`, `src/eslint` and `src/init/configs.ts`, keep the two Toolchains level with Biome and stop their tools failing on ordinary repos.

## Both

- **The Baseline stays at its own severities.** Its warnings still fail the run, through `--deny-warnings` in oxlint and `--max-warnings=0` in ESLint.
- **Config files are `.mts` or `.mjs` unless `package.json` says `"type": "module"`.** In a CommonJS package Node can't `import` from a `.ts` or `.js` config, and with no type it guesses, and warns on every run.

## oxlint + oxfmt

- **The plugin list** is oxlint's own plugins, the ones the Conventions need, and the groups Biome also has on: React, accessibility and tests. `vitest` covers Jest too.
- **`ignorePatterns` and `typeAware` go in the repo's own file.** `extends` drops the first, and the second is documented as root-only.
- **The published oxfmt type narrows `sortImports`** (`scripts/build.ts`). oxfmt also allows a boolean there, but a repo has to be able to extend kemptlint's groups.

## ESLint + Prettier

- **`@eslint-react`'s copies of the `react-hooks` Rules are off**, so that each problem is reported once.
- **Every shared entry gets `files`** (`inCode`). Entries that name none would also apply to `package.json`, which has its own entry because its Rule only works with its plugin's parser.
- **`init` adds `includeIgnoreFile` only if there is a `.gitignore`.** ESLint doesn't read one by itself, and fails when told to read one that isn't there.
- **`pnpm-lock.yaml` and `bun.lock` need a `@format` pragma.** Prettier would reformat them, and can't parse pnpm's longest keys. A shared config can't ignore files, but it can skip those without the pragma.
- **`kemptlint/eslint/imports` loads the repo's own config and turns off everything but import order.** `format` needs it because Prettier doesn't sort imports, and loading the repo's config keeps its ignores, plugins and import groups. An entry's `linterOptions` key stays even when emptied, because an entry with only `ignores` would ignore those files everywhere. Type information is off, so files outside a tsconfig still get sorted.
- **The import resolver falls back to one without a tsconfig**, so a tsconfig that can't be read doesn't make every import unresolved.
